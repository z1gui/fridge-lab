import {profileKey} from './localProfiles.ts'
import {validPuzzle,type Puzzle} from './spotRules.ts'
import {groceries, judge, levels, type Round} from './challengeRules.ts'

export type Slot={id:number,z:number}
export type SavePoint={round:Round,placed:Slot[],errors:number}
export type Progress={spot?:Puzzle,spotBest?:number,best:number[],drafts:(SavePoint|null)[]}
export const storageKey='fridge-lab:challenge:v1'
export const emptyProgress=():Progress=>({best:levels.map(()=>0),drafts:levels.map(()=>null)})
export const rate=(errors:number)=>errors===0?3:errors<=2?2:1

// 存档可能来自旧版本；逐关校验，避免一个异常的篮子阻塞所有关卡。
function validDraft(d:SavePoint|null,index:number){
  if(!d||d.round?.index!==index||!Number.isSafeInteger(d.errors)||d.errors<0)return false
  const {ids,seen}=d.round
  return Array.isArray(ids)&&Array.isArray(seen)&&Array.isArray(d.placed)
    &&ids.length===levels[index].counts.reduce((a,b)=>a+b,0)&&new Set(ids).size===ids.length
    &&[...ids,...seen].every(id=>Number.isInteger(id)&&!!groceries[id])
    &&d.placed.length<ids.length&&new Set(d.placed.map(p=>p.id)).size===d.placed.length
    &&d.placed.every(p=>ids.includes(p.id)&&judge(p.id,p.z).ok)
}

export function decode(raw:string|null){
  const result=emptyProgress()
  if(!raw)return result
  const data=JSON.parse(raw)
  for(let i=0;i<levels.length;i++){
    if(i>0&&!result.best[i-1])break
    const n=data?.best?.[i]
    if(Number.isInteger(n)&&n>=1&&n<=3)result.best[i]=n
    const d=data?.drafts?.[i]
    if(validDraft(d,i))result.drafts[i]=d
  }
  if(Number.isInteger(data?.spotBest)&&data.spotBest>=1&&data.spotBest<=3)result.spotBest=data.spotBest
  if(validPuzzle(data?.spot))result.spot=data.spot
  return result
}
export function readProgress(){
  try{return decode(localStorage.getItem(profileKey(storageKey)))}
  catch(e){console.warn('[进度] 无法读取存档',e);return emptyProgress()}
}
export function saveProgress(data:Progress){
  try{
    localStorage.setItem(profileKey(storageKey),JSON.stringify(data))
    console.info('[进度] 已保存各关最高星级',data.best)
    return true
  }catch(e){console.warn('[进度] 浏览器禁止存储，仅保留当前会话',e);return false}
}
// 完成本关后清除该关的中途存档。重玩只提升历史成绩。
export function record(progress:Progress,draft:SavePoint):Progress{
  const next={...progress,best:progress.best.slice(),drafts:progress.drafts.slice()}
  const i=draft.round.index
  if(draft.placed.length===draft.round.ids.length){
    next.best[i]=Math.max(next.best[i],rate(draft.errors))
    next.drafts[i]=null
  }else next.drafts[i]=draft
  return next
}
