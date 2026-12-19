import {extra,isRoom} from './catalog.ts'
import {finishFor,profiles} from './agingProfiles.ts'
import {foods} from './foods.ts'

// 仅将时间映射到动画进度。系数用于拉开画面差异，不能换算成保质期或微生物数量。
export type Place='shelf'|'door'|'drawer'|'basket'|'sun'
export function experiment(id:number){
 const frozen=foods[id][1].startsWith('冷冻')
 const room=isRoom(id)
 const greens=id===3||id===2||extra(id)?.shape==='leaf'
 const hidden=finishFor(id)==='sealed'
 return {room,frozen,greens,hidden,days:frozen?90:14,min:room?15:frozen?-24:0,max:room?35:frozen?-10:10}
}

export function observe(id:number,day:number,temp:number,place:Place){
 const {room,frozen,hidden,days,greens}=experiment(id)
 const door=place==='door',drawer=greens&&place==='drawer'
 const warm=temp>(frozen?-18:4)
 const speed=room?Math.pow(2,(temp-22)/8):frozen?Math.pow(2,(temp+18)/6):Math.pow(2,(temp-4)/4)
 const rate=room?(place==='sun'?1.7:1):door?1.5:drawer?.66:1
 const finish=finishFor(id)
 const profile=profiles[finish]
 // 默认条件下让易失水果蔬也能看完主要变化，仍只用于动画。
 const strength=id===15?0:room?(hidden?.2:.64):frozen?.55:greens?.97:finish==='berry'?1.18:finish==='mushroom'?1.05:finish==='meat'||finish==='fish'?1.65:finish==='sauce'?.38:.94
 const age=Math.min(1,Math.max(0,day/days*speed*rate*strength))
 const level=age<.18?0:age<.5?1:age<.8?2:3
 const labels=profile.labels
 const position=room?(place==='sun'?'这里模拟日晒额外加热，品质变化会加快。':'菜筐放在阴凉通风处，远离灶台和阳光。'):door?'这里模拟频繁开门，温度波动较大。换到箱内对比变化。':
   drawer?'模拟保湿抽屉，减少水分散失。避免积水。':
   '这里模拟温度较稳定的箱内搁板。'
 const advice=id===15?'密封气泡水在本实验中只改变冷凉程度。不要冷冻，结冰膨胀可能撑破罐体。':
   hidden?profile.note+foods[id][2]:
   room?profile.note+foods[id][2]:
   extra(id)?.group===1?profile.note+foods[id][3]:
   frozen?(id===8||id===16?'温度波动可能使冰晶变粗，口感变得粗糙。':'表面发白可能是冻烧，密封包装能减少水分流失。冻烧主要影响口感。'):
   id===3?(level>=2?'花球衰老会发黄，失水让花梗变软下垂。低温保湿可以减慢变化。':'花球采收后仍在呼吸。温度升高，失水和发黄会加快。'):
   id===2?(level===3?'发现霉斑或腐烂应丢弃整颗番茄，不要切掉坏处继续吃。':'成熟番茄会慢慢变软，低温能延缓软化，也可能影响风味。'):
   id===4||id===7?'颜色会受氧气等因素影响。生肉和生鱼要密封放下层，防止汁液污染其他食物。':
   profile.note+foods[id][2]
 const warning=room?(temp>=30?'室温偏高，移到更阴凉的位置，并留意包装说明。':''):id===15?'':warm?(frozen?'冷冻偏暖，建议保持在 −18°C 或以下。':'冷藏偏暖，建议保持在 4°C 或以下。'):''
 return {age,level,speed:speed*rate,rate,label:id===15?'密封罐装':hidden?'外观不变':labels[level],position,advice,warning}
}

export type Conditions={temp:number,place:Place}

// 默认对照组与当前设置拉开温差，用户可随时把两边调成相同条件。
export function alternate(id:number,left:Conditions):Conditions{
 if(isRoom(id))return left.temp<=24?{temp:31,place:'sun'}:{temp:19,place:'basket'}
 const {frozen}=experiment(id)
 const warmer=left.temp<=(frozen?-18:4)
 return {temp:frozen?(warmer?-12:-20):(warmer?8:2),place:warmer&&left.place!=='door'?'door':'shelf'}
}

// 比较和渲染使用同一条曲线。分别说明温度和位置，避免两者抵消时给出错误归因。
export function compareStorage(id:number,day:number,a:Conditions,b:Conditions){
 const left=observe(id,day,a.temp,a.place),right=observe(id,day,b.temp,b.place)
 const {hidden,frozen,room}=experiment(id)
 const sameTemp=a.temp===b.temp,samePlace=a.place===b.place
 const faster=left.speed>right.speed?'左侧':'右侧'
 const warmSide=a.temp>b.temp?'左侧':'右侧'
 const door=a.place==='door'?'左侧':'右侧'
 const drawer=a.place==='drawer'?'左侧':'右侧'
 const causes:string[]=[]
 if(!sameTemp)causes.push(warmSide+'高 '+Math.abs(a.temp-b.temp)+'°C，'+(frozen?'模拟中冰晶更容易变粗。':id===3?'花球更容易发黄。':id===2?'番茄更快变软。':'模拟中的品质变化会加快。'))
 if(!samePlace){
   if(room)causes.push((a.place==='sun'?'左侧':'右侧')+'菜筐受到日晒，额外受热会加速品质变化。')
   if(a.place==='door'||b.place==='door')causes.push(door+'门架模拟频繁开门，温度波动更大。')
   if(a.place==='drawer'||b.place==='drawer')causes.push(drawer+'抽屉保湿，能减缓失水。')
 }
 const offset=!samePlace&&!sameTemp&&((a.temp>b.temp)!==(left.rate>right.rate))
 const equal=Math.abs(left.speed-right.speed)<1e-8
 const title=id===15?'两罐外观保持不变':sameTemp&&samePlace?'两组条件相同':
   day===0?'起点相同，试试播放时间轴':equal?'两种影响相互抵消':
   left.age===1&&right.age===1?'两组都已到演示终点':
   hidden?faster+'的模拟变化更快':faster+'变化更明显'
 const explanation=id===15?'本实验只模拟密封气泡水的冷凉程度，不用罐体外观推断品质。':
   (causes.join('')||'两边使用同一条变化曲线。只调整一边的温度或位置，就能单独观察它的影响。')+
   (offset&&!equal?'两种影响方向相反，综合后'+faster+'变化更快。':'')+
   (left.age===1&&right.age===1&&!equal?'往回拖动时间轴，可以看到先后差异。':'')+
   (room?foods[id][3]:'')+
   (hidden?'包装或外壳不随模拟进度变色。':'')
 return {left,right,title,explanation}
}
