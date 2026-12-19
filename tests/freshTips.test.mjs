import test from 'node:test'
import assert from 'node:assert/strict'
import {drawTip,decodeTips,personalTip,maxTip,maxName} from '../src/freshTips.ts'
import {foods} from '../src/foods.ts'

// 连续抽取要避开相同文案，哪怕它来自不同的食材。
test('内置便签取自食材图鉴，连续点击不重复同一技巧',()=>{
 for(const [, ,text] of foods){
   const tip=drawTip([],text,()=>0)
   assert.notEqual(tip.text,text)
   assert.equal(tip.text,foods[tip.food][2])
 }
 console.info('[保鲜技巧验收] 图鉴内容和随机去重验证通过')
})
test('署名与内容保存后能重新抽取，支持切回图鉴技巧',()=>{
 const entry=personalTip(' 小夏 ',' 分装后贴上日期。 ')
 const list=decodeTips(JSON.stringify([entry,null,{},7,{author:'',text:'空白署名'}]))
 assert.deepEqual(list,[{author:'小夏',text:'分装后贴上日期。'}])
 assert.deepEqual(drawTip(list,'',()=>0),entry)
 assert.notEqual(drawTip(list,entry.text,()=>0).text,entry.text)
 assert.ok('food' in drawTip(list,'',()=>.9))
 assert.equal(personalTip(' ','有效内容'),null)
 assert.equal(personalTip('小夏','\n'),null)
 assert.equal(personalTip('名'.repeat(maxName+1),'内容'),null)
 assert.equal(personalTip('小夏','字'.repeat(maxTip+1)),null)
})

test('旧版长便签保留原稿，新发布按 Unicode 字符计数',()=>{
 const text='🍋'.repeat(maxTip)
 assert.equal(personalTip('小夏',text).text,text)
 assert.equal(personalTip('小夏',text+'字'),null)
 const old={author:'小夏',text:'旧'.repeat(180)}
 assert.deepEqual(decodeTips(JSON.stringify([old])),[old])
})
