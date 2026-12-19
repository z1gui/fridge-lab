import {freezerRackFit,nearestZone} from './placementGeometry'
import {Crate} from './Pantry'
import type {Stock} from './challengeRules'
import {ChallengeFace} from './Personality'
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {useThree} from '@react-three/fiber'
import * as T from 'three'
import {ArrowLeft,Check,ShoppingBasket,Trophy,RotateCcw,Lightbulb,CheckCircle2,Undo2} from 'lucide-react'
import {build,prepareFood} from './model'
import {groceries,zones,judge,draw,levels} from './challengeRules'
import './challenge.css'
import {SpotPanel} from './SpotPanel'
import {newPuzzle,remaining,repair,misplaced,type Puzzle} from './spotRules'
import {cue,stopCue,SoundSwitch} from './sound'
import {Finale,LevelMap,Stars} from './Levels'
import {readProgress,saveProgress,record,rate,type Progress} from './progress'

export type Placement={id:number,z:number}
type Feedback=Placement & {ok:boolean,reason:string}
export type Pictures=Record<number,string>
export type PictureLoader=(ids:number[])=>void
const pics:Pictures={}

// 复用食材的 3D 模型生成透明缩略图，只渲染一次，避免同时创建多个 WebGL 上下文。
function thumbnails(gl:T.WebGLRenderer,items:T.Group[],batch=groceries){
  if(batch.every(item=>pics[item.id]))return pics
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,30)
  const sun=new T.DirectionalLight(0xfff6ec,2.3)
  sun.position.set(-4,6,5)
  // 小图也保留逆光轮廓，便于分辨重叠的果粒与叶片。
  const rim=new T.DirectionalLight(0xecf7ff,1.18)
  rim.position.set(3,2,-3)
  scene.add(sun,rim,new T.HemisphereLight(0xffffff,0xc4d9ff,1.65))
  const side=160,rt=new T.WebGLRenderTarget(side,side,{samples:0})
  rt.texture.colorSpace=T.SRGBColorSpace
  const old=gl.getRenderTarget(),canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const ctx=canvas.getContext('2d')!,data=ctx.createImageData(side,side)
  const pixels=new Uint8Array(data.data.length)
  try{
    gl.setRenderTarget(rt)
    for(const {id} of batch){
      if(pics[id])continue
      const o=prepareFood(items[id]).clone()
      o.visible=true;o.position.set(0,0,0);o.rotation.set(0,.29,0);o.scale.setScalar(1)
      o.children[0].visible=false
      scene.add(o)
      const bounds=new T.Box3()
      o.updateMatrixWorld()
      o.traverseVisible(m=>{if(m instanceof T.Mesh&&m.material.visible)bounds.union(new T.Box3().setFromObject(m))})
      const center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
      cam.position.copy(center).add(new T.Vector3(0,1.65,5));cam.lookAt(center)
      cam.zoom=1.85/Math.max(size.x,size.y+size.z*.24);cam.updateProjectionMatrix()
      gl.setRenderTarget(rt);gl.render(scene,cam);gl.setRenderTarget(null);gl.readRenderTargetPixels(rt,0,0,side,side,pixels)
      for(let y=0;y<side;y++)data.data.set(pixels.subarray(y*side*4,(y+1)*side*4),(side-1-y)*side*4)
      ctx.putImageData(data,0,0);pics[id]=canvas.toDataURL()
      scene.remove(o)
    }
  }finally{gl.setRenderTarget(old);rt.dispose()}
  if(Object.keys(pics).length===groceries.length)console.info('[挑战] 不同缩略图数量',new Set(Object.values(pics)).size)
  return pics
}

export type GameState={
  stock:Stock,roomTemp:number,load:React.RefObject<PictureLoader|null>,
  reaction:boolean|undefined,reactTo:(ok?:boolean)=>void,playing:boolean, board:React.RefObject<HTMLElement|null>, placed:Placement[],
  opened:boolean[],ready:(pictures:Pictures)=>void
}

// 首批模型使用既有外形尺寸，扩展模型直接读取建模时测出的尺寸。
const heights=[1.14,.67,.84,.98,.72,.64,.6,.68,.6,.7,.7,.54,.54,.82,.82,.66,.81]
const widths=[.59,1.46,1.2,1.18,2.18,2.12,.65,1.05,.65,1.13,1.29,1.03,1.03,.94,.94,2.35,2.32]
function dimensions(o:T.Group,i:number):number[]{
 return o.userData.dim??[widths[i],heights[i],[.53,.89,.83,.88,1.11,1.06,.65,.85,.65,.55,.72,.48,.48,.43,.43,.43,.24][i]]
}
// 在首页的同一场景中重排模型；退出时恢复原父节点、坐标、朝向和大小。
export function useGameItems(model:ReturnType<typeof build>,game:GameState){
  const {root,doors,foods}=model
  const {gl}=useThree()
  // 首页只挂载当期库存，避免未展示的模型参与拾取和绘制。
  const anchors=useMemo(()=>foods.slice(0,17).map((o,i)=>({
    parent:o.parent!,pos:o.position.clone(),rot:o.rotation.clone(),size:dimensions(o,i),base:o.scale.x
  })),[foods])
  useLayoutEffect(()=>{
    if(game.playing)return
    foods.forEach(o=>{o.removeFromParent();o.visible=false})
    game.stock.slots.forEach((id,i)=>{
      const o=prepareFood(foods[id]),slot=anchors[i],size=dimensions(o,id)
      const fit=i===16?freezerRackFit(size):null
      o.userData.homeDepth=fit?.depth??1
      const scale=fit?.scale??slot.base*Math.min(slot.size[0]/size[0],slot.size[1]/size[1],slot.size[2]/size[2],1.35)
      slot.parent.add(o);o.position.copy(slot.pos);o.rotation.copy(slot.rot)
      o.userData.rack=slot.parent!==root;o.userData.homeScale=scale
      o.scale.set(scale,scale,scale*o.userData.homeDepth);o.visible=true
      if(fit)console.info('[冷冻门架]',groceries[id].name,'展示比例',scale)
    })
    console.info('[首页] 当前货架',game.stock.slots.map(id=>groceries[id].name))
  },[game.stock,game.playing,foods,anchors,root])
  // 进入关卡前只生成该关所需的缩略图；切换新库存时只补菜筐。
  useLayoutEffect(()=>{
    // 图鉴已使用静态图集，只为当期菜筐和挑战生成实时缩略图。
    const load:PictureLoader=ids=>game.ready({...thumbnails(gl,foods,ids.map(id=>groceries[id]))})
    game.load.current=load
    load(game.playing?[0,8,4,3,13,11,16,1]:game.stock.room)
    return ()=>{game.load.current=null}
  },[game.playing,gl,foods,game.stock,game.ready,game.load])
  useLayoutEffect(()=>{
    if(!game.playing)return
    foods.forEach(o=>o.visible=false)
    // 层架均分宽度，冷冻室分两层，门架按三排分布，避免同一区域重复放置时相互遮挡。
    game.placed.forEach(({id,z},idx)=>{
      const item=prepareFood(foods[id]),rack=z===3||z===5
      if(z===6)return
      const [width,height]=dimensions(item,id)
      const occupants=game.placed.filter(p=>p.z===z)
      const rows=z===4?2:z===3?3:1
      const order=occupants.findIndex(p=>p.id===id)
      const row=order%rows,col=Math.floor(order/rows)
      const count=Math.ceil((occupants.length-row)/rows)
      const step=(rack?2.52:2.78)/count
      const x=step*(col-(count-1)/2)
      const mount=rack?doors[z===3?0:1].children[0]:root
      mount.add(item);item.visible=true;item.rotation.set(0,rack?Math.PI:0,0)
      const y=z===3?[.76,-.23,-1.28][row]:z===4?[-1.9,-2.79][row]:[1.54,.35,-.91,0,0,-.24][z]
      item.position.set(rack?-x:x,y,rack?-.44:.4)
      // 找茬时奶盒等高件可能出现在矮格中，按净高一并限制尺寸。
      const clearance=z===4?.755:rack?.85:1.135
      const base=Math.min((step-.055)/width,id===8?1.22:1,clearance/height,rack&&id===5?.88:1.25)
      item.userData.targetScale=base
      item.userData.hitWidth=width*base
      item.userData.hitHeight=height*base
      if(idx===game.placed.length-1&&!matchMedia('(prefers-reduced-motion: reduce)').matches)item.scale.setScalar(.08)
      else item.scale.setScalar(base)
    })
  },[game.playing,game.placed,foods,root,doors])
}

let lastBasket:ReturnType<typeof draw>|undefined
type Controls=GameState & {setDoors:React.Dispatch<React.SetStateAction<boolean[]>>,prepare:(enter:boolean)=>void,exit:()=>void,images:Pictures,place:React.Dispatch<React.SetStateAction<Placement[]>>,toggle:(i:number)=>void}
export function Challenge({setDoors,roomTemp,load,reaction,reactTo,prepare,exit,placed,place,images,board,opened,toggle}:Controls){
  const [puzzle,setPuzzle]=useState<Puzzle|null>(null)
  const [clue,setClue]=useState<number|null>(null)
  const [carried,carry]=useState<number|null>(null)
  const [progress,update]=useState(readProgress)
  const [saved,setSaved]=useState(true)
  const [menu,showMenu]=useState(true)
  const [show,celebrate]=useState(false)
  const [round,setRound]=useState(()=>draw(0))
  const level=levels[round.index],basket=round.ids.map(id=>groceries[id])
  const [selected,select]=useState<number|null>(null)
  const [feedback,tell]=useState<Feedback|null>(null)
  const [errors,miss]=useState(0),[hover,highlight]=useState(-1),[tries,attempt]=useState(0)
  const done=puzzle?remaining(puzzle.items)===0:placed.length===basket.length
  // 两种玩法共用反馈时长，连续答题时取消上一题的计时器。
  useEffect(()=>{
    reactTo(feedback?.ok)
    if(!feedback||done)return
    const reset=setTimeout(()=>reactTo(undefined),1800)
    return ()=>{clearTimeout(reset);reactTo(undefined)}
  },[feedback,reactTo,done])
  const ghost=useRef<HTMLImageElement>(null)
  const drag=useRef<{id:number,x:number,y:number,pointer:number,moved:boolean,again:boolean}|null>(null)
  const [sparkle,burst]=useState(false)
  // 先让最后一件食材落位，然后依次合上两扇门。换局或退出会取消尚未执行的动作。
  useEffect(()=>{
    burst(false)
    if(!done||menu)return
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    const timers=[
      setTimeout(()=>setDoors(old=>[old[0],false]),reduced?0:540),
      setTimeout(()=>setDoors([false,false]),reduced?0:810),
      setTimeout(()=>{
        burst(true);cue('star',0,7)
        console.info('[挑战] 双门合拢，播放成功特效')
      },reduced?40:1430)
    ]
    return ()=>timers.forEach(clearTimeout)
  },[done,menu,setDoors])
  const current=groceries.find(f=>f.id===(feedback?.id??selected))
  const last=!puzzle&&round.index===levels.length-1
  function commit(next:Progress){
    update(next);setSaved(saveProgress(next))
  }
  function toMap(){
    cancel();setPuzzle(null);setClue(null);celebrate(false);showMenu(true);select(null);tell(null);prepare(false)
  }
  function beginSpot(fresh=false){
    cancel()
    const next=!fresh&&progress.spot?progress.spot:newPuzzle(puzzle?.initial)
    console.info('[找茬] 开始游戏，剩余错位',remaining(next.items))
    load.current?.(next.items.map(p=>p.id))
    setPuzzle(next);place(next.items);select(null);setClue(null);tell(null);miss(next.errors);showMenu(false)
    commit({...progress,spot:next})
    if(menu)prepare(true)
    else opened.forEach((open,i)=>{if(!open)toggle(i)})
  }
  // 直达链接要等主画布的模型和缩略图入口可用。
  useEffect(()=>{
    if(menu&&location.hash==='#spot'&&images[0]&&load.current){
      history.replaceState(null,'',location.pathname+location.search+'#challenge')
      beginSpot()
    }
  },[menu,images])
  function hint(){
    const target=placed.find(misplaced)
    if(!target)return
    const door=target.z>=4?1:0
    if(target.z!==6&&!opened[door])toggle(door)
    select(null);tell(null);setClue(target.id);cue('pick',0,5)
    console.info('[找茬] 已标记待检查食材')
  }
  function begin(index:number,fresh=false){
    if(index>0&&!progress.best[index-1])return
    cancel()
    const resume=!fresh&&progress.drafts[index]
    const previous=index===0?lastBasket:round
    const next=resume?resume.round:draw(index,previous)
    if(index===0)lastBasket=next
    console.info('[挑战]',resume?'恢复进度':'抽题',index+1,next.ids)
    load.current?.(next.ids)
    setRound(next);showMenu(false);celebrate(false)
    place(resume?resume.placed:[]);select(null);tell(null);miss(resume?resume.errors:0);highlight(-1)
    if(menu)prepare(true)
    else opened.forEach((open,i)=>{if(!open)toggle(i)})
    if(!resume)commit(record(progress,{round:next,placed:[],errors:0}))
  }
  // 等本关的彩星绽放完再进入全屏庆典，手动提前进入时取消自动跳转。
  useEffect(()=>{
    if(menu||show||!last||!done||!sparkle||!progress.best.every(Boolean))return
    const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?1500:2050
    const timer=window.setTimeout(()=>celebrate(true),delay)
    return()=>window.clearTimeout(timer)
  },[menu,show,last,done,sparkle,progress])
  // 得分音阶跟随每颗金星，切走时取消还没响起的音符。
  useEffect(()=>{
    if(menu||!done||show)return
    for(let i=0;i<rate(errors);i++)cue('star',.24+i*.14,[0,4,7][i])
    return ()=>stopCue('star')
  },[menu,done,errors,show])
  function choose(id:number){setClue(null);cue('pick',0,id%4);select(id);tell(null)}
  function drop(id:number,z:number){
    if((z!==6&&!opened[z>=4?1:0])||done)return
    if(puzzle){
      const original=placed.find(p=>p.id===id)
      if(!original||original.z===z){select(null);return false}
      const {ok,reason,next}=repair(puzzle,id,z)
      cue(ok?'correct':'retry')
      console.info('[找茬] 移动',id,original.z,z,ok)
      setPuzzle(next);place(next.items);miss(next.errors);select(null);setClue(null)
      tell({id,z,ok,reason});attempt(n=>n+1)
      const finished=remaining(next.items)===0
      commit({...progress,spot:finished?undefined:next,
        spotBest:finished?Math.max(progress.spotBest??0,rate(next.errors)):progress.spotBest})
      return ok
    }
    if(placed.some(p=>p.id===id))return
    const result=judge(id,z)
    cue(result.ok?'correct':'retry')
    console.info('[挑战] 放置',id,zones[z].name,result.ok)
    tell({id,z,...result});attempt(t=>t+1)
    const next=result.ok?[...placed,{id,z}]:placed
    commit(record(progress,{round,placed:next,errors:errors+(result.ok?0:1)}))
    if(result.ok){place(next);select(null)}
    else{miss(n=>n+1);select(id)}
    return result.ok
  }
  // 用指针捕获统一处理鼠标与触摸，命中检测忽略拖动预览本身。
  function zoneAt(x:number,y:number){
    const scope=board.current?.closest('.gameLayout')
    if(!scope)return -1
    const rects=Array.from(scope.querySelectorAll<HTMLElement>('[data-zone]'),el=>{
      const {left,right,top,bottom}=el.getBoundingClientRect()
      return {z:Number(el.dataset.zone),left,right,top,bottom}
    })
    return nearestZone(x,y,rects,Math.max(14,board.current!.clientWidth*.034))
  }
  function cancel(){
    drag.current=null;highlight(-1);carry(null)
    if(ghost.current)ghost.current.hidden=true
  }
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!show){if(drag.current||selected!==null){cancel();select(null);tell(null)}else if(menu)exit();else toMap()}}
    window.addEventListener('keydown',key);window.addEventListener('blur',cancel)
    return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('blur',cancel)}
  },[selected,exit,show,menu])
  function start(e:React.PointerEvent<HTMLButtonElement>,id:number){
    if(e.button!==0||drag.current)return
    if(e.isTrusted)e.currentTarget.setPointerCapture(e.pointerId)
    drag.current={id,x:e.clientX,y:e.clientY,pointer:e.pointerId,moved:false,again:selected===id}
    choose(id)
    const g=ghost.current!;g.getAnimations().forEach(a=>a.cancel());g.hidden=true;g.src=images[id]
  }
  function move(e:React.PointerEvent){
    const d=drag.current
    if(!d||d.pointer!==e.pointerId)return
    if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return
    if(!d.moved&&puzzle)carry(d.id)
    d.moved=true
    const g=ghost.current!;g.hidden=false;g.style.left=e.clientX+'px';g.style.top=e.clientY+'px'
    highlight(zoneAt(e.clientX,e.clientY))
  }
  function finish(e:React.PointerEvent){
    const d=drag.current
    if(!d||d.pointer!==e.pointerId)return
    drag.current=null;highlight(-1);carry(null)
    if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<5){if(puzzle&&d.again)select(null);return}
    const z=zoneAt(e.clientX,e.clientY),g=ghost.current!
    g.style.left=e.clientX+'px';g.style.top=e.clientY+'px'
    if(z<0)console.debug('[拖放] 落点在有效区域外',d.id,e.clientX,e.clientY)
    if(z>=0&&drop(d.id,z)){g.hidden=true;return}
    const back=g.animate([{translate:'0 0'},{translate:(d.x-e.clientX)+'px '+(d.y-e.clientY)+'px'}],
      {duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:330,easing:'ease-out'})
    back.onfinish=()=>{g.hidden=true}
  }
  const pantry=placed.filter(p=>p.z===6).map(p=>p.id)
  const finale=show?<Finale best={progress.best} back={toMap}/>:null
  if(menu)return <><LevelMap changed={()=>{update(readProgress());setSaved(true)}} spot={()=>beginSpot()} progress={progress} images={images} choose={begin} exit={exit} replay={()=>celebrate(true)} saved={saved}/>{finale}</>
  return <div className="challenge" onDragStart={e=>e.preventDefault()}>
    {finale}
    <div className="gameTop"><button onClick={toMap}><ArrowLeft/>选择关卡</button><h2>{puzzle?'冰箱找茬':'食材放置挑战'}</h2><div className="audioGroup"><SoundSwitch/><button onClick={()=>puzzle?beginSpot(true):begin(round.index,true)}><RotateCcw/>{puzzle?'换一局':'换一篮'}</button></div></div>
    <div className="gameLayout">
      <div className="boardWrap">
      <section ref={board} className="cabinet" aria-label="冰箱放置区域">
        {done&&sparkle&&<div className="spotBurst" aria-hidden="true">
          {Array.from({length:38},(_,i)=><i key={i} style={{'--angle':i*137.5+'deg','--reach':(32+i%6*4)+'cqw','--delay':(i%7)*.055+'s',color:['#ffce3b','#ffffff','#ff8054','#49f7c0','#ff88cb'][i%5]} as React.CSSProperties}>{i%3?'✦':'●'}</i>)}
          <b><Trophy/>全部归位！</b>
        </div>}
        {opened[0]&&<ChallengeFace ok={reaction} tries={tries}/>}
        {opened.map((open,i)=>!open&&!done&&<button className={'shutDoor door'+i} key={i} onClick={()=>toggle(i)}>打开{ i?'冷冻':'冷藏'}门</button>)}
        {zones.map(({x,y,w,h,name},z)=>{
          if(done||z===6||!opened[z>=4?1:0])return null
          const suggested=!puzzle&&round.index===0&&selected!==null&&groceries[selected].allowed.includes(z)
          const marked=feedback?.z===z
          return <button key={z} data-zone={z} className={'target '+(puzzle?'spotZone ':'')+(suggested?'recommended ':'')+(hover===z?'over ':selected!==null?'aim ':'')+(marked?(feedback.ok?'hit':'wrong'):'')}
            style={{left:x+'%',top:y+'%',width:w+'%',height:h+'%'}} onClick={()=>{if(selected!==null)drop(selected,z);else if(z===3||z===5)toggle(z===3?0:1)}}>
            <span>{name}</span>
            {marked&&<b aria-hidden key={tries}>{feedback.ok?'✦  ✓  ✦':'再试试'}</b>}
          </button>
        })}
        {puzzle&&!done&&placed.map(({id,z})=>z!==6&&opened[z>=4?1:0]&&
          <button key={id} data-spot={id} aria-label={groceries[id].name+'，'+zones[z].name} title={groceries[id].name}
            className={'spotPick '+(clue===id?'clue ':'')+(carried===id?'carried':'')}
            aria-pressed={selected===id} disabled={!images[id]}
            onPointerDown={e=>start(e,id)} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel}
            onLostPointerCapture={()=>{if(drag.current)cancel()}}
            onClick={e=>{if(e.detail===0)choose(id)}}/>)}
      </section>
      <div className="pantryRow"><div className="doorControls">{opened.map((open,i)=><button key={i} disabled={done} aria-pressed={open} onClick={()=>{select(null);setClue(null);toggle(i)}}>{open?'关闭':'打开'}{i?'冷冻门':'冷藏门'}</button>)}</div>
      </div>
      </div>
      {/* 两种挑战共用大菜筐和落区，只有找茬允许把已放入的食材重新拖出。 */}
      <div className="spotSide">
        <section data-zone={6} aria-label="室温菜筐" className={'spotCrate '+(hover===6?'over ':!puzzle&&round.index===0&&selected!==null&&groceries[selected].group===4?'recommended ':selected!==null?'aim ':'')+(feedback?.z===6?(feedback.ok?'hit':'wrong'):'')}>
          <button className="crateTarget" aria-label="放入室温菜筐" onClick={()=>{if(selected!==null&&!done)drop(selected,6)}}>
            <span>室温菜筐<small>{roomTemp}°C</small></span>
            <Crate ids={[]} images={images}/>
          </button>
          <div className="crateFoods">
          {puzzle&&!done&&pantry.map(id=><button key={id} data-spot={id} title={groceries[id].name} aria-label={groceries[id].name+'，室温菜筐'}
          className={'spotPick '+(clue===id?'clue ':'')+(carried===id?'carried':'')}
          aria-pressed={selected===id} onPointerDown={e=>start(e,id)} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel}
          onLostPointerCapture={()=>{if(drag.current)cancel()}} onClick={e=>{if(e.detail===0)choose(id)}}><img draggable={false} alt="" src={images[id]}/></button>)}
          {(!puzzle||done)&&pantry.map(id=><img key={id} src={images[id]} alt={groceries[id].name}/>)}
          </div>
        </section>
        {puzzle?<SpotPanel {...{puzzle,images,selected,feedback,tries,saved,hint}} best={progress.spotBest??0}
        restart={()=>beginSpot(true)} exit={toMap}/>:<section className={'basket placementPanel level'+round.index}>
        <div className="levelTitle"><span>第 {round.index+1} / {levels.length} 关</span>{level.title}</div>
        <div className="basketTitle"><ShoppingBasket/>购物篮 <small>失误 {errors} 次</small><span>{placed.length} / {basket.length}</span></div>
        <div className="progress">{basket.map(({id},i)=><i key={id} className={i<placed.length?'filled':''}/>)}</div>
        {!done?<div className="tiles">{basket.map(({id,name})=>{
          const used=placed.some(p=>p.id===id)
          return <button key={id} className="tile" data-food={id} aria-pressed={selected===id} disabled={used||!images[id]}
            onPointerDown={e=>start(e,id)} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel}
            onLostPointerCapture={()=>{if(drag.current)cancel()}} onClick={e=>{if(e.detail===0)choose(id)}}>
            {images[id]&&<img draggable={false} src={images[id]} alt=""/>}<span>{name}</span>{used&&<Check/>}
          </button>
        })}</div>:<div className="won">
          <Stars value={rate(errors)}/>
          <h2>{errors===0?'完美过关！':'这一篮收好啦！'}</h2>
          <p>本次放错 {errors} 次 · 获得 {rate(errors)} 星</p>
          <div className="resultButtons">
            <button onClick={()=>last?celebrate(true):begin(round.index+1)}>{last?'通关庆典':'下一关'}</button>
            <button onClick={()=>begin(round.index,true)}>再试一次</button>
          </div>
        </div>}
        {!saved&&<small role="alert">存档失败，请检查浏览器存储设置。</small>}
        <div role="status" className={'guide '+(feedback?feedback.ok?'correct':'retry':'')}>
          {feedback?<div key={tries}><b>{feedback.ok?<CheckCircle2/>:<Undo2/>}<span>{current?.name}</span><small>{feedback.ok?'放对啦！':'换个位置试试'}</small></b>{feedback.reason}</div>:
            <div><b><Lightbulb/>{current?<><span>{current.name}</span><small>放哪儿？</small></>:'刚从超市回来'}</b>{current?(current.hint+(opened.every(Boolean)?'拖到对应区域，或直接点选位置。':'菜筐可直接放置，冰箱请先开门。')):level.tip}</div>}
        </div>
      </section>}
      </div>
    </div>
    <img className="carry" alt="" ref={ghost} hidden/>
  </div>
}
