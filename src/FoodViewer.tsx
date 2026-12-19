import {PredictionPanel,usePrediction} from './Prediction'
import {TimeLab} from './TimeLab'
import {FoodStage} from './FoodStage'
import {alternate,experiment,observe,type Place} from './timeRules'
import {librarySnapshot,saveFood,subscribeLibrary} from './catalogLibrary'
import {useSyncExternalStore,useState,useLayoutEffect,useRef,useMemo} from 'react'
import {Timer,X,ChevronRight,Heart} from 'lucide-react'
import * as T from 'three'
import {foods} from './foods'

export type Exhibit={source:T.Group,x:number,y:number,width:number}
export function FoodViewer({id,get,close,temps,lab,setLab,change,compare,setCompare}:{compare:boolean,setCompare:(v:boolean)=>void,temps:number[],lab:boolean,setLab:(b:boolean)=>void,change:(i:number)=>void,id:number,get:(i:number)=>Exhibit,close:(guide:boolean)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),stage=useRef<HTMLDivElement>(null)
 const [name,location,tip,reason]=foods[id]
 const favorite=useSyncExternalStore(subscribeLibrary,librarySnapshot).favorites.includes(id)
 const {frozen,room,min,max}=experiment(id)
 const [temp,setTemp]=useState(Math.max(min,Math.min(max,temps[room?2:frozen?1:0])))
 const [day,setDay]=useState(0)
 const [place,setPlace]=useState<Place>(room?'basket':location.includes('门架')?'door':'shelf')
 const game=usePrediction(id)
 const quiz=game.round
 const dual=!!quiz||compare&&lab
 const [other,setOther]=useState(()=>alternate(id,{temp,place}))
 const [tried,setTried]=useState(dual)
 function toggle(){
   if(!tried){setOther(alternate(id,{temp,place}));setTried(true)}
   setCompare(!dual)
   console.info('[时间实验]',dual?'切回单组':'开启双组对比',name)
 }
 // 只替换展台上的临时模型，保留用户原来的单组或双组实验。
 const shown=quiz?.question.id??id
 const left=quiz?.question.A??{temp,place},right=quiz?.question.B??other
 const elapsed=quiz?.day??day
 const age=lab?observe(shown,elapsed,left.temp,left.place).age:0
 const exhibit=useMemo(()=>get(id),[id])
 const source=useMemo(()=>shown===id?exhibit.source:get(shown).source,[shown,exhibit])
 const closing=useRef(false)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 function fly(back:boolean){
   const el=stage.current!,r=el.getBoundingClientRect(),from=back?get(id):exhibit
   const dx=from.x-r.left-r.width/2,dy=from.y-r.top-r.height/2
   const scale=T.MathUtils.clamp(from.width/(Math.min(r.width,r.height)*.72),.12,.68)
   const frames=[{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+') rotate(-10deg)'}]
   if(!back)frames.push({transform:'scale(1.035) rotate(1.5deg)'})
   frames.push({transform:'none'})
   return el.animate(frames,
     {duration:reduced?0:back?285:520,direction:back?'reverse':'normal',easing:'cubic-bezier(.22,.8,.26,1)'})
 }
 useLayoutEffect(()=>{
   const modal=dialog.current!
   modal.showModal()
   // 只有打开实际展台才记一次，自动旋转、播放与预测换题不重复计入。
   saveFood('visit',id)
   const originalVisibility=exhibit.source.visible
   exhibit.source.visible=false
   console.info('[食材展台] 展开',name)
   return ()=>{exhibit.source.visible=originalVisibility;modal.close()}
 },[exhibit])
 function dismiss(guide=false){
   if(closing.current)return
   closing.current=true
   if(quiz)game.exit()
   stage.current!.getAnimations().forEach(a=>a.cancel())
   fly(true).onfinish=()=>{console.info('[食材展台] 收起',name);close(guide)}
 }
 return <dialog ref={dialog} className={dual?'viewer simulating comparing':lab?'viewer simulating':'viewer'} aria-label={quiz?'预测挑战':name+' 立体查看'} onCancel={e=>{e.preventDefault();dismiss()}}
   onClick={e=>{if(e.target===dialog.current)dismiss()}}>
   <div className="labShell">
   <FoodStage {...{stage,source,age,reduced}} id={shown}
     otherAge={dual?observe(shown,elapsed,right.temp,right.place).age:undefined}
     onReady={()=>{if(!closing.current&&stage.current)fly(false)}}/>
   <div key={String(lab)} className={'card detail'+(lab?' timeCard':'')}>
    <button className="close" aria-label="关闭" onClick={()=>dismiss()}><X size={19}/></button>
    {quiz?<PredictionPanel game={game}/>:lab?<TimeLab predict={game.next} {...{id,temp,setTemp,day,setDay,place,setPlace,change,dual,toggle,other,setOther}} back={()=>{setCompare(false);setLab(false)}}/>:<>
    <span className="loc">{location}</span>
    <button className="detailFavorite" aria-label={favorite?'取消收藏':'收藏食材'} aria-pressed={favorite} onClick={()=>saveFood('favorite',id)}><Heart size={17}/>{favorite?'已收藏':'收藏'}</button>
    <h2>{name}</h2><p>{tip}</p><b>为什么这样放？</b><p>{reason}</p>
    <button className="labStart" onClick={()=>{setLab(true);console.info('[时间实验] 开始',name)}}><Timer size={18}/>时间实验</button>
    <button className="next" onClick={()=>dismiss(true)}>查看全部食材 <ChevronRight size={15}/></button></>}
   </div>
   </div>
 </dialog>
}
