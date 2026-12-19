import test from 'node:test'
import assert from 'node:assert/strict'
import {foods} from '../src/foods.ts'
import {observe,experiment} from '../src/timeRules.ts'

// 检查全部图鉴的演示曲线，温度、位置和时间均能独立回放。
test('全部食材的时间实验可逆，动画强度始终在范围内',()=>{
 foods.forEach((_,id)=>{
  const {days,min,max}=experiment(id)
  for(const place of experiment(id).room?['sun','basket']:['door','shelf']){
   for(let t=min;t<=max;t++){
    const fresh=observe(id,0,t,place)
    assert.equal(fresh.age,0)
    let last=0
    for(let d=0;d<=days;d++){
     const state=observe(id,d,t,place)
     assert.ok(state.age>=last&&state.age<=1&&state.advice&&state.label)
     last=state.age
    }
    assert.deepEqual(observe(id,0,t,place),fresh)
   }
  }
 })
 console.info('[时间实验] 全图鉴动画范围与回放验证通过')
})
test('温度和门架模拟改变外观进度，偏暖提醒独立于外观',()=>{
 const veg=(temp,place)=>observe(3,5,temp,place).age
 assert.ok(veg(4,'drawer')<veg(4,'shelf')&&veg(4,'shelf')<veg(4,'door'))
 assert.ok(veg(8,'shelf')>veg(4,'shelf'))
 assert.equal(observe(0,1,8,'door').label,'外观不变')
 assert.ok(observe(0,0,8,'shelf').warning)
 assert.equal(observe(10,90,-18,'door').warning,'')
 assert.ok(observe(10,0,-12,'door').warning)
 assert.equal(observe(15,14,10,'door').age,0)
})

// 用最小三维模型验证材质隔离及拖回零点后的位置复原。
test('西兰花的材质和姿态可恢复，原模型保持不变',async()=>{
 const T=await import('three')
 const {ageModel}=await import('../src/timeModel.ts')
 const original=new T.Group()
 const head=new T.Mesh(new T.SphereGeometry(),new T.MeshStandardMaterial({color:'#449632'}))
 head.position.set(.1,.8,.2);original.add(head)
 const clone=original.clone(),copy=clone.children[0]
 const model=ageModel(clone,3)
 model.apply(1)
 assert.ok(copy.position.y<head.position.y)
 assert.notEqual(copy.material.color.getHex(),head.material.color.getHex())
 assert.equal(head.material.color.getHex(),0x449632)
 model.apply(0)
 assert.ok(copy.position.distanceTo(head.position)<1e-8)
 assert.ok(copy.scale.equals(head.scale))
 assert.ok(copy.material.color.equals(head.material.color))
 model.dispose()
})

// 对照组的结论要随左右交换而翻转；同条件、零时刻、封装食品和封顶需要单独讲解。
test('对比结论与两组模型的实际动画一致',async()=>{
 const {compareStorage,alternate}=await import('../src/timeRules.ts')
 const a={temp:2,place:'drawer'},b={temp:9,place:'door'}
 assert.match(compareStorage(3,0,a,b).title,/起点相同/)
 assert.match(compareStorage(3,7,a,a).title,/条件相同/)
 const pair=compareStorage(3,7,a,b)
 assert.ok(pair.left.age<pair.right.age)
 assert.match(pair.title,/右侧/)
 assert.match(pair.explanation,/抽屉/)
 assert.match(compareStorage(3,7,b,a).title,/左侧/)
 const opposed=compareStorage(3,4,{temp:2,place:'door'},{temp:3,place:'shelf'})
 assert.match(opposed.title,/左侧/)
 assert.match(opposed.explanation,/方向相反/)
 assert.match(compareStorage(3,14,b,{temp:9,place:'shelf'}).title,/终点/)
 foods.forEach((_,id)=>{
   const {frozen,days,min,max}=experiment(id)
   const left=experiment(id).room?{temp:22,place:'basket'}:{temp:frozen?-18:3,place:'shelf'},right=alternate(id,left)
   assert.ok(right.temp>=min&&right.temp<=max)
   const {left:l,right:r}=compareStorage(id,days/3,left,right)
   assert.deepEqual(l,observe(id,days/3,left.temp,left.place))
   assert.deepEqual(r,observe(id,days/3,right.temp,right.place))
 })
 console.info('[双组对比] 已验证左右交换、影响抵消和 全部食材')
})

// 随机题必须有明确、可观察的差异，且判定始终与动画、知识讲解共用相同条件。
test('预测题不连抽同一食材，答案清晰且无平局',async()=>{
 const {drawPrediction}=await import('../src/predictionRules.ts')
 const {compareStorage}=await import('../src/timeRules.ts')
 const winners=new Set(),ids=new Set()
 let last
 for(let n=0;n<1000;n++){
   const q=drawPrediction(last)
   const {min,max,greens,hidden,days}=experiment(q.id)
   assert.notEqual(q.id,last)
   assert.ok(!hidden&&q.days>0&&q.days<=days)
   for(const group of [q.A,q.B]){
     assert.ok(group.temp>=min&&group.temp<=max)
     assert.ok(greens||group.place!=='drawer')
   }
   const {left,right,explanation}=compareStorage(q.id,q.days,q.A,q.B)
   assert.ok(Math.abs(left.age-right.age)>=.3&&left.level!==right.level)
   assert.equal(q.winner,left.age<right.age?'A':'B')
   assert.ok(explanation.length>0)
   winners.add(q.winner);ids.add(q.id);last=q.id
 }
 assert.equal(winners.size,2)
 assert.ok(ids.size>90)
 assert.ok([...ids].some(id=>experiment(id).room))
 console.info('[预测挑战] 1000 题验证通过，覆盖',ids.size,'种可观察食材')
})

test('室温实验区分日晒和阴凉，预测仅使用有效菜筐位置',async()=>{
 const {drawPrediction}=await import('../src/predictionRules.ts')
 for(let i=0;i<100;i++){
   const q=drawPrediction(undefined,2)
   assert.ok(experiment(q.id).room)
   assert.ok([q.A,q.B].every(g=>['basket','sun'].includes(g.place)&&g.temp>=15&&g.temp<=35))
   assert.ok(observe(q.id,3,22,'sun').age>observe(q.id,3,22,'basket').age)
 }
})

// 覆盖全部外观类型、包装保护和同一模型在双组中的独立性。
test('全图鉴均有对应阶段标签，密封包装不出现霉斑',async()=>{
 const {profiles,finishFor}=await import('../src/agingProfiles.ts')
 const seen=new Set()
 foods.forEach((_,id)=>{
   const type=finishFor(id)
   seen.add(type)
   const {days,max,room,hidden}=experiment(id)
   assert.equal(hidden,type==='sealed')
   const state=observe(id,days,max,room?'sun':'door')
   assert.equal(state.label,id===15?'密封罐装':profiles[type].labels[state.level])
 })
 assert.equal(seen.size,Object.keys(profiles).length)
 console.info('[外观] 已验证',foods.length,'个条目和',seen.size,'种变化')
})
test('同个食材的几何与噪声共享，进度、复位及材质相互独立',async()=>{
 const T=await import('three')
 const {ageModel}=await import('../src/timeModel.ts')
 const group=new T.Group()
 const food=new T.Mesh(new T.SphereGeometry(),new T.MeshStandardMaterial({roughness:.32}))
 food.userData.edible=true
 group.add(food,new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial()))
 const [left,right]=[group.clone(),group.clone()]
 const id=foods.findIndex(([name])=>name==='草莓')
 const l=ageModel(left,id,-1),r=ageModel(right,id,1)
 function uniforms(g){
   const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'}
   g.children[0].material.onBeforeCompile(s)
   return s.uniforms
 }
 const a=uniforms(left),b=uniforms(right)
 l.apply(.8);r.apply(.2)
 assert.equal(a.uAge.value,.8);assert.equal(b.uAge.value,.2)
 assert.equal(a.uGrain.value,b.uGrain.value)
 assert.equal(food.geometry,left.children[0].geometry)
 assert.equal(left.children[1].material.roughness,group.children[1].material.roughness)
 assert.equal(left.children.length,group.children.length)
 l.apply(0)
 assert.equal(a.uAge.value,0);assert.equal(b.uAge.value,.2)
 assert.equal(left.children[0].material.roughness,.32)
 assert.equal(food.material.roughness,.32)
 l.dispose();r.dispose()
})
