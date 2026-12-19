import {extra} from './catalog.ts'
import {foods} from './foods.ts'

// 这是观察用的美术分组。进度由 timeRules 统一计算，纹理和文案不单独推算保质期。
export const profiles={
 sealed:{labels:['外观不变','外观不变','外观不变','外观不变'],note:'包装或外壳遮住了内部变化。'},
 frost:{labels:['初始状态','表面失水','冰晶增多','明显结霜'],note:'留意边缘的白霜和逐渐变粗的冰晶。'},
 leaf:{labels:['青翠舒展','叶尖下垂','叶片泛黄','枯黄萎蔫'],note:'叶片失水后难以保持挺立，边缘会卷曲下垂。'},
 broccoli:{labels:['青翠饱满','开始失水','花球发黄','枯黄萎蔫'],note:'观察花球的颜色和菜梗的支撑高度。'},
 berry:{labels:['鲜亮饱满','开始失水','果皮皱缩','局部霉斑'],note:'果粒逐渐干瘪，后期可见带浅色边缘的霉斑。'},
 fruit:{labels:['果皮饱满','逐渐变软','表皮起皱','褐斑扩散'],note:'果肉失水时体积缩小，转动果实可以看到局部褐斑。'},
 root:{labels:['表面饱满','光泽减弱','表皮干皱','干瘪褐变'],note:'表皮随失水收紧，凹陷处的暗斑逐渐加深。'},
 mushroom:{labels:['菌盖饱满','失去光泽','菌盖皱缩','暗斑增多'],note:'看看菌盖如何收缩，菌柄如何变短。'},
 meat:{labels:['初始色泽','色泽变淡','局部褐变','灰褐暗沉'],note:'肉色逐渐转为灰褐色，脂肪与瘦肉的色差减弱。'},
 fish:{labels:['表面鲜亮','光泽减弱','色泽灰暗','表面暗沉'],note:'观察表面反光和颜色的变化。'},
 meal:{labels:['初始状态','边缘变干','局部变色','出现霉斑'],note:'表面逐渐失去水分，后期用不规则斑块示意霉变。'},
 sauce:{labels:['初始色泽','色泽变深','颜色不均','明显暗沉'],note:'留意瓶内的颜色，标签和瓶盖保持原样。'},
 chocolate:{labels:['光滑有光泽','光泽减弱','白霜渐显','表面泛白'],note:'这里演示巧克力表面泛白，与果实上的霉斑效果不同。'}
}
export type Finish=keyof typeof profiles
export function finishFor(id:number):Finish{
 const e=extra(id),name=foods[id][0]
 if(e?.hidden??[0,1,6,8,9,15].includes(id))return 'sealed'
 if(foods[id][1].startsWith('冷冻'))return 'frost'
 if(id===3)return 'broccoli'
 if(id===2||name==='未熟番茄')return 'berry'
 if(id===7||/鱼|虾|贝肉|蟹肉/.test(name))return 'fish'
 if(id===4||e?.group===1)return 'meat'
 if(!e||e.shape==='jar'||e.shape==='bottle')return 'sauce'
 switch(e.shape){
   case 'leaf':return 'leaf'
   case 'mushroom':return 'mushroom'
   case 'berries':return 'berry'
   case 'bulb':case 'root':return 'root'
   case 'bar':return 'chocolate'
   case 'tray':return 'meal'
   default:return 'fruit'
 }
}
