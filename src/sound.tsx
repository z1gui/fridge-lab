import {onProfileChange,profileKey} from './localProfiles'
import {useLayoutEffect,useId,useRef,useState,useSyncExternalStore} from 'react'
import {Music2,AudioLines,Volume2,VolumeX,X} from 'lucide-react'
import {music,effect,sampleRate,type Cue} from './score'
import MusicWorker from './music.worker?worker&inline'
import {createPortal} from 'react-dom'
import {readSettings,settingsKey,defaults,level,type Channel,type Mixer} from './audioSettings'
import './sound.css'

const subscribers=new Set<()=>void>()
function loadMixer():Mixer{
  try{return readSettings(localStorage)}
  catch(e){console.warn('[声音] 无法读取偏好',e);return readSettings({getItem:()=>null})}
}
let settings=loadMixer()
const enabled=()=>level(settings,'music')>0||level(settings,'effects')>0
let ctx:AudioContext|undefined,master:GainNode,musicGain:GainNode,musicVolume:GainNode,effectsVolume:GainNode
let backing:AudioBufferSourceNode|undefined,score:Float32Array|undefined
const cache=new Map<Cue,AudioBuffer>()
const voices=new Map<AudioBufferSourceNode,Cue>()
const normal=.33

let worker:Worker|undefined
function prepareMusic(){
  if(backing||worker)return
  if(score){
    if(!level(settings,'music')||!ctx||document.hidden)return
    backing=ctx.createBufferSource();backing.buffer=buffer(score);backing.loop=true
    backing.connect(musicGain);backing.start()
    score=undefined
    console.info('[声音] 开始循环配乐')
    return
  }
  // 内联 Worker 兼容离线版。只有浏览器禁用工作线程时才回退到本地合成。
  function fallback(){
    console.warn('[声音] 工作线程不可用，改用本地合成')
    worker?.terminate();worker=undefined;score=music();prepareMusic()
  }
  try{
    worker=new MusicWorker()
    worker.onmessage=e=>{
      worker?.terminate();worker=undefined;score=e.data;prepareMusic()
    }
    worker.onerror=fallback
  }catch{fallback()}
}

function buffer(samples:Float32Array){
  const b=ctx!.createBuffer(1,samples.length,sampleRate)
  b.getChannelData(0).set(samples)
  return b
}

// 第一次手势才创建音频上下文，只创建一条循环音轨，切换场景不会从头播放。
function unlock(){
  if(!enabled()||document.hidden||!window.AudioContext)return
  try{
    if(!ctx){
      ctx=new AudioContext()
      master=ctx.createGain();master.gain.value=.68
      // 自动压低配乐仅改变 musicGain，用户音量由独立节点控制。
      musicVolume=ctx.createGain();musicVolume.connect(master)
      effectsVolume=ctx.createGain();effectsVolume.connect(master)
      musicVolume.gain.value=level(settings,'music')/.45
      effectsVolume.gain.value=level(settings,'effects')/.75
      musicGain=ctx.createGain();musicGain.gain.value=normal;musicGain.connect(musicVolume)
      const limiter=ctx.createDynamicsCompressor()
      limiter.threshold.value=-10;limiter.ratio.value=6
      master.connect(limiter).connect(ctx.destination)
      console.info('[声音] 音频通道初始化',ctx.sampleRate)
    }
    if(ctx.state!=='running')void ctx.resume().catch(e=>console.warn('[声音] 等待下一次用户操作',e))
    if(level(settings,'music'))prepareMusic()
  }catch(e){console.warn('[声音] 播放器初始化失败',e)}
}
function fadeMusic(level:number,duration:number){
  if(!ctx)return
  const t=ctx.currentTime,gain=musicGain.gain
  gain.cancelScheduledValues(t)
  gain.setTargetAtTime(level,t,.036)
  if(duration>0)gain.setTargetAtTime(normal,t+duration,.19)
}
export function cue(name:Cue,delay=0,pitch=0){
  if(!level(settings,'effects')||!ctx||document.hidden)return
  if(!cache.has(name))cache.set(name,buffer(effect(name)))
  const voice=ctx.createBufferSource()
  voice.buffer=cache.get(name)!
  voice.playbackRate.value=2**(pitch/12)
  voice.connect(effectsVolume)
  voices.set(voice,name)
  voice.onended=()=>{voices.delete(voice);voice.disconnect()}
  voice.start(ctx.currentTime+delay)
  if(name==='finale')fadeMusic(.027,3.17)
  if(name==='correct'||name==='retry')fadeMusic(.16,.41)
  console.debug('[声音] 播放',name,pitch)
}
export function stopCue(name?:Cue){
  for(const [source,type] of voices)if(!name||type===name)source.stop()
  if(!name||name==='finale')fadeMusic(normal,0)
}
function update(id:Channel,value?:number){
  const old=settings[id]
  const next=value===undefined
    ?{volume:old.volume||defaults[id],muted:level(settings,id)>0}
    :{volume:value,muted:old.muted}
  settings={...settings,[id]:next}
  unlock()
  if(ctx){
    const gain=id==='music'?musicVolume.gain:effectsVolume.gain
    gain.setTargetAtTime(level(settings,id)*100/defaults[id],ctx.currentTime,.012)
    if(id==='effects'&&!level(settings,id))stopCue()
    if(!enabled())void ctx.suspend()
    if(id==='effects'&&value===undefined&&!next.muted)cue('on')
  }
  try{localStorage.setItem(profileKey(settingsKey),JSON.stringify(settings));saved=true}
  catch(e){if(saved)console.warn('[声音] 设置仅在本次访问内有效',e);saved=false}
  subscribers.forEach(fn=>fn())
  if(value===undefined)console.info('[声音]',id,next.muted?'静音':'开启')
}
let saved=true

export function installSound(){
  // 切换档案时复用已有音轨，并立即按新用户的音量调整两个通道。
  const unsubscribe=onProfileChange(()=>{
    settings=loadMixer();saved=true
    stopCue()
    if(ctx){
      musicVolume.gain.setTargetAtTime(level(settings,'music')*100/defaults.music,ctx.currentTime,.012)
      effectsVolume.gain.setTargetAtTime(level(settings,'effects')*100/defaults.effects,ctx.currentTime,.012)
      if(!enabled())void ctx.suspend()
    }
    if(enabled())unlock()
    subscribers.forEach(fn=>fn())
    console.debug('[声音] 已恢复当前用户偏好')
  })
  // 预合成音乐，避免第一次点击时因生成波形而卡顿。
  const warm=window.setTimeout(()=>{if(level(settings,'music'))prepareMusic()},450)
  const gesture=(e:Event)=>{
    if((e.target as Element)?.closest?.('.soundToggle,.mixPanel'))return
    unlock()
  }
  const visibility=()=>{
    if(!ctx)return
    if(document.hidden){stopCue();void ctx.suspend()}
    else if(enabled())unlock()
  }
  const click=(e:MouseEvent)=>{
    const btn=(e.target as Element)?.closest?.('button')
    if(btn&&!btn.closest('.mixPanel')&&!btn.matches('.soundToggle,.tile,.spotPick,.target,.list,.calls button,.row button,.doorControls button,.shutDoor,.switch button,.replayShow'))cue('tap')
  }
  for(const event of ['pointerdown','keydown','touchend','click'])document.addEventListener(event,gesture,true)
  document.addEventListener('visibilitychange',visibility)
  document.addEventListener('click',click,true)
  return ()=>{
    unsubscribe();clearTimeout(warm);worker?.terminate();worker=undefined
    for(const event of ['pointerdown','keydown','touchend','click'])document.removeEventListener(event,gesture,true)
    document.removeEventListener('visibilitychange',visibility)
    document.removeEventListener('click',click,true)
    stopCue();void ctx?.close();ctx=undefined;backing=undefined;cache.clear()
  }
}
function subscribe(fn:()=>void){subscribers.add(fn);return ()=>{subscribers.delete(fn)}}
export function SoundSwitch(){
  const state=useSyncExternalStore(subscribe,()=>settings)
  const id=useId()
  const anchor=useRef<HTMLButtonElement>(null)
  const panel=useRef<HTMLDivElement>(null)
  const [open,setOpen]=useState(false)
  // 庆典在模态窗口内展示，弹层也放到同一个对话框中，避免被 inert 禁止点击。
  const [host,setHost]=useState<HTMLElement|null>(null)
  function toggle(){
    if(open){setOpen(false);return}
    const container=anchor.current!.closest('dialog')??document.body
    setHost(container)
    setOpen(true)
  }
  function position(el:HTMLDivElement){
    const box=anchor.current!.getBoundingClientRect()
    el.style.right=Math.max(10,innerWidth-box.right)+'px'
    el.style.top=box.bottom+12+'px'
  }
  useLayoutEffect(()=>{
    const el=panel.current
    if(!open||!el)return
    position(el);el.showPopover()
    el.querySelector('input')?.focus({preventScroll:true})
    const close=()=>{el.hidePopover();setOpen(false)}
    const outside=(e:Event)=>{if(!el.contains(e.target as Node)&&!anchor.current?.contains(e.target as Node))close()}
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();anchor.current?.focus()}
    }
    const resize=()=>position(el)
    window.addEventListener('keydown',key,true)
    window.addEventListener('pointerdown',outside,true)
    window.addEventListener('resize',resize)
    return ()=>{
      window.removeEventListener('keydown',key,true)
      window.removeEventListener('pointerdown',outside,true)
      window.removeEventListener('resize',resize)
    }
  },[open,host])
  return <>
    <button className="soundToggle" ref={anchor} onClick={toggle} aria-label="声音设置"
      title="声音设置" aria-expanded={open} aria-controls={open?id:undefined} aria-haspopup="dialog" data-silent={!enabled()}>
      {enabled()?<Volume2 size={20}/>:<VolumeX size={20}/>}
    </button>
    {open&&host&&createPortal(<div id={id} className="mixPanel" popover="manual" role="dialog" aria-label="声音设置"
      ref={panel}>
      <div className="mixTitle">声音设置<button aria-label="关闭声音设置" onClick={()=>{setOpen(false);anchor.current?.focus()}}><X size={18}/></button></div>
      {(['music','effects'] as const).map(channel=>{
        const name=channel==='music'?'背景音乐':'操作音效'
        const {volume,muted}=state[channel]
        const quiet=!level(state,channel)
        return <div className={'mixChannel '+channel} key={channel} data-quiet={quiet}>
          <label htmlFor={id+channel}>{channel==='music'?<Music2/>:<AudioLines/>}{name}<output>{muted?'已静音 · ':''}{volume}%</output></label>
          <div>
            <button aria-label={name+'静音'} aria-pressed={quiet} title={(quiet?'开启':'静音')+name}
              onClick={()=>update(channel)}>{quiet?<VolumeX/>:<Volume2/>}</button>
            <input type="range" id={id+channel} min={0} max={100} value={volume} aria-label={name+'音量'}
              aria-valuetext={volume+'%'} style={{'--fill':volume+'%'} as React.CSSProperties}
              onChange={e=>update(channel,e.currentTarget.valueAsNumber)}
              onPointerUp={()=>{if(channel==='effects')cue('pick')}}
              onKeyUp={e=>{if(channel==='effects'&&e.key.startsWith('Arrow'))cue('pick')}}/>
          </div>
        </div>
      })}
      {!saved&&<small role="alert">浏览器无法保存设置，本次访问仍然有效。</small>}
    </div>,host)}
  </>
}
