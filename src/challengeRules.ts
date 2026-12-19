// 区域矩形采用正视相机下的百分比坐标；门架与内胆共享温区，但分开判断。
export const zones = [
  {name:'冷藏上层', x:3, y:6, w:43, h:20},
  {name:'冷藏中层', x:3, y:26, w:43, h:19},
  {name:'冷藏下层', x:3, y:45, w:43, h:19},
  {name:'冷藏门架', x:50, y:6, w:45, h:58},
  {name:'冷冻室', x:3, y:66, w:44, h:28},
  {name:'冷冻门架', x:50, y:66, w:45, h:28},
  {name:'室温菜筐',x:0,y:0,w:0,h:0},
]
import {extras} from './catalog.ts'
import {foods} from './foods.ts'

// 编号与图鉴、模型一致。冷藏下层专供密封的生肉和水产。
const pools=[
  [0,1,2,3,6], [4,7], [11,12,13,14,15], [5,8,9,10,16], []
]
extras.forEach((e,i)=>pools[e.group].push(i+17))
const rules=[
  {allowed:[0,1],why:'冷藏搁板温度较稳定，和下层的生肉分开存放。'},
  {allowed:[2],why:'密封放在冷藏最下层，能防止汁液滴落污染其他食物。'},
  {allowed:[0,1,3],why:'盖紧后可放在冷藏门架，也可放上层或中层。'},
  {allowed:[4,5],why:'需要保持冷冻。若经常开门，优先放冷冻室内部。'},
  {allowed:[6],why:'放在室温菜筐。'}
]
const conditions:Record<number,string>={
  2:'番茄已熟透，想短期冷藏。',3:'今天吃，想保持鲜脆。',4:'明天做，今天要冷藏。',7:'准备今天做熟，暂时冷藏。',
  11:'已开封，标签要求冷藏。',12:'开盖后按标签冷藏。',13:'未开封的常温橙汁，想喝凉的。',14:'已开封，标签要求冷藏。',15:'密封罐装，想喝凉的。'
}
export const groceries=foods.map(([name,,method],id)=>{
  const group=pools.findIndex(pool=>pool.includes(id))
  if(group<0)throw Error('食材未分组：'+name)
  const {allowed,why}=rules[group]
  return {id,name,allowed,group,hint:conditions[id]??(id>=190?'未切开，练习阴凉处短放。':group===1?'准备近期做熟。':group===3?'按冷冻包装或长期保存要求。':group===2?'已开封，标签要求冷藏。':''),why:why+' '+(group===4?foods[id][3]:method)}
})
export const levels=[
  {title:'认识三个温区',counts:[2,0,0,1,1],tip:'先选食材，再拖到亮起的区域。也可以点选位置。'},
  {title:'生熟分开',counts:[1,1,1,1,1],tip:'生肉和生鱼这次要冷藏。想想怎样避免汁液滴到其他食物上。'},
  {title:'门架怎么用',counts:[1,1,2,1,1],tip:'门架温度容易波动。看看包装状态，再决定哪些食材适合放这里。'},
  {title:'冰箱收纳达人',counts:[2,1,1,2,2],tip:'独立完成这一篮，留意每件食材的储存要求。'}
]
export type Round={index:number,ids:number[],seen:number[]}
function shuffle(ids:number[]){
  const result=[...ids]
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[result[i],result[j]]=[result[j],result[i]]
  }
  return result
}
// 优先抽取本轮未出现的食材，再从剩余池补齐。换题时至少替换一种食材。
export function draw(index:number,previous?:Round):Round{
  const seen=index===0?[]:previous?.seen??[]
  const same=previous?.index===index
  const picks=levels[index].counts.flatMap((n,g)=>{
    const pool=shuffle(pools[g])
    const score=(i:number)=>Number(seen.includes(i))+Number(!!same&&previous!.ids.includes(i))*2
    return pool.sort((a,b)=>score(a)-score(b)).slice(0,n)
  })
  return {index,ids:shuffle(picks),seen:[...new Set([...seen,...picks])]}
}
export function judge(id:number,z:number){
  const item=groceries[id]
  const ok=item.allowed.includes(z)
  if(ok)return {ok,reason:item.why}
  let reason=''
  if(item.group===4)reason=item.name+'适合室温菜筐。'+foods[id][2]
  else if(z===6)reason='菜筐不能保持低温。'+(item.group===3?'这份食材需要冷冻保存。':item.why)
  else if(item.group===3)reason='冷藏不能保持冻结，'+item.name+'会逐渐解冻。请放进下面的冷冻区。'
  else if(item.group===1)reason=z>=4?'长期保存可以冷冻，但这次要短期冷藏。请把密封盒放在冷藏下层。':'生肉和生鱼的汁液可能污染其他食材。密封后放在冷藏下层，避开门架。'
  else if(z===2)reason='本关下层留给生肉和生鱼。为了避免交叉污染，试试上面的冷藏搁板。'
  else if(z===3)reason='开关门时温度波动较大。'+item.name+'更适合放在冷藏室内部的上层或中层。'
  else if(id===15||id===13)reason='密封饮品冻结后体积会膨胀，可能撑破容器。想喝凉的，放在冷藏区就好。'
  else if(id===1)reason='带壳鸡蛋冻结后蛋壳可能破裂。保留蛋盒，放在冷藏搁板上。'
  else reason=(item.hint||'这次要按包装要求冷藏。')+'冷冻会改变口感，试试冷藏上层或中层。'
  return {ok,reason}
}

// 首页复用原有 17 个位置。抽样按储存类型分池，尽量避开上一轮。
export const cycleMs=5*60*1000
export type Stock={slots:number[],room:number[]}
export function restock(previous?:Stock):Stock{
 const used=new Set([...(previous?.slots??[]),...(previous?.room??[])])
 const queues=pools.map(pool=>shuffle(pool).sort((a,b)=>Number(used.has(b))-Number(used.has(a))))
 // 同层优先展示不同外形，以免连续出现多个近似餐盒。
 const shapes=new Set<string>()
 const slots=groceries.slice(0,17).map(g=>{
   const queue=queues[g.group]
   const shape=(id:number)=>extras[id-17]?.shape??'original'+id
   let j=queue.length-1
   while(j>=0&&!used.has(queue[j])&&shapes.has(shape(queue[j])))j--
   if(j<0||used.has(queue[j]))j=queue.length-1
   const id=queue.splice(j,1)[0]
   shapes.add(shape(id))
   return id
 })
 const fresh=queues[4].filter(id=>!extras[id-17].hidden)
 const room=[fresh.pop()!,fresh.pop()!]
 room.push(queues[4].filter(id=>!room.includes(id)).pop()!)
 console.info('[首页] 更新冰箱与菜筐',slots.length,room.length)
 return {slots,room}
}
