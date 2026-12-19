import test from 'node:test'
import assert from 'node:assert/strict'
import {music,effect,sampleRate} from '../src/score.ts'

// 验证合成信号强度、循环边界、每种音效的独立波形。
test('配乐和交互音效没有静音或削波',()=>{
  const pcm=music()
  assert.ok(pcm.length/sampleRate>36)
  assert.ok(Math.abs(pcm[0]-pcm.at(-1))<.001)
  const signals=[pcm,...['open','close','pick','correct','retry','star','finale','tap','up','down','on'].map(effect)]
  const peaks=new Set()
  for(const samples of signals){
    const peak=samples.reduce((p,x)=>Math.max(p,Math.abs(x)),0)
    assert.ok(peak>.03&&peak<1)
    peaks.add(peak)
  }
  assert.equal(peaks.size,signals.length)
  console.info('[测试] 通过配乐及 11 种交互音效信号检测')
})

import {readSettings,level,settingsKey,legacyKey} from '../src/audioSettings.ts'
test('迁移旧静音设置，独立音量、静音和越界值处理',()=>{
  const storage=new Map([[legacyKey,'off']])
  const read=()=>readSettings({getItem:key=>storage.get(key)??null})
  assert.equal(level(read(),'music'),0)
  assert.equal(level(read(),'effects'),0)
  storage.set(settingsKey,JSON.stringify({music:{volume:29,muted:false},effects:{volume:84,muted:true}}))
  assert.equal(level(read(),'music'),.29)
  assert.equal(level(read(),'effects'),0)
  assert.equal(read().effects.volume,84)
  storage.set(settingsKey,JSON.stringify({music:{volume:-5},effects:{volume:135}}))
  assert.equal(read().music.volume,0)
  assert.equal(read().effects.volume,100)
  console.info('[测试] 音量与旧版偏好迁移通过')
})
