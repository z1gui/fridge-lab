// 单进程小站使用原子文件替换。只在落盘成功后更新内存，读者不会看到半条记录。
import policy from './src/tipLimits.json' with {type:'json'}
import {createServer} from 'node:http'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync,createReadStream} from 'node:fs'
import {randomUUID,createHash} from 'node:crypto'
import {join,resolve,extname} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('.',import.meta.url))
export function tipsApi(dir=process.env.DATA_DIR||join(root,'data')){
 mkdirSync(dir,{recursive:true,mode:0o700})
 const file=join(dir,'tips.json')
 let entries=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):[]
 console.info('[保鲜技巧] 载入共享便签',entries.length)
 function save(next){
   writeFileSync(file+'.tmp',JSON.stringify(next),{mode:0o600})
   renameSync(file+'.tmp',file)
   entries=next
   console.info('[保鲜技巧] 写入成功，当前总数',next.length)
 }
 // 按直接连接地址限制提交，失败的请求同样占用额度。限制计数器总量，避免无界增长。
 const limits=new Map()
 let sweepAt=0
 function throttle(address,post){
   const now=Date.now()
   if(now>=sweepAt){
     for(const [key,v] of limits)if(v.until<=now&&!v.posts.some(t=>t>now-60000))limits.delete(key)
     sweepAt=now+10000
   }
   let bucket=limits.get(address)
   if(!bucket){
     if(limits.size>=10000)return 10
     bucket={until:now+60000,count:0,posts:[]}
     limits.set(address,bucket)
   }
   if(bucket.until<=now){bucket.count=0;bucket.until=now+60000}
   if(++bucket.count>120)return Math.ceil((bucket.until-now)/1000)
   if(post){
     bucket.posts=bucket.posts.filter(t=>t>now-60000)
     if(bucket.posts.length>=policy.postsPerMinute)return Math.ceil((bucket.posts[0]+60000-now)/1000)
     bucket.posts.push(now)
   }
   return 0
 }
 return async(req,res)=>{
   res.setHeader('Content-Type','application/json; charset=utf-8')
   res.setHeader('Cache-Control','private, no-store')
   function send(status,data){res.writeHead(status);res.end(JSON.stringify(data))}
   function fail(status,error){send(status,{error})}
   try{
     const path=req.url.split('?')[0],method=req.method
     const match=path.match(/^\/api\/tips(?:\/([a-f0-9-]{36})(\/like)?)?$/)
     if(!match)return fail(404,'未知接口')
     // 同源专用请求头阻止跨站表单提交。客户端仅持有随机凭据，文件只存摘要。
     if(req.headers['x-fridge']!=='tips'||req.headers['sec-fetch-site']==='cross-site')return fail(403,'请从保鲜技巧面板操作')
     let token=req.headers.cookie?.match(/(?:^|; *)fridgeVisitor=([a-f0-9-]{36})(?:;|$)/)?.[1]
     if(!token){
       if(method!=='GET')return fail(403,'请允许本站 Cookie 后重新打开便签。')
       token=randomUUID()
       res.setHeader('Set-Cookie','fridgeVisitor='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000'+(req.socket.encrypted||req.headers['x-forwarded-proto']==='https'?'; Secure':''))
     }
     const user=createHash('sha256').update(token).digest('hex')
     // 发布管理按本地档案隔离，点赞仍按浏览器去重。旧数据使用原 Cookie 摘要。
     const profile=req.headers['x-fridge-profile']
     if(profile!==undefined&&!/^[0-9a-f]{32}$/.test(profile))return fail(400,'用户编号格式不正确。')
     const authorId=profile?createHash('sha256').update(token+':'+profile).digest('hex'):user
     const view=({id,author,text,owner,likes})=>({id,author,text,mine:owner===authorId,liked:likes.includes(user),likes:likes.length})
     const [,id,like]=match
     // 只返回当前发布者可用的额度，匿名查看和旧版客户端仍使用原响应格式。
     function quota(){
       const mine=entries.reduce((count,t)=>count+Number(t.owner===authorId),0)
       const full=entries.length>=policy.siteTotal
       const remaining=Math.max(0,Math.min(policy.perAuthor-mine,policy.siteTotal-entries.length))
       res.setHeader('X-Tips-Remaining',remaining)
       res.setHeader('X-Tips-Full',Number(full))
       return {full,remaining}
     }
     if(!id&&method==='GET'){
       const query=new URL(req.url,'http://localhost').searchParams
       if(query.has('sort')){
         const sort=query.get('sort'),page=Number(query.get('page')??1)
         if(!['hot','latest'].includes(sort)||!Number.isSafeInteger(page)||page<1)return fail(400,'排行参数有误。')
         // 写入时新便签始终在前。稳定排序让同赞数按新到旧展示，兼容无时间戳的历史记录。
         const ordered=sort==='hot'?[...entries].sort((a,b)=>b.likes.length-a.likes.length):entries
         const size=10,pages=Math.max(1,Math.ceil(ordered.length/size))
         const current=Math.min(page,pages),start=(current-1)*size
         console.debug('[保鲜技巧] 浏览排行',sort,current,ordered.length)
         return send(200,{items:ordered.slice(start,start+size).map(view),start,page:current,pages})
       }
       quota()
       // 每次抽取一批社区便签，另外返回自己的发布记录。
       const others=entries.filter(t=>t.owner!==authorId)
       const result=entries.filter(t=>t.owner===authorId)
       for(let i=0;i<24&&others.length;i++)result.push(others.splice(Math.floor(Math.random()*others.length),1)[0])
       return send(200,result.map(view))
     }
     const retry=throttle(req.socket.remoteAddress,method==='POST')
     if(retry){
       res.setHeader('Retry-After',retry)
       return fail(429,'操作太频繁，请在 '+retry+' 秒后重试。')
     }
     if(!id&&method==='POST'){
       if(Number(req.headers['content-length'])>policy.bodyBytes)return fail(413,'请求内容太长。')
       let bytes=0,parts=[]
       for await(const part of req){
         if((bytes+=part.length)>policy.bodyBytes)return fail(413,'便签内容太长。')
         parts.push(part)
       }
       let data
       try{data=JSON.parse(Buffer.concat(parts).toString())}catch{return fail(400,'便签格式有误。')}
       const author=typeof data?.author==='string'&&data.author.trim()
       const text=typeof data?.text==='string'&&data.text.trim()
       if(!author||[...author].length>policy.maxName||/[\r\n]/.test(author))return fail(400,'署名需为 1～'+policy.maxName+' 字。')
       if(!text||[...text].length>policy.maxTip)return fail(400,'技巧正文需为 1～'+policy.maxTip+' 字。')
       // 在读完请求后检查。去重、额度判断和同步落盘之间不能插入异步操作。
       const {full,remaining}=quota()
       const old=entries.find(t=>t.owner===authorId&&t.author===author&&t.text===text)
       if(old)return send(200,view(old))
       if(full)return fail(409,'全站分享数量已达上限，请稍后再试。')
       if(!remaining)return fail(409,'每人最多公开 '+policy.perAuthor+' 条，请先删除一条已发布的技巧。')
       const entry={id:randomUUID(),owner:authorId,author,text,likes:[]}
       save([entry,...entries]);quota()
       return send(201,view(entry))
     }
     const entry=entries.find(t=>t.id===id)
     if(!entry)return fail(404,'这张便签已不存在，请重新打开。')
     if(like&&(method==='PUT'||method==='DELETE')){
       const likes=new Set(entry.likes)
       if(method==='PUT')likes.add(user)
       else likes.delete(user)
       const updated={...entry,likes:[...likes]}
       if(likes.size!==entry.likes.length)save(entries.map(t=>t===entry?updated:t))
       return send(200,view(updated))
     }
     if(!like&&method==='DELETE'){
       if(entry.owner!==authorId)return fail(403,'只能删除自己分享的技巧。')
       save(entries.filter(t=>t!==entry));quota()
       return send(200,{ok:true})
     }
     fail(405,'不支持此操作')
   }catch(error){console.error('[保鲜技巧] 请求失败',error);fail(500,'服务器保存失败，请稍后重试。')}
 }
}

// 静态文件只开放构建产物，数据和源代码不对外提供。
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const api=tipsApi()
 const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'}
 const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||3000)
 createServer((req,res)=>{
   const path=req.url.split('?')[0]
   if(path.startsWith('/api/'))return api(req,res)
   const name=path==='/'?'/index.html':path
   if(!/^\/(index\.html|assets\/[\w.-]+)$/.test(name)||!types[extname(name)])return res.writeHead(404).end()
   res.setHeader('Content-Type',types[extname(name)])
   createReadStream(join(root,'dist',name)).on('error',()=>res.writeHead(404).end()).pipe(res)
 }).listen(port,host,()=>console.info('[冰箱] http://'+host+':'+port))
}
