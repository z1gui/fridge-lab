import {ProfilePicker} from './ProfilePicker'
import {useEffect,useRef} from 'react'
import {ScanSearch,ArrowLeft,ChevronRight,LockKeyhole,Star,Trophy,RotateCcw} from 'lucide-react'
import {levels} from './challengeRules'
import type {Progress} from './progress'
import type {Pictures} from './Challenge'
import './levels.css'
import {cue,stopCue,SoundSwitch} from './sound'

export function Stars({value}:{value:number}){
  return <span className="starRow" aria-label={value+' 星'}>{[1,2,3].map(i=><Star key={i} className={i<=value?'gold':''}/>)}</span>
}

export function LevelMap({changed,progress,images,choose,exit,replay,saved,spot}:{changed:()=>void,spot:()=>void,progress:Progress,images:Pictures,choose:(i:number)=>void,exit:()=>void,replay:()=>void,saved:boolean}){
  const total=progress.best.reduce((a,b)=>a+b,0)
  const art=[[0,8],[4,3],[13,11],[16,1]]
  return <div className="levelMap">
    <div className="mapNav"><button onClick={exit}><ArrowLeft size={18}/>返回首页</button><div className="audioGroup"><SoundSwitch/><span><Star size={22}/>{total} / 12</span></div></div>
    <div className="mapContent">
      <ProfilePicker changed={changed}/>
      <h2>选择关卡</h2>
      <p>每过一关，解锁下一关。最高星级保存在本机。</p>
      <button className="spotEntry" onClick={spot}>
        <ScanSearch/><b>冰箱找茬</b><span>找出 3 件放错的食材</span>
        <em>{progress.spot?'继续找茬':'开始找茬'}<ChevronRight size={16}/></em>
      </button>
      <div className="levelGrid">
        {levels.map((level,i)=>{
          const locked=i>0&&!progress.best[i-1],draft=progress.drafts[i],best=progress.best[i]
          const n=level.counts.reduce((a,b)=>a+b,0)
          return <button className={'levelCard world'+i} key={i} disabled={locked} onClick={()=>choose(i)}>
            <span className="worldArt"><b>0{i+1}</b>{art[i].map(id=><img key={id} src={images[id]} alt=""/>)}
            {locked&&<span className="lock"><LockKeyhole size={21}/></span>}</span>
            <strong>{level.title}</strong>
            <small>{draft?'已放好 '+draft.placed.length+' / '+n+' 件':n+' 件食材'}</small>
            <Stars value={best}/>
            <span className="levelAction">{locked?'通过第 '+i+' 关解锁':draft?'继续挑战':best?'再挑战':'开始挑战'}{!locked&&<ChevronRight size={18}/>}</span>
          </button>
        })}
      </div>
      <div className="ratingKey"><span>零失误 <b>★★★</b></span><span>错 1～2 次 <b>★★</b></span><span>错 3 次及以上 <b>★</b></span></div>
      {!saved&&<p role="alert">本地存储不可用，刷新后进度将丢失。</p>}
      {progress.best.every(Boolean)&&<button className="replayShow" onClick={replay}><Trophy size={20}/>重看通关庆典</button>}
    </div>
  </div>
}

// 两侧礼花炮与空中星芒分批发射；粒子使用速度、重力、阻力和翻滚角度。
function Fireworks(){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const canvas=ref.current!,ctx=canvas.getContext('2d')
    if(!ctx||matchMedia('(prefers-reduced-motion: reduce)').matches)return
    let w=0,h=0,raf=0,last=performance.now(),elapsed=0,event=0
    function resize(){
      const dpr=Math.min(devicePixelRatio,2)
      w=canvas.clientWidth;h=canvas.clientHeight
      canvas.width=w*dpr;canvas.height=h*dpr;ctx!.setTransform(dpr,0,0,dpr,0,0)
    }
    resize();window.addEventListener('resize',resize)
    const colors=['#ffde44','#ffffff','#ff709f','#65ffda','#ffa13c','#93ddff']
    const particles:{x:number,y:number,vx:number,vy:number,spin:number,angle:number,life:number,color:string,kind:number}[]=[]
    const events=[0,.22,.64,.95,1.38,1.95,2.5,3.1,3.75,4.25]
    function burst(n:number){
      const cannon=n<2||n===6||n===7,side=n%2
      const x=cannon?side*w:w*(side?.76:.24)+w*(Math.random()-.5)*.2
      const y=cannon?h*.92:h*(.12+Math.random()*.31)
      for(let j=0;j<(cannon?100:62);j++){
        const angle=cannon?-Math.PI/2+(side?-1:1)*(.15+Math.random()*.94):Math.PI*2*j/62
        const speed=cannon?h*(1.23+Math.random()*.8):Math.min(w,h)*(.14+Math.random()*.34)
        particles.push({x,y,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),angle,spin:Math.random()*12-6,
          life:cannon?3.6:1.45,color:colors[j%colors.length],kind:cannon?0:j%5?1:2})
      }
    }
    function paint(now:number){
      const dt=Math.min(.05,(now-last)/1000);last=now;elapsed+=dt
      if(elapsed>=events[event])burst(event++)
      ctx!.clearRect(0,0,w,h)
      for(let i=particles.length-1;i>=0;i--){
        const p=particles[i]
        p.life-=dt
        if(p.life<=0||p.y>h+24){particles.splice(i,1);continue}
        p.vx*=Math.exp(-dt*.82);p.vy+=dt*h*(p.kind?.41:1.22)
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt
        ctx!.save();ctx!.translate(p.x,p.y);ctx!.fillStyle=p.color;ctx!.globalAlpha=Math.min(1,p.life*2)
        if(p.kind===1){
          ctx!.rotate(Math.atan2(p.vy,p.vx));ctx!.fillRect(-10,-1.5,14,3)
        }else{
          ctx!.rotate(p.angle)
          if(p.kind===2){ctx!.font='bold 22px sans-serif';ctx!.fillText('✦',-8,8)}
          else ctx!.fillRect(-5,-6,10*Math.cos(p.angle),14)
        }
        ctx!.restore()
      }
      if(event<events.length||particles.length)raf=requestAnimationFrame(paint)
    }
    raf=requestAnimationFrame(paint)
    return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',resize)}
  },[])
  return <canvas ref={ref} aria-hidden className="fireworks"/>
}

export function Finale({best,back}:{best:number[],back:()=>void}){
  const [total,max]=[best.reduce((a,b)=>a+b,0),best.length*3]
  const dialog=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const el=dialog.current!;el.showModal();return()=>el.close()},[])
  useEffect(()=>{cue('finale');return()=>stopCue('finale')},[])
  return <dialog ref={dialog} className="finale" aria-labelledby="finalTitle" onCancel={e=>{e.preventDefault();back()}}>
    <div className="rays"/><Fireworks/><SoundSwitch/>
    <div className="grandPrize">
      <div className="cup"><Trophy strokeWidth={1.45}/><Star/></div>
      <h2 id="finalTitle">{total===max?'满星通关！':'四关全通！'}</h2>
      <p>冰箱收纳达人</p>
      <div className="bestPanel"><b>最佳成绩　{total} / {max} 星</b>
        <div>{best.map((n,i)=><span key={i}>第 {i+1} 关<Stars value={n}/></span>)}</div>
      </div>
      <button onClick={back}><RotateCcw size={18}/>返回选关</button>
    </div>
  </dialog>
}
