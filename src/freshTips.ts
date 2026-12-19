import policy from './tipLimits.json' with {type:'json'}
import {authorHeaders,profileKey} from './localProfiles.ts'
import {foods} from './foods.ts'

export type PersonalTip={author:string,text:string}
export type Tip=PersonalTip|{food:number,text:string}
export const tipsKey='fridge-lab:fresh-tips:v1'
export const {maxName,maxTip,perAuthor}=policy
export type Quota={remaining:number,full:boolean}
// 按 Unicode 码点计数，避免把一枚常用表情计为两个字。
export const countChars=(text:string)=>[...text].length

// 直接读取图鉴内容，保鲜建议和对应食材始终使用同一份数据。
const examples=foods.map(([, ,text],food)=>({food,text}))
export function drawTip(saved:PersonalTip[],previous='',random=Math.random):Tip{
 const own=saved.filter(t=>t.text!==previous)
 const library=examples.filter(t=>t.text!==previous)
 // 先选来源，避免一两张手写便签被大量图鉴条目淹没。
 const pool=own.length&&random()<.33?own:library
 return pool[Math.floor(random()*pool.length)]
}

export function personalTip(author:string,text:string):PersonalTip|null{
 const name=author.trim(),content=text.trim()
 return name&&countChars(name)<=maxName&&content&&countChars(content)<=maxTip?{author:name,text:content}:null
}
export function decodeTips(raw:string|null):PersonalTip[]{
 const list=raw?JSON.parse(raw):[]
 if(!Array.isArray(list))return []
 return list.flatMap(t=>{
   if(typeof t?.author!=='string'||typeof t?.text!=='string')return []
   // 旧版私人便签允许 180 字，升级只限制新发布内容，原稿继续可读。
   const author=t.author.trim(),text=t.text.trim()
   return author&&countChars(author)<=maxName&&text&&countChars(text)<=180?[{author,text}]:[]
 })
}

// 本地存储不可用时，内置便签仍可打开，表单保留输入供重试。
export function readTips(){
 try{return decodeTips(localStorage.getItem(profileKey(tipsKey)))}
 catch(error){console.warn('[保鲜技巧] 读取本地便签失败',error);return []}
}
export function storeTips(tips:PersonalTip[]){
 try{
   localStorage.setItem(profileKey(tipsKey),JSON.stringify(tips))
   console.info('[保鲜技巧] 本地便签已更新',tips.length)
   return true
 }catch(error){console.warn('[保鲜技巧] 保存失败',error);return false}
}

// 公开记录只带当前访问者的权限状态，不向网页返回其他用户的身份信息。
export type SharedTip=PersonalTip&{id:string,likes:number,liked:boolean,mine:boolean}
export async function requestTips<T>(method='GET',path='',entry?:PersonalTip,quota?:(value:Quota)=>void):Promise<T>{
 const unavailable='暂时连不上共享服务，请稍后重试。'
 try{
   const response=await fetch('/api/tips'+path,{
     method,headers:{...authorHeaders(),'X-Fridge':'tips','Content-Type':'application/json'},
     body:entry?JSON.stringify({author:entry.author,text:entry.text}):undefined,
     signal:AbortSignal.timeout(8000)
   })
   if(!response.headers.get('content-type')?.includes('application/json'))throw Error(unavailable)
   const data=await response.json()
   const left=response.headers.get('X-Tips-Remaining')
   if(left!==null)quota?.({remaining:Number(left),full:response.headers.get('X-Tips-Full')==='1'})
   if(!response.ok)throw Error(data.error||unavailable)
   return data
 }catch(error){
   console.warn('[保鲜技巧] 共享请求失败',method,error)
   throw error instanceof Error&&error.name==='Error'?error:Error(unavailable)
 }
}
