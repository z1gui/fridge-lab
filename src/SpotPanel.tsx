import {Check,CheckCircle2,Lightbulb,ScanSearch,Undo2} from 'lucide-react'
import {groceries,zones} from './challengeRules'
import {mistakes,misplaced,remaining,type Puzzle} from './spotRules'
import {rate} from './progress'
import {Stars} from './Levels'
import type {Pictures} from './Challenge'
import './spot.css'

type Props={
  puzzle:Puzzle,images:Pictures,selected:number|null,feedback:{id:number,ok:boolean,reason:string}|null,
  tries:number,best:number,saved:boolean,hint:()=>void,restart:()=>void,exit:()=>void
}
export function SpotPanel({puzzle,images,selected,feedback,tries,best,saved,hint,restart,exit}:Props){
  const fixed=mistakes-remaining(puzzle.items),done=fixed===mistakes
  const chosen=puzzle.items.find(p=>p.id===selected)
  // 仅显示已经改正的食材，未解决的答案不在面板中泄露。
  const solved=puzzle.items.filter(p=>!misplaced(p)&&puzzle.initial.some(v=>v.id===p.id&&misplaced(v)))
  return <section className="basket spotPanel">
    <div className="spotTitle"><ScanSearch/>已纠正 {fixed} / {mistakes}<small>失误 {puzzle.errors} 次</small></div>
    <div className="caseSlots">{[0,1,2].map(i=>{
      const item=solved[i]
      return <div key={i} className={item?'solved':''}>{item?<><img src={images[item.id]} alt=""/><Check/><span>{groceries[item.id].name}</span></>:'?'}</div>
    })}</div>
    {done?<div className="won">
      <Stars value={rate(puzzle.errors)}/><h2>三处都找到了！</h2>
      <p>本局 {rate(puzzle.errors)} 星 · 找茬最佳 {best} 星</p>
      <div className="resultButtons"><button onClick={restart}>再来一局</button><button onClick={exit}>返回选关</button></div>
    </div>:<div className="spotInstructions">
      <p>冰箱和菜筐共 8 件食材。把放错的 3 件拖到合适的位置，也可以点选食材后再点层架或菜筐。</p>
      <button onClick={hint}><Lightbulb size={17}/>给我一个提示</button>
    </div>}
    <div role="status" className={'guide '+(feedback?feedback.ok?'correct':'retry':'')}>
      {feedback?<div key={tries}><b>{feedback.ok?<CheckCircle2/>:<Undo2/>}<span>{groceries[feedback.id].name}</span><small>{feedback.ok?'改对啦！':'再看看'}</small></b>{feedback.reason}</div>:
       chosen?<div><b><span>{groceries[chosen.id].name}</span><small>{zones[chosen.z].name}</small></b>{groceries[chosen.id].hint||'按日常储存要求判断。'}再点一次可取消选择。</div>:
       <div><b><Lightbulb/>本局提示</b>留意室温菜筐、包装要求和食材状态。点击食材查看保存条件，不计失误。</div>}
    </div>
    {!saved&&<small role="alert">进度暂时无法保存。</small>}
  </section>
}
