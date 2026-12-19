import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,Check,Clock3,RotateCcw,Trophy} from 'lucide-react'
import {ChallengeFace} from './Personality'
import {cue} from './sound'
import {foods} from './foods'
import {compareStorage,experiment} from './timeRules'
import {drawPrediction,type Prediction,type Side} from './predictionRules'
import './prediction.css'

const names={basket:'阴凉菜筐',sun:'日晒菜筐',shelf:'箱内搁板',drawer:'保湿抽屉',door:'门架'}
type Round={question:Prediction,choice?:Side,phase:'guess'|'playing'|'result',day:number,number:number,hits:number,replay?:boolean}

// 实验室原有设置留在展台，挑战只驱动自己的时钟。退出或换题会清理旧计时器。
export function usePrediction(initialId:number){
 const [round,set]=useState<Round|null>(null)
 const last=useRef<number|undefined>(undefined)
 function next(){
   const question=drawPrediction(last.current,!round&&experiment(initialId).room?2:undefined)
   last.current=question.id
   set({question,phase:'guess',day:0,number:(round?.number??0)+1,hits})
   console.info('[预测挑战] 抽题',foods[question.id][0],question.A,question.B)
 }
 function play(choice:Side){
   if(!round||round.phase==='playing')return
   cue('pick')
   set({...round,phase:'playing',choice,day:0,replay:round.phase==='result'})
 }
 const phase=round?.phase,question=round?.question,choice=round?.choice
 useEffect(()=>{
   if(phase!=='playing'||!question||!choice)return
   const start=performance.now()
   const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?450:4100
   const handle=setInterval(()=>{
     const progress=Math.min(1,(performance.now()-start)/duration)
     const day=Math.floor(progress*question.days*10)/10
     if(progress<1){
       set(old=>old&&old.day!==day?{...old,day}:old)
       return
     }
     clearInterval(handle)
     const ok=choice===question.winner
     cue(ok?'correct':'retry')
     console.info('[预测挑战] 揭晓',choice,question.winner,ok)
     set(old=>old&&{...old,day:question.days,phase:'result'})
   },50)
   return ()=>clearInterval(handle)
 },[phase,question,choice])
 // 本题分数从唯一一次选择派生，回放不会重复加分。
 const hits=(round?.hits??0)+((phase==='result'||round?.replay)&&choice===question?.winner?1:0)
 return {round,hits,play,exit:()=>set(null),next}
}

export function PredictionPanel({game}: {game:ReturnType<typeof usePrediction>}){
 const {round,hits,play,exit,next}=game
 if(!round)return null
 const {question:q,phase,choice,day,number}=round
 const ready=phase==='guess',done=phase==='result',ok=choice===q.winner
 const result=compareStorage(q.id,day,q.A,q.B)
 const zone=experiment(q.id).room?'室温':experiment(q.id).frozen?'冷冻':'冷藏'
 const sides:Side[]=['A','B']
 return <>
   <div className="labHeader predictHead">
     <button onClick={exit}><ArrowLeft size={16}/>实验室</button>
     <b>预测挑战 · 第 {number} 题</b>
     <span><Trophy size={16}/>答对 {hits} 题</span>
   </div>
   <div className="predictQuestion"><strong>{foods[q.id][0]}</strong>在哪一组能保鲜更久？</div>
   <div className="pairLabels">
     {sides.map(side=><div key={side}><b>{side} 组</b><span>{zone} {q[side].temp}°C · {names[q[side].place]}</span></div>)}
   </div>
   <div className="pairControls guesses">
     {sides.map(side=>{
       const state=side==='A'?result.left:result.right
       return <div key={side}>
         {ready?<button className="guess" onClick={()=>play(side)}>我选 {side} 组</button>:
          <div className={'guessState '+(done&&side===q.winner?'winner':'')}>
           {done&&side===q.winner&&<Check size={17}/>}{side===choice?'你的选择 · ':''}{state.label}
          </div>}
       </div>
     })}
   </div>
   <div className="predictionFoot">
     {!ready&&<div className="predictTime"><Clock3 size={17}/><b>已过 {day} 天</b>
       <progress aria-label="模拟时间" value={day} max={q.days}/><span>{q.days} 天</span>
     </div>}
     <div className="verdict" role="status">
       <ChallengeFace ok={done?ok:undefined} tries={number}/>
       {done?<div><b>{ok?'猜对啦！':'再想一想，'}{q.winner} 组的品质变化更慢</b>
         <div>{result.explanation}</div>
         <div>{(q.winner==='A'?result.right:result.left).advice}</div>
         {(result.left.warning||result.right.warning)&&<div className="predictWarning">{result.left.warning||result.right.warning}</div>}
       </div>:<b>{ready?'选出你的答案，看看时间会带来什么变化。':'你选了 '+choice+' 组，观察两边的变化吧！'}</b>}
     </div>
     {done&&<div className="predictActions">
       <button onClick={()=>play(choice!)}><RotateCcw size={16}/>再看一遍</button>
       <button onClick={next}>下一题<ArrowRight size={16}/></button>
     </div>}
     <div className="labNote safetyNote">本题比较模拟品质变化，不能用天数或外观判断食用安全。</div>
   </div>
 </>
}
