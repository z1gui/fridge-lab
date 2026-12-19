// 原创配乐《冰箱野餐》。以 24 kHz 合成单声道 PCM，浏览器自动重采样。
export const sampleRate=24000
export type Cue='open'|'close'|'pick'|'correct'|'retry'|'star'|'finale'|'tap'|'up'|'down'|'on'
const tau=Math.PI*2
const hz=(m:number)=>440*2**((m-69)/12)

function track(seconds:number){
  const data=new Float32Array(Math.round(sampleRate*seconds))
  // 短起音、指数衰减和末端淡出，曲尾余音回绕到开头，消除循环接缝。
  function tone(at:number,from:number,duration:number,gain:number,to=from,harmonic=.19,decay=4.1){
    const offset=Math.round(at*sampleRate),length=Math.round(duration*sampleRate)
    let phase=0
    for(let j=0;j<length;j++){
      const u=j/length
      phase+=tau*(to+(from-to)*(1-u)**3)/sampleRate
      const env=Math.min(1,j/110,(length-1-j)/310)*Math.exp(-decay*u)
      data[(offset+j)%data.length]+=gain*env*(Math.sin(phase)+harmonic*Math.sin(phase*2)+.055*Math.sin(3*phase))
    }
  }
  function bell(at:number,n:number,length:number,vol:number){
    tone(at,hz(n),length,vol)
    tone(at,hz(n)*3.01,length*.55,vol*.12)
    tone(at+.023,hz(n)*1.004,length*.83,vol*.28)
  }
  // 固定种子的噪声用于沙锤和门封气流。
  let seed=463
  function air(at:number,length:number,gain:number,soft=false){
    let prev=0
    const start=Math.round(at*sampleRate),count=Math.round(length*sampleRate)
    for(let j=0;j<count;j++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      const v=seed/2147483648-1
      const f=soft?prev*.92+v*.08:v-prev
      prev=soft?f:v
      data[(start+j)%data.length]+=gain*f*Math.sin(Math.PI*j/count)**2
    }
  }
  return {data,tone,bell,air}
}

export function music(){
  const beat=60/106
  const {data,bell,tone,air}=track(64*beat)
  // 每小节依次是低音、拨弦和弦、八分音符旋律。0 为休止符。
  const bars:[number,number[],number[]][]=[
    [48,[60,64,67,71],[76,0,79,0,81,79,0,76]],
    [45,[60,64,67,69],[72,0,0,74,76,0,0,0]],
    [41,[57,60,64,67],[69,0,72,0,76,74,72,0]],
    [43,[59,62,65,69],[71,0,74,0,0,0,67,0]],
    [48,[60,64,67,71],[76,0,79,0,81,79,0,83]],
    [45,[60,64,67,69],[81,0,76,0,72,0,0,0]],
    [50,[60,62,65,69],[74,0,0,76,77,0,76,72]],
    [43,[59,62,65,69],[74,0,0,0,0,0,0,0]],
    [41,[57,60,64,67],[72,0,76,0,77,0,76,0]],
    [40,[55,59,62,64],[71,0,0,72,74,0,71,0]],
    [50,[57,60,62,65],[69,0,72,0,74,0,77,0]],
    [43,[59,62,65,69],[79,0,0,0,74,0,0,0]],
    [48,[60,64,67,71],[76,0,79,0,81,79,76,0]],
    [45,[60,64,67,69],[72,0,0,74,76,0,0,72]],
    [50,[57,60,62,65],[74,0,77,0,76,0,72,0]],
    [43,[59,62,65,69],[71,0,74,0,67,0,0,0]]
  ]
  bars.forEach(([root,chord,melody],bar)=>{
    const t=bar*beat*4
    for(const k of [0,2]){
      const bass=hz(root+(k===2?7:0))
      tone(t+k*beat,bass,.63,.16,bass,.34)
      tone(t+k*beat,128,.14,.095,61)
      chord.forEach((n,j)=>tone(t+(k+.57)*beat+j*.013,hz(n),.318,.043))
      air(t+(k+1)*beat,.082,.034)
    }
    melody.forEach((n,k)=>{
      const at=t+(Math.floor(k/2)+(k%2?.56:0))*beat
      if(n)bell(at,n,.48,k%2?.072:.102)
      if(k%2)air(at,.058,.017)
    })
  })
  return data
}

export function effect(name:Cue){
  const {data,bell,tone,air}=track(name==='finale'?3.45:name==='star'?.72:.62)
  switch(name){
    case 'open':
      tone(0,158,.14,.28,334);air(.03,.32,.32,true);tone(.09,335,.29,.098,688);break
    case 'close':
      air(0,.22,.29,true);tone(.18,153,.245,.38,66);tone(.206,650,.064,.12,320);break
    case 'pick':tone(0,410,.132,.22,886);bell(.054,84,.19,.064);break
    case 'correct':bell(0,72,.27,.18);bell(.078,76,.28,.175);bell(.164,79,.41,.18);break
    case 'retry':tone(0,392,.18,.19,294);tone(.15,294,.29,.19,186,.29);break
    case 'star':bell(0,84,.55,.195);bell(.048,91,.55,.092);break
    case 'finale':
      // 四拍号角动机，随后以明亮的大六和弦和烟花收尾。
      ;[60,64,67,72,0,72,74,76,0,79,0,76,79,84].forEach((n,i)=>{
        if(n)bell(i*.142,n,i===13?1.4:.45,.185)
      })
      ;[48,53,55,60].forEach((n,i)=>tone(i*.568,hz(n),.74,.18,hz(n),.43))
      ;[60,64,67,69,72].forEach((n,i)=>bell(1.86+i*.032,n,1.32,.091))
      for(const t of [.08,.79,1.84,2.39]){tone(t,124,.21,.132,55);air(t,.37,.24,true)}
      break
    case 'tap':tone(0,615,.068,.115,434);break
    case 'up':tone(0,555,.12,.144,740);break
    case 'down':tone(0,555,.12,.144,390);break
    case 'on':bell(0,76,.29,.16);bell(.106,81,.41,.17);break
  }
  return data
}
