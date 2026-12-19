import {profileKey} from './localProfiles.ts'
import {foods} from './foods.ts'

// 使用图鉴的固定编号，避免翻译名称或切换筛选后收藏指向其他食材。
export const libraryKey='fridge-lab:catalog:v1'
export const historyLimit=24
export type Library={favorites:number[],recent:number[]}
export function decodeLibrary(raw:string|null):Library{
 const data=raw?JSON.parse(raw):null
 const clean=(ids:unknown):number[]=>Array.isArray(ids)
   ?[...new Set<number>(ids.filter(id=>Number.isInteger(id)&&id>=0&&id<foods.length))]:[]
 return {favorites:clean(data?.favorites),recent:clean(data?.recent).slice(0,historyLimit)}
}
export function updateLibrary(current:Library,action:'visit'|'favorite',id:number):Library{
 if(!Number.isInteger(id)||!foods[id])return current
 const {favorites,recent}=current
 if(action==='visit'){
   if(recent[0]===id)return current
   return {favorites,recent:[id,...recent.filter(n=>n!==id)].slice(0,historyLimit)}
 }
 return {recent,favorites:favorites.includes(id)?favorites.filter(n=>n!==id):[id,...favorites]}
}

// 图鉴与详情订阅同一份状态。禁用本地存储时，仍可在当前页面使用。
let value=decodeLibrary(null)
let loaded=false
const listeners=new Set<()=>void>()
function restore(){
 value=decodeLibrary(null)
 try{value=decodeLibrary(localStorage.getItem(profileKey(libraryKey)))}
 catch(error){console.warn('[图鉴] 无法读取本地记录',error)}
 loaded=true
}
export function librarySnapshot(){
 if(!loaded){
   restore()
   // 图鉴关闭后仍需接收同源标签页的收藏变更，防止重新打开时覆盖新记录。
   if(typeof window!=='undefined')window.addEventListener('storage',sync)
 }
 return value
}
function sync(e:StorageEvent){
 if(e.key!==profileKey(libraryKey)&&e.key!==null)return
 reloadLibrary()
}
export function reloadLibrary(){
 if(!loaded){librarySnapshot();return}
 restore()
 listeners.forEach(fn=>fn())
}
export function subscribeLibrary(fn:()=>void){
 listeners.add(fn)
 return ()=>{listeners.delete(fn)}
}
export function saveFood(action:'visit'|'favorite',id:number){
 const next=updateLibrary(librarySnapshot(),action,id)
 if(next===value)return
 value=next
 try{
   localStorage.setItem(profileKey(libraryKey),JSON.stringify(value))
   console.debug('[图鉴] 更新本地记录',action,id)
 }catch(error){console.warn('[图鉴] 本地保存失败，仅在当前页面保留',error)}
 listeners.forEach(fn=>fn())
}
