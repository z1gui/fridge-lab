import * as T from 'three'
import {Parts,blend} from './foodModels'
import {ParametricGeometry} from 'three/examples/jsm/geometries/ParametricGeometry.js'
import type {Entry} from './catalog'
const {sin,cos,PI}=Math,tau=2*PI
// 原创小插图直接画在标签上，按需生成，避免为每种包装下载图片或字体。
function emblem(ctx:CanvasRenderingContext2D,n:string,c:string){
 const oval=(x:number,y:number,w:number,h:number,color:string,a=0)=>{
   ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,tau);ctx.fill()
 }
 const line=(x:number,y:number,x2:number,y2:number,w:number,color:string)=>{
   ctx.strokeStyle=color;ctx.lineCap='round';ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
 }
 const seed=/米|麦|面粉|挂面|意面|薯条/.test(n)
 if(/薯条|挂面|意面|桂皮/.test(n)){
   for(let i=-3;i<=3;i++){
     const x=i*10
     line(x,21,x*1.26,-22-(i%2)*5,8,n==='桂皮'?c:'#f6b938')
     line(x-2,14,x*1.26-2,-19,2,'#ffdf9b')
   }
 }else if(n==='气泡水'){
   for(const [x,y,r] of [[-13,4,20],[19,-13,13],[19,16,7]]){
     oval(x,y,r,r,c);oval(x-3,y-4,r*.39,r*.36,'#fffbe5')
   }
 }else if(/干辣椒|辣椒酱/.test(n)){
   ctx.strokeStyle='#ef3021';ctx.lineWidth=17;ctx.lineCap='round'
   ctx.beginPath();ctx.moveTo(20,-15);ctx.quadraticCurveTo(3,15,-32,16);ctx.stroke()
   line(20,-15,33,-27,7,'#60963d')
 }else if(/咖啡|纯可可/.test(n)){
   for(const i of [-1,1]){
     oval(i*19,0,16,26,c,i*.44)
     line(i*27,-18,i*11,18,3,'#f1ac69')
   }
 }else if(/糖|食盐|面粉/.test(n)){
   for(const i of [-1,0,1]){
     ctx.fillStyle=c;ctx.fillRect(i*24-11,i===0?-23:0,22,22)
   }
 }else if(/蘑|香菇/.test(n)){
   oval(0,10,12,19,'#d89e52');oval(0,-10,33,17,c)
   line(-12,-14,12,-4,4,'#ffe4ad');line(-12,-4,12,-14,4,'#ffe4ad')
 }else if(/蚝油|酱油|芥末/.test(n)){
   oval(0,5,18,18,c)
   ctx.beginPath();ctx.moveTo(0,-27);ctx.lineTo(-16,-3);ctx.lineTo(16,-3);ctx.fill()
   oval(-7,2,4,6,'#fff6dc')
 }else if(seed){
   for(const i of [-1,0,1]){
     ctx.save();ctx.translate(i*21,21);ctx.rotate(i*.38)
     line(0,0,0,-39,3,'#b26520')
     for(let j=0;j<3;j++)for(const s of [-1,1])oval(8*s,-13-11*j,6,10,'#ffb124',s*.76)
     ctx.restore()
   }
 }else if(/八角|花椒|桂皮|孜然/.test(n)){
   for(let i=0;i<8;i++)oval(16*cos(i*PI/4),16*sin(i*PI/4),16,7,c,i*PI/4)
   oval(0,0,10,10,'#ffbb4c')
 }else if(/香菇|木耳|海带|紫菜|茶叶|香叶|泡菜|黄瓜|毛豆/.test(n)){
   for(let i=-1;i<2;i++){
     oval(i*22,-4,14,28,c,i*.69)
     line(i*8,16,i*32,-19,2,'#d4ef83')
   }
 }else if(/橙|柠檬|橘|蜂蜜/.test(n)){
   oval(0,0,31,31,'#ffa627');oval(0,0,26,26,'#fff2c3');oval(0,0,23,23,'#ffb429')
   for(let i=0;i<8;i++)line(0,0,25*cos(i*PI/4),25*sin(i*PI/4),2,'#fff2c3')
 }else if(/奶|酸|冰淇淋|沙拉/.test(n)){
   oval(0,1,36,31,c);oval(-14,-6,5,6,'#fff');oval(14,-6,5,6,'#fff')
   line(-9,9,0,14,4,'#fff');line(0,14,9,9,4,'#fff')
 }else if(/豆|可可|盐|糖|丸|胡椒|鸡块|馄饨|杂菜/.test(n)){
   for(let j=0;j<7;j++){
     const x=30*sin(j*2.4),y=18*cos(j*2.4)
     oval(x,y,14,10,n==='速冻杂菜'?['#f58321','#79af26','#ffd02a'][j%3]:c,j)
     oval(x-3,y-4,4,2,'#ffe6b3',-.42)
   }
 }else{
   for(const i of [-1,1]){
     oval(i*15,4,20,22,c);oval(i*15-6,-4,5,8,'#fff6dc',.48)
   }
   oval(7,-22,19,7,'#66a536',-.49)
 }
}
const prints=new Map<string,T.CanvasTexture>()
function print(n:string,c:string,frozen:boolean){
 const key=n+c
 if(prints.has(key))return prints.get(key)!
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=192
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#fffae8';ctx.fillRect(0,0,256,192)
 const accent=frozen?'#357bcd':c
 ctx.fillStyle=accent;ctx.fillRect(0,0,256,9);ctx.fillRect(0,180,256,12)
 ctx.save();ctx.translate(128,60);emblem(ctx,n,c);ctx.restore()
 ctx.textAlign='center';ctx.fillStyle='#372b32';ctx.font='900 43px sans-serif';ctx.fillText(n,128,155,228)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;prints.set(key,map)
 return map
}
type Package={name:string,color:string,shape:string,group:number,hidden?:boolean}
// 标签弯曲贴合瓶身。袋边热封、盖纹和罐口作为结构件单独着色，不随实验老化。
export function pack(parent:T.Group,{name:n,color:c,shape,group,hidden}:Package){
 const b=new Parts(),content=new Parts(),frozen=group===3,bag=shape==='bag',milk=shape==='milk'
 const jar=shape==='jar',cup=shape==='cup',can=shape==='can'
 const pale='#fff8df',cap=frozen?'#3d86d8':new T.Color(c).multiplyScalar(.58).getStyle()
 let y=.31,w=.42,h=.315,z=.231,curve=0
 if(bag){
   const tall=/挂面|意面/.test(n),width=tall?.222:.367,height=tall?1.13:.836
   b.patch((u,v)=>{
     const a=tau*u,edge=sin(PI*v)**.38
     return [width*cos(a)*(1-.055*edge),.022+height*v,.166*sin(a)*edge*(1+.042*cos(9*a))]
   },(_,v)=>v>.83||v<.146?new T.Color(cap):blend(c,'#ffffff',.09+.11*sin(PI*v)),32,18,.41)
   for(const j of [0,height])b.block([0,j+.022,0],[2*width+.014,.05,.036],cap,.008)
   for(let i=-6;i<=6;i++)b.block([i*width/7,height+.025,.019],[.014,.036,.006],c,.002)
   w=width*1.56;h=tall?.296:.413;y=height*.526;z=.169;curve=.119
 }else if(milk){
   b.block([0,.376,0],[.536,.735,.452],pale,.033)
   b.block([0,.1,0],[.54,.167,.459],c,.022)
   // 纸盒折角用封闭三棱柱填满，两侧不露空洞。
   b.add(new T.CylinderGeometry(.148,.148,.524,3).rotateZ(PI/2).rotateX(-PI/2).translate(0,.81,0),pale)
   for(const side of [-1,1])b.add(new T.BoxGeometry(.535,.03,.326).rotateX(.76*side).translate(0,.845,.113*side),c)
   b.block([0,.979,0],[.538,.069,.046],cap,.013)
   b.add(new T.CylinderGeometry(.073,.083,.069,18).rotateX(.819).translate(.124,.888,.142),pale)
   y=.457;w=.492;h=.425;z=.229
 }else{
   const spice=jar&&group===4&&!/蜂蜜|咖啡|茶叶|可可/.test(n)
   const rad=spice?.192:jar?.254:cup?.285:can?.195:.196
   const height=spice?.512:jar?.434:cup?.469:can?.597:.471
   const squeeze=/沙拉酱|芥末酱|番茄酱/.test(n)
   const body=hidden?b:content
   body.add(new T.CylinderGeometry(rad,cup?.218:rad*.96,height,36).translate(0,.022+height/2,0),(_,v)=>blend(c,'#ffedb8',.046+.13*v**5),.3)
   let top=height+.027,r=rad+.012
   if(!jar&&!cup&&!can){
     r=squeeze?.065:/汁/.test(n)?.119:.092
     body.patch((u,v)=>{
       const a=tau*u,t=rad-(rad-r*.81)*(v*v*(3-2*v))
       return [t*sin(a),height+.022+v*.181,t*cos(a)]
     },c,24,7,.3)
     top+=.256
     body.add(new T.CylinderGeometry(r*.81,r*.81,.087,24).translate(0,top-.042,0),c,.29)
   }
   const lid=can?'#c1d8ee':cup?pale:cap
   b.add(new T.CylinderGeometry(r,r,can?.021:.072,36).translate(0,top+(can?0:.032),0),lid,.39)
   b.add(new T.TorusGeometry(cup?.218:rad*.954,.012,5,24).rotateX(PI/2).translate(0,.025,0),can?'#b8d9ee':cap)
   if(spice){
     for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)b.oval([i*.066,top+.07,j*.066],[.016,.004,.016],'#321e18',0,.54,7)
   }
   if(can)b.add(new T.TorusGeometry(.046,.012,6,16).rotateX(PI/2).translate(0,top+.013,.03),'#647b99')
   else for(let i=0;i<22;i++){
     const a=tau*i/22
     b.add(new T.BoxGeometry(.012,.046,.011).rotateY(a).translate(r*sin(a),top+.032,r*cos(a)),cup?'#f2cf8c':c)
   }
   if(squeeze)b.add(new T.CylinderGeometry(.021,.049,.096,16).translate(0,top+.106,0),cap)
   y=height*.52+.022;w=rad*2.18;h=Math.min(height*.78,w*.85);z=rad+.005;curve=z
 }
 b.finish(parent,false);content.finish(parent)
 parent.children.forEach(m=>{if(m.userData.edible)m.userData.container=true})
 const geo=new ParametricGeometry((u,v,p)=>{
   const t=u-.5
   if(bag)p.set(t*w,y+(v-.5)*h,z*Math.sqrt(1-2.75*t*t)*(1-.27*(v-.5)**2)+.009)
   else if(!curve)p.set(t*w,y+(v-.5)*h,z)
   else{
     const a=t*w/curve,r=z-(cup?.067:.04*(z-.005))*(1-v)*.89
     p.set(r*sin(a),y+(v-.5)*h,r*cos(a)+.005)
   }
 },bag?16:12,bag?6:2)
 const label=new T.Mesh(geo,new T.MeshStandardMaterial({map:print(n,c,frozen),roughness:.62,side:T.DoubleSide}))
 parent.add(label)
}
export function chocolate(b:Parts,{color:c}:Entry){
 b.block([0,.094,0],[.905,.156,.506],c,.039)
 for(let i=0;i<12;i++){
   const x=(i%4-1.5)*.218,z=(Math.floor(i/4)-1)*.162
   b.block([x,.198,z],[.204,.093,.149],c,.029)
   b.block([x,.244,z],[.15,.014,.099],new T.Color(c).multiplyScalar(.85).getStyle(),.006)
 }
}
