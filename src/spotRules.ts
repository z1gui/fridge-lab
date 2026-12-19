import {draw,groceries,judge,zones} from './challengeRules.ts'
import type {Slot} from './progress.ts'

export const mistakes=3
export type Puzzle={initial:Slot[],items:Slot[],errors:number}
export const misplaced=(p:Slot)=>!judge(p.id,p.z).ok
export const remaining=(items:Slot[])=>items.filter(misplaced).length

// 先让每类食材各就各位，再随机轮换三件的位置。只保留三件都错的轮换，避免靠空架猜答案。
export function newPuzzle(previous?:Slot[]):Puzzle{
  const prior=previous?{index:3,ids:previous.map(p=>p.id),seen:[]}:undefined
  const {ids}=draw(3,prior)
  const positions=[[0,1],[2],[3],[4,5],[6,6]]
  const correct=ids.map(id=>({id,z:positions[groceries[id].group].pop()!}))
  const cycles:number[][]=[]
  for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++)for(let c=a+1;c<ids.length;c++){
    if(b===c)continue
    const order=[a,b,c]
    if(order.some(idx=>correct[idx].z===6)&&order.every((idx,j)=>!judge(ids[idx],correct[order[(j+1)%3]].z).ok))cycles.push(order)
  }
  if(!cycles.length)throw Error('找茬题库缺少可用的错位组合')
  const order=cycles[Math.floor(Math.random()*cycles.length)]
  const initial=correct.map((p,i)=>{
    const j=order.indexOf(i)
    return j<0?p:{id:p.id,z:correct[order[(j+1)%3]].z}
  })
  return {initial,items:initial,errors:0}
}

export function repair(p:Puzzle,id:number,z:number){
  const from=p.items.find(slot=>slot.id===id)
  if(!from||!zones[z])throw Error('无效的找茬落点')
  const target=judge(id,z)
  if(!misplaced(from)){
    return {ok:false,reason:'原来的'+zones[from.z].name+'就合适，不用移动。'+groceries[id].why,
      next:{...p,errors:p.errors+1}}
  }
  if(!target.ok)return {ok:false,reason:target.reason,next:{...p,errors:p.errors+1}}
  // 纠正后移到队尾，沿用原场景的落位弹跳动画。
  const items=[...p.items.filter(slot=>slot.id!==id),{id,z}]
  // 先解释原位置的问题，再说明此次选择为什么合适。
  const issue=judge(id,from.z).reason.split('。')[0]
  const reason=zones[from.z].name+' → '+zones[z].name+'。'+issue+'。'+target.reason.split('。')[0]+'。'
  return {ok:true,reason,next:{...p,items}}
}

export function validPuzzle(p:Puzzle){
  const valid=(slots:Slot[])=>Array.isArray(slots)&&slots.length===8&&slots.every(v=>v&&Number.isInteger(v.id)&&
    groceries[v.id]&&Number.isInteger(v.z)&&zones[v.z])&&new Set(slots.map(v=>v.id)).size===8
  return !!p&&Number.isSafeInteger(p.errors)&&p.errors>=0&&valid(p.initial)&&valid(p.items)&&
    remaining(p.initial)===mistakes&&remaining(p.items)>0&&p.initial.every(a=>p.items.some(b=>a.id===b.id&&
    (a.z===b.z||(misplaced(a)&&!misplaced(b)))))
}
