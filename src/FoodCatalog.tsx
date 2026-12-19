import {ProfilePicker} from './ProfilePicker'
import {memo,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react'
import {Apple,Beef,BookOpen,Carrot,CookingPot,CupSoda,Fish,LayoutGrid,Milk,Refrigerator,Heart,History,Search,Snowflake,Sun,Wheat,X,Amphora} from 'lucide-react'
import {librarySnapshot,saveFood,subscribeLibrary} from './catalogLibrary'
import {categories,entries,filterCatalog,zones,type Category,type Zone} from './catalogFilters'
import './catalog.css'

const icons={全部食材:LayoutGrid,蔬菜菌菇:Carrot,水果:Apple,肉禽:Beef,水产海鲜:Fish,奶蛋豆品:Milk,主食熟食:CookingPot,调味佐料:Amphora,粮油干货:Wheat,饮品甜点:CupSoda}
const climate={冷藏:Refrigerator,冷冻:Snowflake,室温:Sun}
type Open=(id:number,card:HTMLButtonElement)=>void
type Props={room:boolean,open:Open,close:()=>void}
type Shelf='all'|'favorites'|'recent'

// 图集只解码一次。每张卡在挂载时复制自己的像素，滚动过程不读取 WebGL、
// 不重新裁切大图。沿用 CSS 中的资源地址，让单文件离线版也走同一条路径。
let atlas:Promise<HTMLImageElement>|undefined
function loadAtlas(node:HTMLElement){
 if(!atlas){
   const image=new Image()
   const url=getComputedStyle(node).backgroundImage
   image.src=url.slice(4,-1).replace(/^["']|["']$/g,'')
   atlas=image.decode().then(()=>{
     console.info('[图鉴] 缩略图解码完成',image.width,image.height)
     return image
   }).catch(error=>{
     atlas=undefined
     console.warn('[图鉴] 独立缩略图不可用，保留静态图集',error)
     throw error
   })
 }
 return atlas
}
const Thumbnail=memo(function Thumbnail({id}:{id:number}){
 const ref=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   const canvas=ref.current!
   let mounted=true
   loadAtlas(canvas).then(image=>{
     if(!mounted)return
     const ctx=canvas.getContext('2d',{willReadFrequently:true})
     if(!ctx)return
     const w=image.naturalWidth/10,h=image.naturalHeight/20
     ctx.drawImage(image,id%10*w,Math.floor(id/10)*h,w,h,0,0,canvas.width,canvas.height)
     canvas.style.backgroundImage='none'
   },()=>{})
   return ()=>{mounted=false}
 },[id])
 return <canvas ref={ref} className="foodSprite" width="132" height="132"
   style={{backgroundPosition:(id%10)*100/9+'% '+Math.floor(id/10)*100/19+'%'}}/>
})

const FoodCard=memo(function FoodCard({item,favorite,open}:{item:typeof entries[number],favorite:boolean,open:Open}){
 const {id,name,loc,zone}=item
 const Icon=climate[zone]
 const location=zone==='室温'?'室温菜筐':loc
 return <div className="catalogTile">
   <button type="button" className="list foodCard" data-id={id} data-zone-name={zone}
     onClick={e=>open(id,e.currentTarget)} aria-label={name+'，'+location+'，立体查看'}>
     {name}
     <span className="foodArt" aria-hidden="true"><Thumbnail id={id}/></span>
     <small><Icon size={13}/>{location}</small>
   </button>
   <button type="button" className="cardFavorite" aria-label={(favorite?'取消收藏':'收藏')+name} aria-pressed={favorite}
     onClick={()=>saveFood('favorite',id)}><Heart size={17}/></button>
 </div>
})

export function Catalog({room,open,close}:Props){
 const modal=useRef<HTMLDialogElement>(null)
 const [zone,setZone]=useState<Zone>(room?'室温':'全部')
 const [category,setCategory]=useState<Category>('全部食材')
 const [query,search]=useState('')
 const [shelf,setShelf]=useState<Shelf>('all')
 const library=useSyncExternalStore(subscribeLibrary,librarySnapshot)
 const ids=shelf==='all'?undefined:library[shelf]
 const {list,counts}=useMemo(()=>filterCatalog(category,zone,query,ids),[category,zone,query,ids])
 const grid=useRef<HTMLDivElement>(null)
 // 收藏状态变化保留滚动位置，主动改变查询才回到第一行。
 useLayoutEffect(()=>{grid.current!.scrollTop=0},[category,zone,query,shelf])
 const empty=ids?.length===0
 useLayoutEffect(()=>{
   const dialog=modal.current!
   dialog.showModal()
   console.info('[图鉴] 打开',room?'室温菜筐':'全部食材',entries.length)
   return ()=>dialog.close()
 },[room])
 function reset(){
   setCategory('全部食材');setZone('全部');search('')
   modal.current!.querySelector('.catalogKinds')!.scrollLeft=0
 }
 function switchShelf(next:Shelf){
   reset();setShelf(next)
   console.debug('[图鉴] 切换列表',next)
 }
 const title=category!=='全部食材'||shelf==='all'?category:shelf==='favorites'?'我的收藏':'最近浏览'
 return <dialog ref={modal} className="catalog" aria-label="食材图鉴" onCancel={e=>{e.preventDefault();close()}}
   onClick={e=>{if(e.target===modal.current)close()}}>
   <div className="catalogBody">
     <div className="catalogHeading">
       <h2><span><BookOpen size={24}/></span>食材图鉴</h2>
       <ProfilePicker changed={()=>{reset();grid.current!.scrollTop=0}}/>
       <div className="catalogShelves" role="group" aria-label="我的图鉴">
         <button aria-pressed={shelf==='all'} onClick={()=>switchShelf('all')}><LayoutGrid size={16}/>全部</button>
         <button aria-pressed={shelf==='favorites'} onClick={()=>switchShelf('favorites')}><Heart size={16}/>我的收藏<span>{library.favorites.length}</span></button>
         <button aria-pressed={shelf==='recent'} onClick={()=>switchShelf('recent')}><History size={16}/>最近浏览<span>{library.recent.length}</span></button>
       </div>
       <button className="catalogClose" aria-label="关闭图鉴" onClick={close}><X size={21}/></button>
       <label className="findFood"><Search size={19}/><input aria-label="搜索食材" type="search" placeholder="搜索食材，例如南瓜" value={query} onChange={e=>search(e.target.value)}/></label>
     </div>
     <div className="catalogKinds" role="group" aria-label="食材种类">
       {categories.map(key=>{
         const Icon=icons[key]
         return <button key={key} aria-pressed={category===key} aria-label={key} onClick={e=>{
           setCategory(key)
           e.currentTarget.scrollIntoView({block:'nearest',inline:'nearest'})
           console.info('[图鉴] 种类',key)
         }}><Icon size={19}/>{key}<span>{counts.get(key)??0}</span></button>
       })}
     </div>
     <div className="catalogTools">
       <b aria-live="polite">{title}<small>{list.length} 种</small></b>
       <div className="foodTabs" role="group" aria-label="储存温区">
         {zones.map(t=><button key={t} aria-pressed={zone===t} onClick={()=>setZone(t)}>{t}</button>)}
       </div>
     </div>
     <div className="catalogItems" ref={grid}>
       {list.map(item=><FoodCard key={item.id} item={item} favorite={library.favorites.includes(item.id)} open={open}/>)}
       {empty?<div className="catalogEmpty">
         {shelf==='favorites'?<Heart size={38}/>:<History size={38}/>}
         <b>{shelf==='favorites'?'还没有收藏食材':'还没有浏览记录'}</b>
         <span>{shelf==='favorites'?'点击卡片右上角的爱心，收藏常用食材':'打开食材查看详情后，会自动记录在这里'}</span>
         <button onClick={()=>switchShelf('all')}>浏览全部食材</button>
       </div>:!list.length&&<div className="catalogEmpty"><Search size={35}/><b>没有匹配的食材</b><span>试试其他名称、种类或温区</span><button onClick={reset}>清除筛选</button></div>}
     </div>
   </div>
 </dialog>
}
