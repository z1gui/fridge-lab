import test from 'node:test'
import assert from 'node:assert/strict'
import {categories,entries,filterCatalog,zones} from '../src/catalogFilters.ts'
import {foods} from '../src/foods.ts'
import {isRoom} from '../src/catalog.ts'

// 缩略图和展台按图鉴编号读取模型，筛选后也必须指向原食材。
test('每个温区的分类计数与原图鉴一致且不重复',()=>{
 for(const zone of zones){
   const {list,counts}=filterCatalog('全部食材',zone,'')
   const ids=categories.slice(1).flatMap(category=>{
     const items=filterCatalog(category,zone,'').list
     assert.equal(items.length,counts.get(category)??0)
     return items.map(item=>item.id)
   })
   assert.deepEqual(ids.sort((a,b)=>a-b),list.map(item=>item.id))
 }
 assert.equal(entries.length,foods.length)
 entries.forEach(({name,zone,id})=>{
   assert.equal(name,foods[id][0])
   assert.equal(isRoom(id),zone==='室温')
   assert.ok(zones.includes(zone))
 })
 console.info('[图鉴验收]',entries.length,'种食材',categories.length-1,'类')
})
test('关键词可以叠加类别和温区，并区分加工品',()=>{
 const names=(c,z,q)=>filterCatalog(c,z,q).list.map(item=>item.name)
 assert.deepEqual(names('蔬菜菌菇','室温',' 南瓜 '),['完整南瓜','贝贝南瓜'])
 assert.deepEqual(names('水果','冷冻','草莓'),['冻草莓'])
 assert.deepEqual(names('调味佐料','冷藏','草莓'),['草莓果酱'])
 assert.deepEqual(names('水果','全部','草莓果酱'),[])
 assert.deepEqual(names('饮品甜点','全部','苹果'),['苹果汁'])
})

// 浏览只记录打开过的食材，重复查看置顶，并且不能改变收藏顺序。
test('本地图鉴记录可往返，收藏与最近浏览按独立顺序去重',async()=>{
 const {decodeLibrary,updateLibrary,historyLimit}=await import('../src/catalogLibrary.ts')
 let lib=decodeLibrary(null)
 for(const id of [3,1,7])lib=updateLibrary(lib,'favorite',id)
 for(let id=0;id<40;id++)lib=updateLibrary(lib,'visit',id)
 lib=updateLibrary(lib,'visit',22)
 assert.equal(lib.recent.length,historyLimit)
 assert.equal(new Set(lib.recent).size,historyLimit)
 assert.deepEqual(lib.recent.slice(0,3),[22,39,38])
 assert.equal(updateLibrary(lib,'visit',22),lib)
 assert.deepEqual(lib.favorites,[7,1,3])
 assert.deepEqual(decodeLibrary(JSON.stringify(lib)),lib)
 assert.deepEqual(filterCatalog('全部食材','全部','',lib.favorites).list.map(e=>e.id),[7,1,3])
 assert.deepEqual(filterCatalog('全部食材','全部','',[]).list,[])
 assert.deepEqual(updateLibrary(lib,'favorite',1).favorites,[7,3])
 console.info('[图鉴验收] 收藏及最近浏览顺序正常')
})
test('本地记录过滤不存在的食材、重复编号与类型异常',async()=>{
 const {decodeLibrary}=await import('../src/catalogLibrary.ts')
 assert.deepEqual(decodeLibrary(JSON.stringify({favorites:[-1,1,1,0,'2',null,foods.length],recent:'错误'})),{favorites:[1,0],recent:[]})
})
