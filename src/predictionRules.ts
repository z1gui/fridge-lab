import {foods} from './foods.ts'
import {experiment,observe,type Conditions,type Place} from './timeRules.ts'

export type Side='A'|'B'
export type Prediction={id:number,A:Conditions,B:Conditions,days:number,winner:Side}
const visible=foods.map((_,i)=>i).filter(i=>!experiment(i).hidden)
const pick=<T,>(list:T[])=>list[Math.floor(Math.random()*list.length)]

// 从可见的模型中轮换食材。只选变化方向一致的条件，避免靠猜模拟系数作答。
export function drawPrediction(previous?:number,zone?:number):Prediction{
 // 三类温区等概率抽取，室温题不会被数量更多的冷藏食材淹没。
 const category=zone??Math.floor(Math.random()*3)
 const id=pick(visible.filter(i=>i!==previous&&(experiment(i).room?2:experiment(i).frozen?1:0)===category))
 const {room,frozen,greens,days}=experiment(id)
 const places:Place[]=room?['basket','sun']:greens?['drawer','shelf','door']:['shelf','door']
 const temps=room?[16,19,22,25,28,32]:frozen?[-22,-20,-18,-15,-12,-10]:[1,2,3,4,6,8,10]
 const cases:Prediction[]=[]
 for(const low of temps)for(const high of temps){
   if(low>high)continue
   for(const [i,place] of places.entries())for(const other of places.slice(i)){
     if(low===high&&place===other)continue
     // 以较快一组的演示进度确定停止日，确保结尾不同时饱和。
     const pace=observe(id,1,high,other).age
     const end=Math.min(days,Math.ceil(.84/pace))
     const slow=observe(id,end,low,place),fast=observe(id,end,high,other)
     if(fast.age-slow.age<.3||fast.level===slow.level)continue
     cases.push({id,A:{temp:low,place},B:{temp:high,place:other},days:end,winner:'A'})
   }
 }
 if(!cases.length)throw Error('[预测挑战] 缺少可区分的对照条件 '+foods[id][0])
 // 部分题只变一个因素，让用户分别观察温度和位置。
 const single=cases.filter(q=>q.A.temp===q.B.temp||q.A.place===q.B.place)
 const q=pick(single.length&&Math.random()<.5?single:cases)
 return Math.random()<.5?q:{...q,A:q.B,B:q.A,winner:'B'}
}
