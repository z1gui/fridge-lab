import {useEffect,useRef,useState} from 'react'
import {Clock3,Heart,PenLine,Trophy,ChevronLeft,ChevronRight} from 'lucide-react'
import {requestTips,type SharedTip} from './freshTips'
import {cue} from './sound'

type Ranking={items:SharedTip[],start:number,page:number,pages:number}
export function TipRanking({sync,write}:{sync:(item:SharedTip)=>void,write:()=>void}){
 const [sort,setSort]=useState<'hot'|'latest'>('hot')
 const [page,setPage]=useState(1)
 const [data,setData]=useState<Ranking>()
 const [error,setError]=useState('')
 const [saving,setSaving]=useState(false)
 const [revision,refresh]=useState(0)
 const list=useRef<HTMLDivElement>(null)
 const hot=sort==='hot'
 // 切换标签或页码后忽略旧响应。点赞后重查，确保跨页排名也能更新。
 useEffect(()=>{
   let active=true
   requestTips<Ranking>('GET','?sort='+sort+'&page='+page).then(result=>{
     if(!active)return
     if(!Array.isArray(result.items))throw Error('请更新共享服务后再查看排行榜。')
     setData(result)
     setPage(result.page)
   }).catch(err=>{if(active)setError(err.message)})
   return ()=>{active=false}
 },[sort,page,revision])
 function browse(next:typeof sort,n=1){
   setError('');setData(undefined);setSort(next);setPage(n);refresh(v=>v+1)
   list.current?.scrollTo(0,0)
   cue('pick')
 }
 async function like(item:SharedTip){
   setSaving(true);setError('')
   try{
     const updated=await requestTips<SharedTip>(item.liked?'DELETE':'PUT','/'+item.id+'/like')
     sync(updated)
     setData(d=>d&&{...d,items:d.items.map(t=>t.id===updated.id?updated:t)})
     refresh(v=>v+1);cue('pick')
   }catch(err){setError((err as Error).message)}
   finally{setSaving(false)}
 }
 return <>
   <div className="rankTabs" role="group" aria-label="技巧排序">
     <button aria-pressed={hot} disabled={saving} onClick={()=>browse('hot')}><Trophy size={17}/>热门排行</button>
     <button aria-pressed={!hot} disabled={saving} onClick={()=>browse('latest')}><Clock3 size={17}/>最新分享</button>
   </div>
   <div className="rankList" ref={list}>
     {!data&&!error&&<p role="status">正在翻看大家的便签…</p>}
     {data&&!data.items.length&&<p>还没有公开技巧，来贴上第一张吧！</p>}
     {data?.items.map((t,i)=>{
       const rank=data.start+i+1
       return <article key={t.id}>
         <div className="rankHead">
           {hot&&<span className="rankBadge" data-place={rank} aria-label={'第'+rank+'名'}>{rank}</span>}
           <strong>来自<bdi>{t.author}</bdi>的小技巧</strong>
           <button className="tipLike" aria-pressed={t.liked} aria-label={(t.liked?'取消点赞':'点赞')+'，当前 '+t.likes+' 赞'} disabled={saving} onClick={()=>like(t)}>
             <Heart size={16} fill={t.liked?'currentColor':'none'}/>{t.likes}
           </button>
         </div>
         <p>{t.text}</p>
       </article>
     })}
   </div>
   {error&&<p role="alert">{error} <button onClick={()=>browse(sort,page)}>刷新</button></p>}
   {data&&data.pages>1&&<div className="rankPages">
     <button disabled={saving||page===1} onClick={()=>browse(sort,page-1)}><ChevronLeft size={16}/>上一页</button>
     <span>{page} / {data.pages}</span>
     <button disabled={saving||page===data.pages} onClick={()=>browse(sort,page+1)}>下一页<ChevronRight size={16}/></button>
   </div>}
   <button className="tipPrimary" disabled={saving} onClick={write}><PenLine size={17}/>添加技巧</button>
 </>
}
