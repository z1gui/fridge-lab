import * as T from 'three'
import {finishFor,type Finish} from './agingProfiles.ts'

// 中期颜色、末期颜色、失水收缩、表面褶皱、特殊纹理。每侧只更新自己的进度。
type Look=[string,string,number,number,'mold'|'frost'|'bloom'|'wilt'|'stain']
const looks:Record<Exclude<Finish,'sealed'>,Look>={
 leaf:['#c4bc33','#80502c',.22,.023,'wilt'],
 broccoli:['#edd13a','#694324',0,0,'stain'],
 fruit:['#b27b39','#5d3321',.17,.035,'stain'],
 berry:['#b53838','#65232a',.23,.032,'mold'],
 root:['#ac7948','#5c3729',.14,.041,'stain'],
 mushroom:['#ba8a56','#503628',.27,.028,'stain'],
 meal:['#cf9c64','#81603d',.05,.009,'mold'],
 meat:['#b17262','#604338',.045,.007,'stain'],
 fish:['#9ca198','#565952',.035,.005,'stain'],
 sauce:['#a15a36','#512d24',0,0,'stain'],
 chocolate:['#ab927e','#f8edda',0,0,'bloom'],
 frost:['#a9cfea','#efffff',0,0,'frost']
}

// 32³ 的单通道噪声只分配一次。硬件三线性插值，斑点跟随模型转动，不用逐帧绘制贴图。
let noise:T.Data3DTexture|undefined
function grain(){
 if(noise)return noise
 const data=new Uint8Array(32**3)
 let state=923
 for(let i=0;i<data.length;i++){
   state=(Math.imul(1664525,state)+1013904223)>>>0
   data[i]=state>>>24
 }
 const map=new T.Data3DTexture(data,32,32,32)
 map.format=T.RedFormat
 map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return noise=map
}

// 使用整件食材的静止坐标。叶脉、叶面、籽粒即使分属不同网格也会同步弯曲。
const shared=`
uniform float uAge;
uniform vec4 uShape;
uniform float uSeed;
varying vec3 foodPoint;
`
const move=`
foodPoint=(uLocal*vec4(position,1.)).xyz;
if(uAge>0. && uShape.x>0.){
 vec3 p=foodPoint;
 float h=max(0.,p.y-uShape.w);
 float crease=sin(29.*p.y+3.*sin(9.*p.x))*sin(24.*p.z+3.*cos(11.*p.x));
 float dry=uAge*(.35+.65*uAge);
 vec3 shift=-vec3(p.x*.63,h,p.z*.63)*dry*uShape.x;
 shift+=dry*crease*uShape.y*vec3(sin(8.*p.x),.42,sin(8.*p.z));
 if(uShape.z==1.){
   float tip=smoothstep(.14,.92,h);
   shift.xz=p.xz*tip*dry*.47;
   shift.x+=h*h*.14*dry;
   shift.y-=dry*tip*(.12+.48*length(p.xz));
 }
 transformed+=uBack*shift;
}
`
const discolor=`
if(uAge>0.){
 vec3 p=foodPoint+vec3(uSeed,.22,.51);
 float patchy=texture(uGrain,p*.24).r;
 float fine=texture(uGrain,p*1.2).r;
 float speck=texture(uGrain,p*4.9).r;
 float field=.83*patchy+.14*fine+.03*speck;
 float t=clamp(uAge*(.62+.78*field),0.,1.);
 vec3 base=diffuseColor.rgb;
 vec3 aged=mix(base,uMid,t*.51);
 aged=mix(aged,uLate,smoothstep(.4,1.,t)*.78);
 if(uShape.z==1.){
   float dry=clamp(t*(.63+.68*foodPoint.y),0.,1.);
   aged=mix(base,uMid,smoothstep(.04,.73,dry)*.88);
   aged=mix(aged,uLate,smoothstep(.59,1.,dry));
 }
 if(uShape.z==2. || uShape.z==3.){
   float ice=smoothstep(.77,.93,field+.54*uAge);
   aged=mix(base,uMid,t*.39);
   aged=mix(aged,uLate,ice*(.58+.42*speck)*smoothstep(.08,.64,uAge));
 }else{
   float bruise=smoothstep(.82,.98,field+.36*uAge)*smoothstep(.22,.82,uAge);
   aged=mix(aged,uLate*.46,.84*bruise);
   if(uShape.z==4. && uAge>.65){
     float late=smoothstep(.65,1.,uAge);
     float colony=field+.278*late+.034*(speck-.5);
     float edge=smoothstep(.846,.91,colony)*late;
     vec3 mold=mix(vec3(.91,.95,.72),vec3(.073,.24,.165),smoothstep(.9,.99,colony));
     aged=mix(aged,mold*(.73+.48*speck),edge);
   }
 }
 diffuseColor.rgb=aged*(1.+(fine-.5)*.29*t);
}
`

export function ageModel(copy:T.Group,id:number,side=0){
 const finish=finishFor(id)
 const updates:Array<(t:number)=>void>=[]
 const materials:T.Material[]=[]
 // 同一视口的左右模型各自裁切，放大时不会跨入另一组。
 const planes=side?[new T.Plane(new T.Vector3(side,0,0),-.019)]:null
 const progress={value:0}
 const yellow=new T.Color('#edc937'),stain=new T.Color('#744428')
 copy.updateWorldMatrix(true,true)
 const inverse=copy.matrixWorld.clone().invert()
 copy.traverse(m=>{
   if(!m.visible)return
   const pos=m.position.clone(),size=m.scale.clone()
   if(id===3&&m instanceof T.Group&&m!==copy){
     updates.push(t=>m.scale.set(size.x*(1+t*.12),size.y*(1-t*.38),size.z))
   }
   if(!(m instanceof T.Mesh)||!m.material.visible)return
   const mat=m.material.clone()
   materials.push(mat);m.material=mat
   mat.clippingPlanes=planes
   if(!(mat instanceof T.MeshStandardMaterial)||mat.transparent)return
   mat.emissive.setHex(0)
   const base=mat.color.clone(),hex=base.getHexString()
   if(finish==='sealed')return
   // 西兰花保留分枝骨架的独立下垂，避免花球与梗分离。
   if(id===3){
     const bud=hex==='449632'
     const seed=(Math.sin(pos.x*61+pos.z*29)+1)*.5
     updates.push(t=>{
       const k=Math.min(1,t*(.72+seed*.34))
       mat.color.copy(base).lerp(yellow,Math.min(1,k*1.35)).lerp(stain,T.MathUtils.smoothstep(k,.55,1))
       if(bud){
         m.position.set(pos.x*(1+t*.12),pos.y-(pos.y-.235)*t*.38-seed*t*.045,pos.z*(1+t*.08))
         m.scale.copy(size).multiplyScalar(1-.24*t)
       }
     })
     return
   }
   // 盒、标签、木棒不参与变化。透明容器内的内容物只改色，不改变瓶身尺寸。
   if(!m.userData.edible&&!(id===2&&hex==='fa3923')&&!(id===16&&hex!=='eba55d'))return
   const [mid,late,shrink,wrinkle,pattern]=looks[finish]
   const local=inverse.clone().multiply(m.matrixWorld)
   const back=new T.Matrix3().setFromMatrix4(local).invert()
   const floor=id===2?.18:['meal','meat','fish'].includes(finish)?.122:0
   const shape=new T.Vector4(shrink,wrinkle,{stain:0,wilt:1,frost:2,bloom:3,mold:4}[pattern],floor)
   const roughness=mat.roughness
   updates.push(t=>{mat.roughness=roughness+(.95-roughness)*t})
   mat.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,{
       uAge:progress,uLocal:{value:local},uBack:{value:back},uShape:{value:shape},
       uSeed:{value:(id*.618)%1},uGrain:{value:grain()},
       uMid:{value:new T.Color(mid)},uLate:{value:new T.Color(late)}
     })
     shader.vertexShader=shared+'uniform mat4 uLocal; uniform mat3 uBack;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+move)
     shader.fragmentShader=shared+'uniform highp sampler3D uGrain; uniform vec3 uMid; uniform vec3 uLate;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+discolor)
   }
 })
 console.debug('[时间实验] 初始化外观',id,finish,materials.length)
 let last=-1
 return {apply:(age:number)=>{
   const t=T.MathUtils.clamp(age,0,1)
   if(last===t)return
   last=progress.value=t
   updates.forEach(fn=>fn(t))
 },dispose:()=>materials.forEach(m=>m.dispose())}
}
