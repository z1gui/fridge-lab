import test from 'node:test'
import assert from 'node:assert/strict'
import {defaultProfile,profiles,selectProfile,profileKey} from '../src/localProfiles.ts'
import {storageKey,emptyProgress,readProgress,record,saveProgress} from '../src/progress.ts'
import {libraryKey,saveFood,reloadLibrary,librarySnapshot} from '../src/catalogLibrary.ts'
import {draw,groceries} from '../src/challengeRules.ts'

// 用临时内存模拟本机已有的旧版存档，避免访问真实用户数据。
test('切换本地用户保留旧存档，独立保存通关、找茬、收藏和浏览',t=>{
 const values=new Map()
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:key=>values.get(key)??null,setItem:(key,v)=>values.set(key,v),
   get length(){return values.size},key:i=>[...values.keys()][i]
 }})
 t.after(()=>{delete globalThis.localStorage})
 const old=emptyProgress()
 old.best[0]=1
 values.set(storageKey,JSON.stringify(old))
 values.set(libraryKey,JSON.stringify({favorites:[9],recent:[10]}))
 assert.equal(readProgress().best[0],1)
 assert.deepEqual(librarySnapshot().favorites,[9])
 assert.equal(selectProfile(' '),false)
 assert.ok(selectProfile(' 小林 '))
 reloadLibrary()
 assert.deepEqual(librarySnapshot(),{favorites:[],recent:[]})
 assert.deepEqual(readProgress(),emptyProgress())
 const round=draw(0),placed=round.ids.map(id=>({id,z:groceries[id].allowed[0]}))
 const win=record(emptyProgress(),{round,placed,errors:0})
 assert.ok(saveProgress({...win,spotBest:2}))
 saveFood('favorite',3);saveFood('visit',4)
 assert.equal(readProgress().best[0],3)
 assert.equal(readProgress().drafts[0],null)
 assert.deepEqual(profiles(),[defaultProfile,'小林'])
 assert.ok(selectProfile(defaultProfile));reloadLibrary()
 assert.equal(profileKey(storageKey),storageKey)
 assert.deepEqual(readProgress(),old)
 assert.deepEqual(librarySnapshot(),{favorites:[9],recent:[10]})
 assert.ok(selectProfile('小林'));reloadLibrary()
 assert.deepEqual(librarySnapshot(),{favorites:[3],recent:[4]})
 assert.equal(readProgress().spotBest,2)
 console.info('[本地用户验收] 已验证旧记录兼容及独立存档')
})

import {authorHeaders} from '../src/localProfiles.ts'
import {readTemperatures,saveTemperatures,temperaturesKey} from '../src/temperatureSettings.ts'
import {readSettings,settingsKey} from '../src/audioSettings.ts'
import {readTips,storeTips} from '../src/freshTips.ts'

// 旧偏好与未上传技巧归默认用户。匿名编号应跨切换稳定，不含用户昵称。
test('温控、声音、私人便签和匿名发布编号按用户隔离',t=>{
 const values=new Map()
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)
 }})
 t.after(()=>{selectProfile(defaultProfile);delete globalThis.localStorage})
 selectProfile(defaultProfile)
 values.set(settingsKey,JSON.stringify({music:{volume:20,muted:true}}))
 values.set(temperaturesKey,'[8,-999,22]')
 assert.deepEqual(readTemperatures(),[8,-18,22])
 saveTemperatures([5,-20,26])
 const tips=[{author:'夏夏',text:'测试私人便签'}]
 storeTips(tips)
 assert.deepEqual(authorHeaders(),{})
 selectProfile('小林')
 assert.deepEqual(readTemperatures(),[3,-18,22])
 assert.equal(readSettings(localStorage).music.muted,false)
 assert.deepEqual(readTips(),[])
 const headers=authorHeaders()
 assert.match(headers['X-Fridge-Profile'],/^[a-f0-9]{32}$/)
 saveTemperatures([1,-14,21])
 selectProfile(defaultProfile)
 assert.equal(readSettings(localStorage).music.muted,true)
 assert.deepEqual(readTemperatures(),[5,-20,26])
 assert.deepEqual(readTips(),tips)
 selectProfile('小林')
 assert.deepEqual(authorHeaders(),headers)
 assert.deepEqual(readTemperatures(),[1,-14,21])
 console.info('[本地用户验收] 偏好与便签隔离通过')
})
