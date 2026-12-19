// 每个标签页锁定自己的用户，切换不会把其他标签页正在进行的挑战写入新用户。
const activeKey='fridge-lab:active-profile:v1',prefix='fridge-lab:profile:v1:'
export const defaultProfile='默认用户'
let current=defaultProfile
export function profiles(){
 const names=[defaultProfile]
 try{
   for(let i=0;i<localStorage.length;i++){
     const key=localStorage.key(i)
     if(key?.startsWith(prefix))names.push(key.slice(prefix.length))
   }
 }catch(error){console.warn('[本地用户] 无法列出用户',error)}
 return names
}
if(typeof window!=='undefined'){
 try{
   const last=localStorage.getItem(activeKey)
   if(last&&profiles().includes(last))current=last
 }catch(error){console.warn('[本地用户] 使用默认用户',error)}
}
export const activeProfile=()=>current
// 默认用户沿用旧键，升级不迁移、不复制旧成绩。
export const profileKey=(key:string)=>current===defaultProfile?key:key+':'+current
export function selectProfile(name:string){
 const next=name.trim()
 if(!next||next.length>12)return false
 try{
   if(next!==defaultProfile&&!localStorage.getItem(prefix+next))localStorage.setItem(prefix+next,'1')
   localStorage.setItem(activeKey,next)
   current=next
   listeners.forEach(fn=>fn())
   console.info('[本地用户] 已切换本机存档')
   return true
 }catch(error){console.warn('[本地用户] 切换失败',error);return false}
}

// 切换时同步刷新首页和声音，不监听其他标签页的当前身份。
const listeners=new Set<()=>void>()
export function onProfileChange(fn:()=>void){
 listeners.add(fn)
 return ()=>{listeners.delete(fn)}
}

// 社区只使用随机编号区分同一浏览器的发布者，用户昵称和存档不会随请求发送。
// 默认用户省略编号，保留旧 Cookie 对历史分享的管理权。
export function authorHeaders():Record<string,string>{
 if(current===defaultProfile)return {}
 const key=prefix+current
 let id=localStorage.getItem(key)
 if(!id||!/^[0-9a-f]{32}$/.test(id)){
   id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
   localStorage.setItem(key,id)
   console.debug('[保鲜技巧] 已生成本地用户的匿名分享编号')
 }
 return {'X-Fridge-Profile':id}
}
