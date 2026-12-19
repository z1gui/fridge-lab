import {foods} from './foods.ts'
import {extra} from './catalog.ts'

// 按家庭备餐习惯归类。食材种类与冷藏、冷冻、室温两个筛选维度独立。
export const categories=['全部食材','蔬菜菌菇','水果','肉禽','水产海鲜','奶蛋豆品','主食熟食','调味佐料','粮油干货','饮品甜点'] as const
export type Category=typeof categories[number]
export const zones=['全部','冷藏','冷冻','室温'] as const
export type Zone=typeof zones[number]

function classify(id:number,name:string):Category{
 const shape=extra(id)?.shape
 // 先匹配加工品，避免把苹果汁、果酱归入水果。
 if(/果酱|酱|蚝油|泡菜|腌黄瓜|豆豉|冰糖|食盐|蜂蜜|八角|桂皮|香叶|黑胡椒|花椒|干辣椒|孜然/.test(name))return '调味佐料'
 if(/汁$|气泡水|冰棒|冰淇淋|巧克力|咖啡豆|茶叶|可可粉|酸乳饮品/.test(name))return '饮品甜点'
 if(/奶|鸡蛋|酸奶|豆浆|豆腐|豆皮|豆干|黄油|芝士/.test(name))return '奶蛋豆品'
 if(/鱼|虾|蟹肉|贝肉|贝柱|三文鱼/.test(name))return '水产海鲜'
 if(/排骨|鸡翅|鸡腿|鸡块|牛排|肉馅|猪肉|牛肉|羊肉|生鸡肉|生鸭肉/.test(name))return '肉禽'
 if(/番茄|南瓜|西兰花|豌豆|冷冻玉米|毛豆|杂菜/.test(name)||['leaf','mushroom','root','bulb','long','pepper'].includes(shape??''))return '蔬菜菌菇'
 if(/切开西瓜|切开哈密瓜|水果拼盘|冻草莓|冻蓝莓|冻芒果/.test(name)||['fruit','berries','banana'].includes(shape??''))return '水果'
 if(shape==='bag'&&extra(id)?.group===4)return '粮油干货'
 return '主食熟食'
}

export const entries=foods.map(([name,loc],id)=>({
 id,name,loc,category:classify(id,name),zone:loc.slice(0,2) as Exclude<Zone,'全部'>
}))

export function filterCatalog(category:Category,zone:Zone,query:string,ids?:number[]){
 const term=query.trim()
 const source=ids?ids.map(id=>entries[id]):entries
 const available=source.filter(e=>(zone==='全部'||e.zone===zone)&&e.name.includes(term))
 const counts=new Map<Category,number>([['全部食材',available.length]])
 for(const item of available)counts.set(item.category,(counts.get(item.category)??0)+1)
 const list=category==='全部食材'?available:available.filter(e=>e.category===category)
 return {list,counts}
}
