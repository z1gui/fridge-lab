import {produce} from './produceModels'
import {meal} from './mealModels'
import {pack,chocolate} from './packageModels'
import {Parts,detailedFood,tomatoTop,tintSkin} from './foodModels'
import {extras} from './catalog'
import {doorFace} from './Personality'
// 奶油色珐琅、浅蓝内胆和半透明搁板
const inox='#82b9ef',rim='#c7e1ff'
const clear=new T.MeshStandardMaterial({color:'#80ceff',opacity:.25,transparent:true,depthWrite:false})
function organic(i:number,..._args:number[]){return ['#dc4641','#449632','#fa3923','#ffbf7d'][i]}
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// 坐标以箱体中心为原点，前方为 +Z。相同形状复用几何体。
const shapes=new Map<string,T.BufferGeometry>()
let shadeTexture:T.CanvasTexture|undefined
function geometry(key:string,create:()=>T.BufferGeometry){
  if(!shapes.has(key)) shapes.set(key,create())
  return shapes.get(key)!
}
type Paint=string|T.Material
function group(p:T.Object3D,x=0,y=0,z=0){
  const g=new T.Group();p.add(g);g.position.set(x,y,z);return g
}
function mesh(p:T.Object3D,geo:T.BufferGeometry,c:Paint,x:number,y:number,z:number){
  const m=new T.Mesh(geo,typeof c==='string'?new T.MeshStandardMaterial({color:c,roughness:.38}):c)
  m.castShadow=m.receiveShadow=!!m.material.visible&&!m.material.transparent&&m.material instanceof T.MeshStandardMaterial
  m.position.set(x,y,z);p.add(m);return m
}
function box(p:T.Object3D,w:number,h:number,d:number,c:Paint,x:number,y:number,z:number,r=.035){
  return mesh(p,geometry([w,h,d,r].join(),()=>new RoundedBoxGeometry(w,h,d,2,r)),c,x,y,z)
}
function ball(p:T.Object3D,a:number,b:number,d:number,c:Paint,x:number,y:number,z:number){
  const m=mesh(p,geometry('sphere',()=>new T.SphereGeometry(1,24,18)),c,x,y,z);m.scale.set(a,b,d);return m
}
function tube(p:T.Object3D,a:number,b:number,h:number,c:Paint,x:number,y:number,z:number){
  return mesh(p,geometry('c'+[a,b,h].join(),()=>new T.CylinderGeometry(a,b,h,32)),c,x,y,z)
}
// 柔和接触阴影避免物品看起来悬空
function shadowMap(){
  if(shadeTexture)return shadeTexture
  const c=document.createElement('canvas'); c.width=c.height=128
  const ctx=c.getContext('2d')!,g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#163d84');g.addColorStop(.48,'#194d97aa');g.addColorStop(1,'#194d9700')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  return shadeTexture=new T.CanvasTexture(c)
}
function shade(p:T.Object3D,w:number,d:number,x:number,y:number,z:number,opacity=.42){
  const m=mesh(p,geometry('shadow'+[w,d],()=>new T.PlaneGeometry(w,d)),new T.MeshBasicMaterial({map:shadowMap(),transparent:true,opacity,depthWrite:false}),x,y,z)
  m.rotation.x=-Math.PI/2;m.raycast=()=>{}
}
// 冰箱面板文字独立于食材包装。
function label(p:T.Object3D,t:string,w:number,h:number,x:number,y:number,z:number,color='#275da3'){
  const c=document.createElement('canvas');c.width=512;c.height=128
  const ctx=c.getContext('2d')!;ctx.fillStyle=color;ctx.textAlign='center';ctx.font='bold 100px Arial';ctx.fillText(t,256,100,510)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  return mesh(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true}),x,y,z)
}
// 保留编号与占位组，只有真正上架、查看或请求缩略图时才创建几何与纹理。
const pending=new WeakMap<T.Group,()=>void>()
export function prepareFood(g:T.Group){
 const create=pending.get(g)
 if(create){
   create()
   pending.delete(g)
 }
 return g
}
const white='#f5fcff',edge=rim
const glass=clear
export function build(){
  const root=new T.Group(),eyes=doorFace()
  root.rotation.y=.235
  const foods:T.Group[]=[],doors:T.Group[]=[]
  // 绝热层、内胆、搁板及背板通风口
  box(root,3.34,6.04,.32,'#bcdcf7',0,0,-.95,.15)
  for(const s of [-1,1]){
    box(root,.22,6.04,2.15,white,s*1.56,0,0,.04)
    box(root,.18,6.035,2.17,inox,s*1.604,0,0,.088)
    box(root,.13,6.02,.035,rim,s*1.611,0,1.079)
    box(root,.04,5.86,.025,'#51524e',s*1.581,0,1.101)
    for(const y of [1.5,.31,-1.94])box(root,.1,.105,1.59,white,s*1.416,y-.078,.05)
    box(root,3.29,.22,2.12,white,0,s*2.91,0,.04)
    box(root,.28,.14,1.6,'#354960',s*1.29,-3.05,0)
    box(root,.06,3.64,.07,new T.MeshBasicMaterial({color:'#ffffff'}),s*1.444,.95,.81)
  }
  // 内胆拐角遮蔽与层架底部的渐变阴影
  const ao=document.createElement('canvas');ao.width=512;ao.height=256
  const ctx=ao.getContext('2d')!
  ctx.fillStyle='#26323c'
  ctx.fillRect(0,0,512,256)
  ctx.globalCompositeOperation='destination-out'
  ctx.shadowBlur=48;ctx.shadowColor='#000'
  ctx.fillRect(14,14,484,232)
  ctx.globalCompositeOperation='source-over'
  const top=ctx.createLinearGradient(0,0,0,256)
  top.addColorStop(0,'#1b2835cc');top.addColorStop(.42,'#34404c11');top.addColorStop(.8,'#34404c00');top.addColorStop(1,'#14212499')
  ctx.fillStyle=top;ctx.shadowBlur=0;ctx.fillRect(0,0,512,256)
  const shadows=new T.MeshBasicMaterial({map:new T.CanvasTexture(ao),transparent:true,depthWrite:false,opacity:.78})
  for(const [y,h] of [[2.15,1.3],[.905,1.19],[-.302,1.224],[-1.52,.836]]){
    mesh(root,new T.PlaneGeometry(2.91,h),shadows,0,y,-.785)
    for(const s of [-1,1]){
      const side=mesh(root,new T.PlaneGeometry(1.8,h),shadows,s*1.447,y,.115)
      side.rotation.y=-s*Math.PI/2
    }
  }
  for(let i=-6;i<=6;i++)box(root,.063,.19,.045,'#718fa9',i*.125,2.49,-.773)
  box(root,1.45,.045,.42,new T.MeshBasicMaterial({color:'white'}),0,2.785,.1)
  for(const y of [1.45,.26,-1.133]){
    box(root,2.59,.025,.054,new T.MeshBasicMaterial({color:'#edfbff'}),0,y,.94)
  }
  box(root,3.1,.19,2,white,0,-1.01,.07)
  for(const y of [1.5,.31,-1.94]){
    box(root,2.94,.075,1.75,'#a9b9b9',0,y,.12)
    box(root,2.94,.092,.11,rim,0,y,1)
    box(root,2.86,.02,.01,'#82a1b7',0,y-.032,1.058)
  }
  shade(root,7.8,5.6,.7,-3.13,-.3,.86)
  box(root,3.22,.115,1.82,'#3968ab',0,-3.054,.02)
  for(let i=-12;i<=12;i++)box(root,.051,.073,.04,'#5782ac',i*.12,-3.055,.936)
  shade(root,5,3.2,0,-3.126,.1,.76)
  // 两扇门的旋转轴均在右边缘，门架与门一起运动
  for(const [i,y,h] of [[0,1.018,3.996],[1,-2.03,1.946]]){
    const door=group(root,1.64,y,1.2);doors.push(door);door.userData.action='door'+i
    const face=group(door,-1.64)
    box(face,3.405,h-.012,.48,'#fff8e3',0,0,.102,.219)
    box(face,3.17,h-.16,.062,'#343637',0,0,-.119)
    box(face,3.09,h-.22,.088,white,0,0,-.14,.042)
    for(const sign of [-1,1]){
      box(face,.055,h-.12,.048,'#444747',sign*1.58,0,-.17)
      box(face,.115,h-.49,.16,white,sign*1.39,0,-.243)
    }
    box(face,2.8,h-.51,.053,'#d6eafa',0,0,-.2)
    for(const yy of i?[0]:[1,.01,-1.04]){
      box(face,2.66,.077,.48,white,0,yy-.28,-.455)
      box(face,2.65,.36,.045,glass,0,yy-.07,-.668).raycast=()=>{}
      box(face,2.67,.038,.054,edge,0,yy+.11,-.669)
      for(const s of [-1,1])box(face,.07,.41,.5,white,s*1.31,yy-.097,-.45)
    }
    // 复古手柄、贴纸和立体磁吸装饰随门绕铰链运动
    const hy=i?.48:-1.43
    for(const x of [-1.34,-.37])box(face,.19,.2,.22,'#385eac',x,hy,.391,.075)
    box(face,1.25,.17,.2,'#407ff2',-.855,hy,.549,.082)
    if(!i){
      label(face,'Fridge Lab',1.28,.267,0,1.50,.348,'#2350af')
      box(face,1.22,.41,.064,'#183962',0,.985,.346,.03)
      label(face,'03°',.67,.244,-.272,.99,.381,'#a3f4ff').name='display'
      label(face,'-18°',.71,.244,.26,.99,.381,'#a3f4ff').name='freeze'
      // 表情贴在珐琅面上，随门轴一起转动。
      mesh(face,new T.PlaneGeometry(2.04,.918),new T.MeshBasicMaterial({map:eyes,transparent:true,depthWrite:false}),0,.27,.36).name='eyes'
      const note=group(face,.876,-.732,.38);note.scale.setScalar(.84);note.rotation.z=-.158
      // 便签、图钉和文字共用点击目标，优先于后面的冷藏门。
      note.name='freshNote';note.userData.action='tips'
      box(note,1.02,1.01,.034,'#ffe16a',0,0,0,.014)
      label(note,'Stay',.57,.244,0,.108,.02,'#174a92')
      label(note,'Fresh!',.785,.26,0,-.147,.02,'#174a92')
      ball(note,.116,.116,.085,'#ff5534',0,.435,.051)
      const flower=group(face,-1.17,-.436,.388);flower.scale.setScalar(.79)
      for(let j=0;j<7;j++)ball(flower,.151,.151,.068,'#ff8558',.248*Math.sin(j*.898),.248*Math.cos(j*.898),0)
      ball(flower,.202,.202,.088,'#ffdb39',0,0,.058)
      for(const x of [-.068,.068])ball(flower,.018,.036,.015,'#42274a',x,.04,.145)
      mesh(flower,new T.TorusGeometry(.067,.013,8,20,Math.PI),'#42274a',0,-.021,.144).rotation.z=Math.PI
      const fruit=group(face,-.47,-.807,.4);fruit.rotation.z=.27
      for(const x of [-.136,.136]){
        ball(fruit,.145,.15,.088,'#f62638',x,0,0)
        tube(fruit,.017,.017,.34,'#33813b',x/2,.197,0).rotation.z=x*3
      }
      ball(fruit,.152,.054,.03,'#69ba38',.135,.34,.021).rotation.z=-.33
    }else{
      const flake=group(face,.83,-.08,.373)
      for(let j=0;j<6;j++){
        const arm=group(flake);arm.rotation.z=j*Math.PI/3
        box(arm,.07,.4,.066,'#58adff',0,.195,0)
        for(const d of [-1,1])box(arm,.06,.177,.061,'#58adff',d*.054,.263,0).rotation.z=-d*.72
      }
    }
    const light=new T.PointLight('#d5ecff',2,4.6);light.position.set(-.32,y+.89,2.19);root.add(light);door.userData.light=light
  }
  function item(x:number,y:number,z:number,w:number,h:number,d:number){
    const g=group(root,x,y,z);g.userData.action='food'+foods.length;foods.push(g)
    shade(g,w*1.37,d*1.52,0,.014,0,.82)
    // 透明命中盒扩大细小物件的点击范围
    box(g,w,h,d,new T.MeshBasicMaterial({visible:false}),0,h/2,0)
    return g
  }
  const milk=item(-1.06,1.54,.52,.59,1.13,.53)
  pack(milk,{name:'鲜牛奶',color:'#3398ed',shape:'milk',group:0,hidden:true})
  const shell=organic(3,.66,.003)
  const skin=organic(2,.285,.002)
  const buds=organic(1,.84,.025)
  // 透明顶盖保留密封盒轮廓，避开食材正上方的实色遮挡。
  const lid=new T.MeshStandardMaterial({color:'#a9d9fa',transparent:true,opacity:.16,depthWrite:false,roughness:.22})
  function seal(g:T.Group,w:number,d:number,y:number,c:string,base=.123){
    // 接触阴影留在盒内，随展台一起旋转；货架下的投影仍只在冰箱显示。
    const shadow=g.children[0].clone() as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
    shadow.geometry=geometry('tray-shadow'+[w,d],()=>new T.PlaneGeometry(w*.98,d*.96).rotateX(-Math.PI/2)) as T.PlaneGeometry
    shadow.rotation.set(0,0,0);shadow.position.y=base
    shadow.material=shadow.material.clone()
    shadow.material.opacity=.43
    g.add(shadow)
    // 细边统一合成一个物体，圆角盒仅保留一层倒角。
    mesh(g,geometry('lid'+[w,d],()=>new RoundedBoxGeometry(w,.027,d,1,.012)),lid,0,y,0)
    const rim=geometry('seal'+[w,d],()=>mergeGeometries([-1,1].flatMap(sign=>[
      new T.BoxGeometry(w,.03,.028).translate(0,0,sign*(d-.028)/2),
      new T.BoxGeometry(.028,.03,d-.056).translate(sign*(w-.028)/2,0,0)
    ])))
    mesh(g,rim,c,0,base,0)
  }
  const eggs=item(.684,1.54,.47,1.46,.65,.89)
  box(eggs,1.41,.213,.89,'#bea17b',0,.118,0,.09)
  for(let i=0;i<6;i++){
    const x=(i%3-1)*.445,z=i<3?-.207:.207
    tube(eggs,.219,.16,.223,'#d9bc94',x,.17,z)
    const egg=ball(eggs,.19,.265+i*.003,.19,shell,x,.364,z)
    ;(egg.material as T.MeshStandardMaterial).roughness=.73
    egg.rotation.z=Math.sin(i*7)*.15
    egg.geometry=geometry('egg',()=>{
      const g=new T.SphereGeometry(1,24,18),v=g.attributes.position
      for(let j=0;j<v.count;j++){
        const f=1-.16*v.getY(j);v.setX(j,v.getX(j)*f);v.setZ(j,v.getZ(j)*f)
      }
      g.computeVertexNormals();return g
    })
  }
  // 纸浆盒前沿和蛋壳斑点。
  const carton=new Parts()
  carton.block([0,.178,.434],[1.366,.075,.044],'#efc890')
  for(let i=0;i<6;i++)for(let j=0;j<13;j++){
    const a=j*2.4,t=.12+j*.061,r=.19*(1-.16*t)*Math.sqrt(1-t*t)
    carton.oval([(i%3-1)*.445+r*Math.cos(a),.364+.27*t,(i<3?-.207:.207)+r*Math.sin(a)],[.007,.009,.007],'#bd7645',0,.65,6)
  }
  carton.finish(eggs,false)
  const tomatoes=item(-.73,.35,.49,1.2,.83,.83)
  tube(tomatoes,.599,.425,.316,'#f8f4e8',0,.169,0)
  for(const [x,y,z] of [[0,.5,-.19],[-.252,.401,.14],[.236,.42,.154]]){
    const fruit=ball(tomatoes,.284,.252,.278,skin,x,y,z)
    fruit.rotation.y=x*5
    fruit.geometry=geometry('fruit',()=>{
      const g=new T.SphereGeometry(1,64,40),v=g.attributes.position
      for(let j=0;j<v.count;j++){
        const h=v.getY(j),a=Math.atan2(v.getX(j),v.getZ(j))
        const f=1+.072*Math.sin(a*6)*(.45+h*h)
        v.setXYZ(j,v.getX(j)*f,h-.255*h**15,v.getZ(j)*f)
      }
      g.computeVertexNormals();return g
    })
    tintSkin(fruit)
    tomatoTop(tomatoes,x,y+.197,z,.203)
  }
  const veg=item(.712,.35,.5,1.17,1,.88)
  // 分叉花梗与不规则花球，避免整齐球阵
  tube(veg,.162,.143,.45,'#95ba48',0,.222,0)
  for(let i=0;i<7;i++){
    const stem=group(veg);stem.rotation.y=i*2*Math.PI/7
    tube(stem,.046,.018,.36,'#accf59',0,.212,.136).rotation.x=.136
    ball(stem,.07,.175,.032,'#79b43b',0,.331,.204).rotation.x=.64
  }
  for(let i=0;i<30;i++){
    const a=i*2.4,r=.435*Math.sqrt(i/30),x=r*Math.cos(a),z=r*Math.sin(a),y=.794-r*r*1.64+.04*Math.sin(i*41)
    const branch=group(veg,0,.235,0);branch.rotation.y=-a
    const len=Math.hypot(r,y-.235)
    tube(branch,.052,.077,len,'#67912e',r/2,(y-.235)/2,0).rotation.z=-Math.atan2(r,y-.235)
    const head=ball(veg,.158,.152,.164,buds,x,y,z)
    head.rotation.set(.15*Math.sin(i),i,.11*Math.sin(a))
    head.geometry=geometry('buds',()=>{
      const g=new T.SphereGeometry(1,40,32),v=g.attributes.position
      for(let j=0;j<v.count;j++){
        const x=v.getX(j),y=v.getY(j),z=v.getZ(j)
        const k=1+.092*Math.sin(x*9+y*6)*Math.cos(z*8)+.051*Math.sin(z*24+x*23)*Math.cos(y*27-x*4)
        v.setXYZ(j,k*x,k*y,k*z)
      }
      g.computeVertexNormals();return g
    })
    tintSkin(head,true)
  }
  const steak=item(-.54,-.912,.4,2.18,.81,1.04)
  box(steak,2.06,.105,1.02,white,0,.065,0)
  detailedFood(steak,'鲜牛肉')
  steak.children.at(-1)!.scale.set(2.04,1.09,1.55)
  box(steak,2.09,.544,1.05,lid,0,.35,0)
  seal(steak,2.14,1.09,.63,'#35b5bc')
  const ice=item(-.49,-1.9,.4,2,.82,1)
  box(ice,2,.124,1,white,0,.07,0)
  detailedFood(ice,'速冻水饺')
  box(ice,2.06,.46,1.02,lid,0,.318,0)
  seal(ice,2.12,1.06,.56,'#73acfb',.136)
  box(root,2.82,.34,.035,glass,0,-2.6,.974)

  // 每件食材的命中盒和父级一起缩放，不改变标签索引
  steak.userData.base=.76;ice.userData.base=.82
  const yogurt=item(-.376,1.54,.5,.63,.83,.59)
  pack(yogurt,{shape:'cup',name:'酸奶',color:'#9664db',group:0,hidden:true})
  const fish=item(.865,-.912,.4,1.014,.8,.82)
  box(fish,.98,.09,.76,white,0,.06,0)
  const salmon=new Parts()
  for(let j=0;j<3;j++){
    const y=.176+j*.139
    salmon.block([0,y,0],[.838,.14,.595],'#ff774b',.045)
    for(let i=-3;i<=3;i++){
      const x=i*.107
      salmon.line([[x-.035,y-.046,.296],[x+.023,y,.301],[x+.044,y+.054,.296]],.011,'#ffe2bd')
      if(j===2)salmon.line([[x+.036,y+.07,.267],[x-.036,y+.073,0],[x+.036,y+.07,-.267]],.013,'#ffe2bd')
    }
  }
  salmon.finish(fish)
  box(fish,1,.5,.795,lid,0,.346,0)
  seal(fish,1.046,.846,.61,'#4c9fc1',.108)
  const cream=item(.86,-1.9,.48,.81,.78,.79)
  pack(cream,{shape:'cup',name:'冰淇淋',color:'#f2769d',group:3,hidden:true});cream.userData.base=1.24
  const peas=item(-.78,-2.793,.457,1.1,.744,.79)
  const peaBag=group(peas)
  pack(peaBag,{shape:'bag',name:'冷冻豌豆',color:'#50b959',group:3,hidden:true})
  peaBag.scale.set(1.45,.8,1.21)
  const corn=item(.59,-2.793,.36,1.28,.69,.72)
  pending.set(corn,()=>{detailedFood(corn,'冷冻玉米')})
  // 门架局部坐标，开合时食材随门移动
  function rack(i:number,x:number,y:number,h:number){
    const g=item(x,y,-.44,.61,h,.42)
    doors[i].children[0].add(g);g.rotation.y=Math.PI
    g.userData.rack=true
    return g
  }
  const jam=rack(0,.59,.76,.604),pickle=rack(0,-.545,.76,.604)
  const juice=rack(0,.56,-.228,.81),sauce=rack(0,-.55,-.228,.81)
  for(const d of [-1,1]){
    pack(group(jam,.268*d),{shape:'jar',name:'草莓果酱',color:'#d92e58',group:2})
    pack(group(pickle,.268*d),{shape:'jar',name:'腌黄瓜',color:'#70a43d',group:2})
    pack(group(juice,.25*d),{shape:'bottle',name:'橙汁',color:'#ffa414',group:2})
    pack(group(sauce,.25*d),{shape:'bottle',name:'番茄酱',color:'#e8351e',group:2})
  }
  const soda=rack(0,0,-1.278,.738)
  for(let j=-2;j<=2;j++)pack(group(soda,j*.481),{shape:'can',name:'气泡水',group:2,hidden:true,color:['#39bad2','#ff897a','#54c586','#ffae32','#448df7'][j+2]})
  const pops=rack(1,0,-.24,.829)
  for(let j=-2;j<=2;j++){
    const x=j*.478
    box(pops,.103,.27,.069,'#eba55d',x,.145,0)
    box(pops,.386,.574,.24,['#f8891d','#f34060','#94d43a','#fbc955','#af68dd'][j+2],x,.488,0,.118)
    const stripe=new Parts()
    for(const y of [.374,.559])stripe.block([x,y,0],[.387,.046,.244],'#fff2be',.022,0,.143)
    stripe.finish(pops,false)
    box(pops,.034,.26,.027,'#ffffff',x-.104,.52,.112,.018)
  }
  // 扩展食材初始只保留空组。构建完成后测量可见尺寸，兼容拖放命中盒和货架缩放。
  for(const e of extras){
    const g=new T.Group()
    g.visible=false;g.userData.action='food'+foods.length
    foods.push(g)
    pending.set(g,()=>{
      const {shape,color:c,name}=e
      shade(g,1.37,1.09,0,.014,0,.82)
      const hit=mesh(g,geometry('hit',()=>new T.BoxGeometry(1,.85,.72)),new T.MeshBasicMaterial({visible:false}),0,.425,0)
      const tray=shape==='tray'||shape==='fish'||shape==='buns'
      if(!detailedFood(g,name,c)){
        if(name==='未熟番茄'){
          const fruit=ball(g,.39,.342,.39,c,0,.304,0)
          fruit.geometry=geometry('fruit',()=>new T.SphereGeometry())
          fruit.userData.edible=true
          tintSkin(fruit)
          tomatoTop(g,0,.576,0,.282)
        }else if(['bottle','milk','jar','bag'].includes(shape)){
          pack(g,e)
        }else{
          const parts=new Parts()
          if(tray)meal(parts,e)
          else if(shape==='bar')chocolate(parts,e)
          else produce(parts,e)
          parts.finish(g)
        }
      }
      if(tray){
        mesh(g,geometry('tray',()=>new RoundedBoxGeometry(1,.11,.69,1,.034)),white,0,.065,0)
        mesh(g,geometry('cover',()=>new RoundedBoxGeometry(.99,.46,.68,1,.027)),lid,0,.34,0)
        seal(g,1.03,.73,.57,e.group===3?'#5297fa':e.group===1?'#40bdba':'#f2ad45')
      }
      const bounds=new T.Box3()
      g.children.slice(2).forEach(m=>bounds.expandByObject(m))
      const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3())
      g.userData.dim=[size.x,size.y,size.z]
      center.y=bounds.min.y-.012
      for(const m of g.children.slice(2))m.position.sub(center)
      hit.scale.set(size.x,size.y/.85,size.z/.72)
      hit.position.y=size.y/2
      g.children[0].scale.set(size.x,size.z/.72,1)
    })
  }
  for(const g of foods)g.scale.setScalar(g.userData.base??1)
  // 首页漂浮的装饰复用食材模型，但独立于箱内的灯光与点击
  const floats=[tomatoes,veg,pops,juice].map((source,i)=>{
    const clone=source.clone()
    clone.traverse(m=>{if(m instanceof T.Mesh&&m.geometry.type==="PlaneGeometry"&&m.rotation.x< -1)m.visible=false;m.raycast=()=>{};if(m instanceof T.Mesh)m.material=m.material.clone()})
    if(i===2)clone.children.slice(6).forEach(m=>m.visible=false)
    if(i===3)clone.children[3].visible=false
    return clone
  })
  console.info('[冰箱] 场景初始化',foods.length,'种食材，延迟构建',foods.filter(g=>pending.has(g)).length,'种')
  return {root,doors,foods,floats,eyes}
}
