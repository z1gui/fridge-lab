import {useEffect,useState} from 'react'
import {Pause,Play,RotateCcw,Timer,Smile,Meh,Frown,Thermometer,Columns2,Trophy} from 'lucide-react'
import {compareStorage,experiment,observe,type Conditions,type Place} from './timeRules'
import {foods} from './foods'
import './timeLab.css'

const placeNames={basket:'阴凉菜筐',sun:'日晒菜筐',door:'门架',drawer:'保湿抽屉',shelf:'箱内搁板'}
const shortNames={basket:'阴凉处',sun:'日晒处',door:'门架',drawer:'抽屉',shelf:'搁板'}

export function TimeLab({predict,id,temp,setTemp,day,setDay,place,setPlace,change,back,dual,toggle,other,setOther}:{
 predict:()=>void,dual:boolean,toggle:()=>void,other:Conditions,setOther:(v:Conditions)=>void,
 id:number,temp:number,setTemp:(v:number)=>void,day:number,setDay:(v:number)=>void,
 place:Place,setPlace:(p:Place)=>void,change:(i:number)=>void,back:()=>void
}){
 const [running,run]=useState(false)
 const {days,room,frozen,greens,hidden,min,max}=experiment(id)
 const left={temp,place}
 const result=compareStorage(id,day,left,other)
 const {position,advice,warning}=result.left
 const places:Place[]=room?['basket','sun']:greens?['shelf','drawer','door']:['shelf','door']
 // 左右控制只更新各自的条件，播放和时间轴始终由实验室统一管理。
 function climate(value:Conditions,side:string,update:(next:Conditions)=>void){
   return <div role="group" aria-label={side+'储存条件'} className="conditions">
     <div className="labRow climate"><Thermometer size={18}/>{room?'室温':frozen?'冷冻':'冷藏'}
       <input type="range" aria-label={side+'实验温度'} min={min} max={max} value={value.temp}
         onChange={e=>update({...value,temp:+e.target.value})}/>
       <b>{value.temp}°C</b>
     </div>
     <div className="positions">{places.map(p=><button key={p} aria-label={side+placeNames[p]} aria-pressed={value.place===p}
       onClick={()=>{update({...value,place:p});console.info('[时间实验]',side,'切换位置',p)}}><span className="fullPlace">{placeNames[p]}</span>{dual&&<span className="shortPlace">{shortNames[p]}</span>}</button>)}</div>
   </div>
 }
 function mood({level,label}:ReturnType<typeof observe>){
   const Mood=level===0?Smile:level<3?Meh:Frown
   return <span className={'mood tone'+level}><Mood size={19}/>{label}</span>
 }
 function updateLeft(next:Conditions){setTemp(next.temp);setPlace(next.place)}
 // 按实际经过时间推进，手动拖动会接管播放。
 useEffect(()=>{
   if(!running)return
   const start=performance.now(),from=day===days?0:day
   const handle=setInterval(()=>{
     const value=Math.min(days,from+Math.round((performance.now()-start)*days/1100)/10)
     setDay(value)
     if(value===days)run(false)
   },65)
   return ()=>clearInterval(handle)
 },[running,days])
 return <>
   <div className="labHeader">
   <div className="labTitle"><Timer size={20}/>时间实验
    <button className="compareToggle" aria-pressed={dual} onClick={toggle}><Columns2 size={16}/>{dual?'返回单组':'双组对比'}</button>
    <button className="predictStart" onClick={predict}><Trophy size={16}/>预测挑战</button>
   </div>
   <div className="labSubject">
    <select aria-label="实验食材" value={id} onChange={e=>change(+e.target.value)}>
     {foods.map(([name],i)=><option key={name} value={i}>{name}</option>)}
    </select>
    {!dual&&mood(result.left)}
   </div>
   </div>
   {dual&&<div className="pairLabels">
     <div><b>A 组</b>{mood(result.left)}</div>
     <div><b>B 组</b>{mood(result.right)}</div>
   </div>}
   <div className="timeline">
    <div className="labRow">
      <button aria-label={running?'暂停':'播放'} onClick={()=>run(!running)}>{running?<Pause/>:<Play/>}</button>
      <strong>{day===0?'刚放入':'已过 '+day+' 天'}</strong>
      <button aria-label="时间归零" onClick={()=>{run(false);setDay(0)}}><RotateCcw/></button>
    </div>
    <input type="range" aria-label="存放时间" min={0} max={days} step={.1} value={day}
      onChange={e=>{run(false);setDay(+e.target.value)}}/>
    <div className="ticks"><span>今天</span><span>{days/2} 天</span><span>{days} 天</span></div>
   </div>
   {dual?<div className="pairControls">
    {climate(left,'左侧',updateLeft)}
    {climate(other,'右侧',setOther)}
   </div>:climate(left,'',updateLeft)}
   <div className="labSummary">
   <div className="labNote safetyNote">时间和外观仅作示意，不能判断食用安全。</div>
   {dual?<div className="labLesson" role="status">
    <b>{result.title}</b> {result.explanation}
    {(warning||result.right.warning)&&<strong>{warning&&result.right.warning?'两侧':warning?'左侧':'右侧'}{warning||result.right.warning}</strong>}
   </div>:<div className="labLesson">
    {warning&&<strong>{warning}</strong>}
    {id!==15&&position}{advice}
    {hidden&&id!==15&&<div>表情只演示储存条件的影响。</div>}
   </div>}
   <div className="labNote">更改条件会从头推算，请遵循包装说明。 <a href="https://www.fda.gov/consumers/consumer-updates/are-you-storing-food-safely" target="_blank" rel="noreferrer">储存指南 ↗</a></div>
   <button className="labBack" onClick={back}>返回保存方法</button>
   </div>
 </>
}
