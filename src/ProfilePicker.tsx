import {useRef,useState} from 'react'
import {UserRound,Check,X} from 'lucide-react'
import {activeProfile,profiles,selectProfile} from './localProfiles'
import {reloadLibrary} from './catalogLibrary'
import './profiles.css'

// 图鉴和选关共用一个入口。只有处于选关页时才能切换挑战存档。
export function ProfilePicker({changed}:{changed:()=>void}){
 const modal=useRef<HTMLDialogElement>(null)
 const [names,setNames]=useState<string[]>([])
 const [name,setName]=useState('')
 const [error,setError]=useState('')
 function choose(next:string){
   if(!selectProfile(next)){setError('切换失败，请允许浏览器使用本地存储。');return}
   modal.current?.close()
   reloadLibrary()
   changed()
 }
 return <>
   <button className="profilePick" aria-label={'切换本地用户，当前为'+activeProfile()} onClick={()=>{
     setNames(profiles());setName('');setError('');modal.current?.showModal()
   }}><UserRound size={16}/><span>{activeProfile()}</span></button>
   <dialog className="profileModal" ref={modal} aria-label="本地用户" onCancel={e=>e.stopPropagation()} onClick={e=>{
     e.stopPropagation()
     if(e.target===modal.current)modal.current.close()
   }}>
     <div>
       <button aria-label="关闭用户切换" onClick={()=>modal.current?.close()}><X size={20}/></button>
       <h3>本地用户</h3>
       <p>挑战进度、收藏、最近浏览、温度和声音设置按用户保存在此浏览器。共用设备的人可以切换查看。</p>
       {names.map(n=><button className="profileRow" key={n} aria-pressed={n===activeProfile()} onClick={()=>choose(n)}>
         <UserRound size={18}/>{n}{n===activeProfile()&&<Check size={18}/>}
       </button>)}
       <form onSubmit={e=>{
         e.preventDefault()
         if(names.includes(name.trim())){setError('名字已存在，请在上方直接选择。');return}
         choose(name)
       }}>
         <input aria-label="新用户昵称" placeholder="新用户昵称" maxLength={12} value={name} onChange={e=>{setName(e.target.value);setError('')}}/>
         <button disabled={!name.trim()}>新增并切换</button>
       </form>
       {error&&<p role="alert">{error}</p>}
     </div>
   </dialog>
 </>
}
