import {profileKey} from './localProfiles.ts'

// 首页三个温区是长期偏好，实验室的温度、日期和临时对照条件不写回首页。
export const temperaturesKey='fridge-lab:temperatures:v1'
export const zonesConfig=[
 {initial:3,min:-2,max:10},
 {initial:-18,min:-24,max:-10},
 {initial:22,min:15,max:35}
]
export function readTemperatures(){
 try{
   const values=JSON.parse(localStorage.getItem(profileKey(temperaturesKey))??'null')
   return zonesConfig.map(({initial,min,max},i)=>{
     const value=Array.isArray(values)?values[i]:null
     return Number.isInteger(value)&&value>=min&&value<=max?value:initial
   })
 }catch(error){
   console.warn('[温控] 读取失败，使用初始设定',error)
   return zonesConfig.map(z=>z.initial)
 }
}
export function saveTemperatures(values:number[]){
 try{localStorage.setItem(profileKey(temperaturesKey),JSON.stringify(values))}
 catch(error){console.warn('[温控] 保存失败，仅在当前页面生效',error)}
}
