import {profileKey} from './localProfiles.ts'
// 分别保存静音标志和滑杆数值，静音再打开时不丢失原来的音量。
export const settingsKey='fridge-lab:audio:v2'
export const legacyKey='fridge-lab:audio:v1'
export const defaults={music:45,effects:75}
export type Channel=keyof typeof defaults
export type Mixer=Record<Channel,{volume:number,muted:boolean}>

export function readSettings(store:Pick<Storage,'getItem'>):Mixer{
  const oldMute=store.getItem(profileKey(legacyKey))==='off'
  let saved:Partial<Mixer>|null=null
  try{saved=JSON.parse(store.getItem(profileKey(settingsKey))??'null')}
  catch(e){console.warn('[声音] 设置损坏，使用默认值',e)}
  function channel(id:Channel){
    const data=saved?.[id]
    return {
      volume:data&&Number.isFinite(data.volume)?Math.max(0,Math.min(100,Math.round(data.volume))):defaults[id],
      muted:typeof data?.muted==='boolean'?data.muted:oldMute
    }
  }
  return {music:channel('music'),effects:channel('effects')}
}

export function level(settings:Mixer,id:Channel){
  return settings[id].muted?0:settings[id].volume/100
}
