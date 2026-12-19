import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {tipsApi} from '../server.mjs'

// 隔离临时数据和 Cookie，模拟两个浏览器以及服务重启。
test('便签跨用户可见、点赞幂等、重启恢复且仅作者可删除',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'fresh-test-'))
 let handler=tipsApi(dir)
 const server=createServer((req,res)=>handler(req,res))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>{server.close();rmSync(dir,{recursive:true,force:true})})
 const url='http://127.0.0.1:'+server.address().port+'/api/tips'
 function visitor(){
   let cookie=''
   return async(method='GET',suffix='',body,status=200,extra={})=>{
     const res=await fetch(url+suffix,{method,headers:{cookie,'X-Fridge':'tips',...extra},body:JSON.stringify(body)})
     cookie=res.headers.get('set-cookie')?.split(';')[0]??cookie
     assert.equal(res.status,status)
     return res.json()
   }
 }
 const a=visitor(),b=visitor()
 await a()
 const entry={author:'夏夏',text:'贴个日期'}
 await a('POST','',{...entry,text:' '},400)
 await a('POST','',{...entry,text:'a'.repeat(5000)},413)
 const saved=await a('POST','',entry,201)
 assert.equal(saved.mine,true)
 assert.deepEqual(await a('POST','',entry),saved)
 assert.deepEqual(await b(),[{...entry,mine:false,id:saved.id,likes:0,liked:false}])
 const path='/'+saved.id
 await b('DELETE',path,undefined,403)
 await Promise.all([b('PUT',path+'/like'),b('PUT',path+'/like')])
 handler=tipsApi(dir)
 assert.deepEqual(await a(),[{...saved,likes:1}])
 assert.equal((await b())[0].liked,true)
 assert.equal((await b('DELETE',path+'/like')).likes,0)
 // 共用 Cookie 时，发布者管理权限仍按档案区分，切换档案不可重复点赞。
 const profile={'X-Fridge-Profile':'b'.repeat(32)}
 await a('DELETE',path,undefined,403,profile)
 const second=await a('POST','',entry,201,profile)
 assert.notEqual(second.id,saved.id)
 assert.equal((await a('GET','?sort=latest',undefined,200,profile)).items[0].mine,true)
 await a('DELETE','/'+second.id,undefined,403)
 await a('DELETE','/'+second.id,undefined,200,profile)
 await a('PUT',path+'/like')
 assert.equal((await a('PUT',path+'/like',undefined,200,profile)).likes,1)
 await a('DELETE',path)
 assert.deepEqual(await b(),[])
 console.info('[保鲜技巧验收] 共享、权限与持久化通过')
})

// 超过随机抽取上限的旧便签也必须参与全站排序。
test('热门全量排序、同赞新帖优先、最新分页和点赞跨页',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'fresh-rank-'))
 const entries=Array.from({length:27},(_,i)=>({id:String(i).padStart(36,'0'),author:'作者',text:'技巧'+i,owner:'other',likes:i>=25?['a','b']:[]}))
 writeFileSync(join(dir,'tips.json'),JSON.stringify(entries))
 const server=createServer(tipsApi(dir))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>{server.close();rmSync(dir,{recursive:true,force:true})})
 const url='http://127.0.0.1:'+server.address().port+'/api/tips'
 const headers={'X-Fridge':'tips',cookie:'fridgeVisitor='+'a'.repeat(36)}
 const get=async query=>(await fetch(url+query,{headers})).json()
 const hot=await get('?sort=hot')
 assert.deepEqual(hot.items.slice(0,3).map(t=>t.text),['技巧25','技巧26','技巧0'])
 assert.equal(hot.pages,3)
 assert.equal(hot.items.length,10)
 assert.equal((await get('?sort=latest')).items[0].text,'技巧0')
 assert.equal((await get('?sort=latest&page=3')).items.length,7)
 const like=url+'/'+entries[20].id+'/like'
 await fetch(like,{headers,method:'PUT'})
 assert.equal((await get('?sort=hot')).items[2].text,'技巧20')
 await fetch(like,{headers,method:'DELETE'})
 assert.equal((await get('?sort=hot&page=3')).items[2].text,'技巧20')
 assert.equal((await fetch(url+'?sort=hot&page=-1',{headers})).status,400)
 console.info('[保鲜技巧验收] 排行与翻页通过')
})

import policy from '../src/tipLimits.json' with {type:'json'}
import {createHash,randomUUID} from 'node:crypto'

// 用独立临时目录模拟接近上限的站点，不修改真实便签。
async function quotaFixture(t,mine,others=0){
 const dir=mkdtempSync(join(tmpdir(),'fresh-limits-'))
 const token=randomUUID()
 const owner=createHash('sha256').update(token).digest('hex')
 const rows=Array.from({length:mine+others},(_,i)=>({id:randomUUID(),owner:i<mine?owner:'other',author:'小夏',text:'旧技巧'+i,likes:[]}))
 writeFileSync(join(dir,'tips.json'),JSON.stringify(rows))
 const server=createServer(tipsApi(dir))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>{server.close();rmSync(dir,{recursive:true,force:true})})
 const url='http://127.0.0.1:'+server.address().port+'/api/tips'
 function call(method='GET',body,path='',extra={}){
   return fetch(url+path,{method,headers:{cookie:'fridgeVisitor='+token,'X-Fridge':'tips',...extra},body:JSON.stringify(body)})
 }
 return {call,rows,post:(text,author='小夏')=>call('POST',{text,author})}
}
test('发布字数边界、重复提交、并发争用最后一个个人名额和删除恢复',async t=>{
 const {call,post}=await quotaFixture(t,policy.perAuthor-1)
 assert.equal((await call()).headers.get('x-tips-remaining'),'1')
 const content='🍋'.repeat(policy.maxTip)
 const results=await Promise.all([post(content),post('另一条')])
 assert.deepEqual(results.map(r=>r.status).sort(),[201,409])
 const saved=await results.find(r=>r.status===201).json()
 assert.equal((await post(saved.text)).status,200)
 const full=await call()
 assert.equal(full.headers.get('x-tips-remaining'),'0')
 assert.equal((await full.json()).length,policy.perAuthor)
 const removed=await call('DELETE',undefined,'/'+saved.id)
 assert.equal(removed.headers.get('x-tips-remaining'),'1')
 assert.equal((await post(content,'名'.repeat(policy.maxName))).status,201)
 console.info('[保鲜技巧验收] 个人额度和并发写入通过')
})
test('全站满额不删除旧数据，仍可读取、点赞、删除及补位',async t=>{
 const {call,post,rows}=await quotaFixture(t,1,policy.siteTotal-1)
 const blocked=await post('新增测试')
 assert.equal(blocked.status,409)
 assert.equal(blocked.headers.get('x-tips-full'),'1')
 assert.equal((await call()).status,200)
 assert.equal((await call('PUT',undefined,'/'+rows[0].id+'/like')).status,200)
 assert.equal((await call('DELETE',undefined,'/'+rows[0].id)).status,200)
 assert.equal((await post('补位')).status,201)
})
test('超长正文和署名在服务端被拒，限流覆盖同一地址的不同用户',async t=>{
 const {call,post}=await quotaFixture(t,0)
 assert.equal((await post('字'.repeat(policy.maxTip+1))).status,400)
 assert.equal((await post('正文','名'.repeat(policy.maxName+1))).status,400)
 assert.equal((await post('字'.repeat(policy.bodyBytes))).status,413)
 assert.deepEqual(await (await call()).json(),[])
 for(let i=3;i<policy.postsPerMinute;i++)assert.equal((await post('分享'+i)).status,201)
 const blocked=await call('POST',{author:'小林',text:'另一条'},'',{'X-Fridge-Profile':'b'.repeat(32)})
 assert.equal(blocked.status,429)
 assert.ok(Number(blocked.headers.get('retry-after'))>0)
})
