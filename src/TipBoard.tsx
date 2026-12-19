import {useLayoutEffect,useRef,useState,type RefObject} from 'react'
import {Heart,Trophy,ArrowLeft,ChevronRight,NotebookPen,PenLine,Shuffle,StickyNote,Trash2,X} from 'lucide-react'
import {foods} from './foods'
import {countChars,perAuthor,type Quota,requestTips,type SharedTip,drawTip,maxName,maxTip,personalTip,readTips,storeTips,type PersonalTip,type Tip} from './freshTips'
import {cue} from './sound'
import './tips.css'

import {TipRanking} from './TipRanking'

type Page='rank'|'read'|'write'|'mine'
export function TipBoard({last,close:unmount,origin}:{origin:{x:number,y:number},last:RefObject<string>,close:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [saved,setSaved]=useState(readTips)
 const [shared,setShared]=useState<SharedTip[]>([])
 const [tip,setTip]=useState<Tip|SharedTip>(()=>drawTip(saved,last.current))
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [offline,setOffline]=useState(false)
 const [quota,setQuota]=useState<Quota>({remaining:perAuthor,full:false})
 const limitMessage=quota.full?'全站便签已满，暂时无法新增。':!quota.remaining?'已达个人上限，请先删除一条公开技巧。':''
 const mine:(PersonalTip|SharedTip)[]=[...shared.filter(t=>t.mine),...saved]
 // 先读取社区池再开奖，旧版私有记录只在本机参与抽取。
 useLayoutEffect(()=>{
   let active=true
   async function load(){
     try{
       if(location.protocol==='file:')throw Error('离线版')
       const pool=await requestTips<SharedTip[]>('GET','',undefined,setQuota)
       if(!active)return
       setShared(pool)
       setTip(drawTip([...pool,...saved],last.current))
       setAuthor(pool.find(t=>t.mine)?.author??saved[0]?.author??'')
     }catch{if(active)setOffline(true)}
     finally{if(active)setLoading(false)}
   }
   load()
   return ()=>{active=false}
 },[])
 const [page,setPage]=useState<Page>('read')
 const [author,setAuthor]=useState(saved[0]?.author??'')
 const [text,setText]=useState('')
 const [error,setError]=useState('')
 const [remove,askRemove]=useState<PersonalTip|null>(null)
 useLayoutEffect(()=>{
   const el=dialog.current!
   // 动画作用于整个对话框，避免便利贴飞过边缘时被滚动容器裁掉。
   el.style.setProperty('--launch-x',origin.x+'px')
   el.style.setProperty('--launch-y',origin.y+'px')
   el.showModal()
   return ()=>el.close()
 },[])
 function close(){
   // 分享旧便签落盘前保持当前档案，避免请求返回时已切换用户。
   if(busy)return
   const el=dialog.current!
   if(el.classList.contains('returning'))return
   if(matchMedia('(prefers-reduced-motion: reduce)').matches){unmount();return}
   el.classList.add('returning')
   const flight=el.getAnimations().find(a=>a instanceof CSSAnimation&&a.animationName==='tipReturn')
   if(flight)flight.finished.then(unmount,unmount)
   else unmount()
 }
 // 记住最后实际展示的内容，下一次点冰箱贴和弹窗内换一张都避开它。
 useLayoutEffect(()=>{if(!loading)last.current=tip.text},[tip,last,loading])
 function go(next:Page){
   setError('');askRemove(null);setPage(next)
 }
 function show(next:Tip){
   setTip(next);go('read');cue('pick')
 }
 function persist(next:PersonalTip[]){
   if(!storeTips(next)){setError('无法保存，请检查浏览器的本地存储设置或可用空间。');return false}
   setSaved(next);return true
 }
 // 写入由服务端确认后再更新界面，断网时保留表单供重试。
 async function submit(action:()=>Promise<void>){
   if(busy)return
   setError('');setBusy(true)
   try{await action()}
   catch(err){setError((err as Error).message)}
   finally{setBusy(false)}
 }
 function add(local?:PersonalTip){
   // 超出新字数上限的老便签打开编辑副本，不截断或覆盖原稿。
   if(local&&countChars(local.text)>maxTip){
     setAuthor(local.author);setText(local.text);go('write');return
   }
   if(limitMessage){setError(limitMessage);return}
   const entry=local??personalTip(author,text)
   if(!entry){setError('请填写署名和技巧内容。');return}
   submit(async()=>{
     const item=await requestTips<SharedTip>('POST','',entry,setQuota)
     setShared([item,...shared.filter(t=>t.id!==item.id)])
     if(!local){setText('');setAuthor(entry.author)}
     show(item)
     if(local)persist(saved.filter(t=>t!==local))
   })
 }
 function toggleLike(entry:SharedTip){
   submit(async()=>{
     const updated=await requestTips<SharedTip>(entry.liked?'DELETE':'PUT','/'+entry.id+'/like')
     syncTip(updated)
     cue('pick')
   })
 }
 function discard(entry:PersonalTip|SharedTip){
   submit(async()=>{
     if('id' in entry){
       await requestTips('DELETE','/'+entry.id,undefined,setQuota)
       setShared(shared.filter(t=>t!==entry))
     }else if(!persist(saved.filter(t=>t!==entry)))return
     if(tip===entry||('id' in tip&&'id' in entry&&tip.id===entry.id))setTip(drawTip([...saved,...shared].filter(t=>t!==entry),tip.text))
     go('mine')
   })
 }
 // 榜单里可能有随机池以外的技巧，按 ID 同步便签和个人列表。
 function syncTip(updated:SharedTip){
   setShared(pool=>pool.map(t=>t.id===updated.id?updated:t))
   setTip(current=>'id' in current&&current.id===updated.id?updated:current)
 }
 const food='food' in tip?tip.food:null
 return <dialog className="tipBoard" ref={dialog} aria-labelledby="tipTitle"
   onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===dialog.current)close()}}>
   <div className="tipSheet">
     <div className="tipPin" aria-hidden="true"/>
     <div className="tipHead">
       {page==='read'?<StickyNote size={22}/>:<button disabled={busy} aria-label="返回便签" onClick={()=>go('read')}><ArrowLeft size={20}/></button>}
       <h2 id="tipTitle">{page==='read'?'保鲜技巧':page==='write'?'添加保鲜技巧':page==='rank'?'大家分享':'我添加的技巧'}</h2>
       <button disabled={busy} aria-label="关闭保鲜技巧" onClick={close}><X size={20}/></button>
     </div>
     {loading&&<p className="tipLoading" role="status">正在拆开便利贴…</p>}
     {offline&&<p className="tipOffline">当前仅可浏览本机和图鉴技巧，重新打开可重试连接。</p>}
     {!loading&&page==='read'&&<>
       <div className="tipPaper" aria-live="polite" key={tip.text}>
         <span className="tipMotto">Stay Fresh!</span>
         {food!==null?<div className="tipSubject">
           <span className="tipPicture"><span className="foodSprite" style={{backgroundPosition:(food%10)*100/9+'% '+Math.floor(food/10)*100/19+'%'}}/></span>
           <div><h3>{foods[food][0]}</h3><small>{foods[food][1]}</small></div>
         </div>:<h3 className="tipByline">来自<bdi>{'author' in tip?tip.author:''}</bdi>的小技巧</h3>}
         <p>{tip.text}</p>
         {food!==null?<div className="tipWhy">{foods[food][3]}</div>: 'id' in tip?
           <div className="tipSocial"><small>{tip.mine?'我的公开分享':'大家的分享'}</small>
             <button className="tipLike" disabled={busy} aria-pressed={tip.liked} onClick={()=>toggleLike(tip)}>
               <Heart size={18} fill={tip.liked?'currentColor':'none'}/>{tip.liked?'已赞':'点赞'} {tip.likes}
             </button>
           </div>: 'author' in tip&&<div className="tipSocial"><small>仅本机可见</small>
             <button disabled={busy||offline} onClick={()=>add(tip)}>{countChars(tip.text)>maxTip?'编辑后分享':'公开分享'}</button></div>}
       </div>
       <div className="tipActions">
         <button className="tipPrimary" disabled={busy} onClick={()=>show(drawTip([...shared,...saved],tip.text))}><Shuffle size={18}/>换一张</button>
         <button disabled={busy||offline} onClick={()=>go('write')}><PenLine size={17}/>添加技巧</button>
       </div>
       <div className="tipLinks">
       {!offline&&<button className="tipMine tipCommunity" disabled={busy} onClick={()=>go('rank')}><Trophy size={17}/>热门排行榜</button>}
       <button className="tipMine" disabled={busy} onClick={()=>go('mine')}><NotebookPen size={16}/>我添加的（{mine.length}）<ChevronRight size={16}/></button></div>
     </>}
     {page==='rank'&&<TipRanking sync={syncTip} write={()=>go('write')}/>}
     {page==='write'&&<form onSubmit={e=>{e.preventDefault();add()}}>
       <div className="tipQuota" role="status">
         {limitMessage||<>每人最多 {perAuthor} 条，还可分享 <b>{quota.remaining}</b> 条</>}
         {limitMessage&&<button type="button" onClick={()=>go('mine')}>管理便签</button>}
       </div>
       <label>你的署名 <small>最多 {maxName} 字</small><input required maxLength={maxName*2} aria-invalid={countChars(author)>maxName} placeholder="例如小夏" value={author} onChange={e=>setAuthor(e.target.value)}/></label>
       <label>保鲜技巧<textarea required maxLength={maxTip*2} aria-invalid={countChars(text)>maxTip} rows={5} placeholder="写下你的食材保存小窍门…" value={text} onChange={e=>setText(e.target.value)}/></label>
       <div className="tipMeta"><span>署名和内容将公开展示</span><span className={countChars(text)>maxTip?'tipOver':''}>{countChars(text)} / {maxTip} 字</span></div>
       <button className="tipPrimary" disabled={busy||!!limitMessage||!text.trim()||!author.trim()||countChars(text)>maxTip||countChars(author)>maxName}>{busy?"分享中…":"公开分享"}</button>
     </form>}
     {page==='mine'&&<>
       <div className="tipList">
         {!mine.length&&<p>还没有手写便签，来分享第一条技巧吧！</p>}
         {mine.map(entry=><div key={JSON.stringify(entry)}>
           <button disabled={busy} className="tipEntry" onClick={()=>show(entry)}><strong>来自{entry.author}的小技巧</strong><span>{entry.text}</span><small>{'id' in entry?'公开 · '+entry.likes+' 赞':'仅本机可见 · 点击可分享'}</small></button>
           {remove===entry?<div className="tipConfirm"><button onClick={()=>askRemove(null)}>取消</button><button disabled={busy} onClick={()=>discard(entry)}>确认删除</button></div>:
            <button aria-label="删除这条技巧" onClick={()=>askRemove(entry)}><Trash2 size={17}/></button>}
         </div>)}
       </div>
       <button className="tipPrimary" disabled={busy||offline} onClick={()=>go('write')}><PenLine size={18}/>添加技巧</button>
     </>}
     {error&&<p role="alert">{error}</p>}
   </div>
 </dialog>
}
