import test from 'node:test'
import assert from 'node:assert/strict'
import {cycleMs,restock,groceries,judge,zones,draw,levels} from '../src/challengeRules.ts'
import {extras} from '../src/catalog.ts'
import {foods} from '../src/foods.ts'

// 独立列出每种食品适用的区域，防止图鉴编号错位。
test('图鉴全部食材都有七个区域的判定和解释',()=>{
  const answers=['01','01','01','01','2','45','01','2','45','45','45','013','013','013','013','013','45']
  answers.push(...extras.map(e=>['01','2','013','45','6'][e.group]))
  assert.equal(groceries.length,foods.length)
  assert.equal(new Set(foods.map(f=>f[0])).size,foods.length)
  assert.equal(zones.length,7)
  for(const f of groceries){
    assert.equal(f.name,foods[f.id][0])
    zones.forEach((zone,i)=>{
      const {ok,reason}=judge(f.id,i)
      assert.equal(ok,answers[f.id].includes(i),f.name+' / '+zone.name)
      assert.ok(reason.length>=10)
    })
  }
  console.info('[测试] 通过全图鉴七个位置的判定')
})
test('抽题不重复，换篮有变化，每关都有室温食材',()=>{
  for(let n=0;n<500;n++){
    let round
    const all=new Set()
    for(let i=0;i<levels.length;i++){
      round=draw(i,round)
      assert.equal(round.ids.length,[4,5,6,8][i])
      assert.equal(new Set(round.ids).size,round.ids.length)
      assert.ok(draw(i,round).ids.some(id=>!round.ids.includes(id)))
      assert.ok(round.ids.some(id=>judge(id,6).ok))
      round.ids.forEach(id=>all.add(id))
    }
    assert.equal(all.size,23)
  }
})

import {rate,record,emptyProgress,decode} from '../src/progress.ts'
test('星级边界、刷新续关、重玩保留最高分',()=>{
  assert.deepEqual([0,1,2,3,8].map(rate),[3,2,2,1,1])
  const round=draw(0)
  const placed=round.ids.map(id=>({id,z:groceries[id].allowed[0]}))
  const partial=record(emptyProgress(),{round,placed:placed.slice(0,2),errors:2})
  assert.deepEqual(decode(JSON.stringify(partial)),partial)
  const first=record(partial,{round,placed,errors:2})
  assert.equal(first.drafts[0],null)
  assert.equal(first.best[0],2)
  const better=record(first,{round,placed,errors:0})
  assert.equal(record(better,{round,placed,errors:4}).best[0],3)
  assert.deepEqual(decode('{"best":[1,5,3],"drafts":[{"errors":-1}]}').best,[1,0,0,0])
  console.info('[测试] 评星和存档通过')
})

import {newPuzzle,repair,remaining,misplaced} from '../src/spotRules.ts'
test('找茬每局恰好三处错误，误移不改变布局，纠正可以存档并完成',()=>{
  let previous
  const covered=new Set()
  for(let i=0;i<600;i++){
    let puzzle=newPuzzle(previous)
    if(previous)assert.ok(puzzle.items.some(p=>!previous.some(o=>o.id===p.id)))
    previous=puzzle.initial
    assert.equal(new Set(puzzle.items.map(p=>p.id)).size,8)
    assert.equal(remaining(puzzle.items),3)
    assert.ok(puzzle.initial.some(p=>p.z===6&&misplaced(p)))
    const right=puzzle.items.find(p=>!misplaced(p))
    const wrongMove=repair(puzzle,right.id,(right.z+1)%6)
    assert.equal(wrongMove.ok,false)
    assert.equal(wrongMove.next.errors,1)
    assert.deepEqual(wrongMove.next.items,puzzle.items)
    for(const p of puzzle.initial.filter(misplaced)){
      covered.add(p.id)
      const wrongZ=zones.findIndex((_,z)=>z!==p.z&&!judge(p.id,z).ok)
      const mistake=repair(puzzle,p.id,wrongZ)
      assert.ok(!mistake.ok&&mistake.reason.length>8)
      const good=repair(puzzle,p.id,groceries[p.id].allowed[0])
      assert.ok(good.ok)
      puzzle=good.next
      if(remaining(puzzle.items))assert.deepEqual(decode(JSON.stringify({spot:puzzle})).spot,puzzle)
    }
    assert.equal(remaining(puzzle.items),0)
  }
  assert.ok(covered.size>100)
  console.info('[找茬] 600 局题目和纠错路径验证完成')
})

test('首页按 5 分钟轮换，原有储存分区不变，相邻库存不重复',()=>{
 assert.equal(cycleMs,300000)
 let old
 for(let i=0;i<3;i++){
   const batch=restock(old)
   const ids=[...batch.slots,...batch.room]
   assert.equal(new Set(ids).size,20)
   batch.slots.forEach((id,j)=>assert.equal(groceries[id].group,groceries[j].group))
   assert.ok(batch.room.every(id=>judge(id,6).ok))
   if(old)assert.ok([...old.slots,...old.room].every(id=>!ids.includes(id)))
   old=batch
 }
})

import {nearestZone,freezerRackFit} from '../src/placementGeometry.ts'

// 货架间隙、按钮覆盖和门关闭都不能让落点落到不相关的区域。
test('拖动吸附最近的可见边缘，远离冰箱则取消',()=>{
 const areas=[{z:1,left:20,right:210,top:100,bottom:220},{z:3,left:230,right:450,top:25,bottom:310}]
 assert.equal(nearestZone(17,120,areas,14),1)
 assert.equal(nearestZone(225,190,areas,14),3)
 assert.equal(nearestZone(209,120,areas,14),1)
 assert.equal(nearestZone(240,190,areas.slice(0,1),14),-1)
 assert.equal(nearestZone(250,400,areas,14),-1)
})
test('冷冻门架的厚包装保持正面尺寸，纵深不穿过护栏',()=>{
 for(const dim of [[2.32,.81,.24],[2.12,.64,1.06],[1.03,.61,.73],[.71,.75,.42]]){
   const {scale,depth}=freezerRackFit(dim)
   assert.ok(scale>=1&&scale*dim[0]<=2.49&&scale*dim[1]<=1.06)
   assert.ok(depth*scale*dim[2]<=.446)
 }
 console.info('[测试] 通过冷冻门架尺寸校验')
})
