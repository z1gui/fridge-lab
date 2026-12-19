import * as T from 'three'
import {ParametricGeometry} from 'three/examples/jsm/geometries/ParametricGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// 食材统一朝 +Z，局部曲面按粗糙度合批，籽粒和叶脉不用逐个提交绘制。
const {sin,cos,PI,sqrt,pow}=Math, tau=2*PI
export type Point=[number,number,number]
export type Surface=(u:number,v:number)=>Point
type Color=string|((u:number,v:number)=>T.Color)
export const blend=(a:string,b:string,t:number)=>new T.Color(a).lerp(new T.Color(b),T.MathUtils.clamp(t,0,1))
const vec=(p:Point)=>new T.Vector3(...p)
export class Parts {
 batches=new Map<number,T.BufferGeometry[]>()
 add(g:T.BufferGeometry,c:Color,r=.54){
   const uv=g.attributes.uv,n=g.attributes.normal,colors=[]
   const flat=typeof c==='string'?new T.Color(c):null
   for(let i=0;i<uv.count;i++){
     const col=typeof c==='string'?flat!:c(uv.getX(i),uv.getY(i))
     // 在底面烘入柔和的环境遮蔽，保证无阴影的图鉴小图也有层次。
     const shade=.86+.14*n.getY(i)
     colors.push(col.r*shade,col.g*shade,col.b*shade)
   }
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   if(!this.batches.has(r))this.batches.set(r,[])
   this.batches.get(r)!.push(g)
 }
 patch(f:Surface,c:Color,w=24,h=12,r=.54){
   this.add(new ParametricGeometry((u,v,p)=>p.set(...f(u,v)),w,h),c,r)
 }
 oval(p:Point,s:Point,c:Color,angle=0,r=.54,n=12){
   this.add(new T.SphereGeometry(1,n,Math.ceil(n*.7)).scale(...s).rotateZ(angle).translate(...p),c,r)
 }
 line(points:Point[],width:number,c:Color,r=.54){
   this.add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vec)),Math.ceil(points.length*1.5),width,5),c,r)
 }
 // 沿边界夹紧后鼓起圆角，保持索引网格，便于和曲面合批。
 block(p:Point,s:Point,c:Color,round=.023,turn=0,tilt=0,r=.54){
   const g=new T.BoxGeometry(...s,3,3,3),pos=g.attributes.position
   const v=new T.Vector3(),core=new T.Vector3()
   const rad=Math.min(round,...s.map(d=>d*.47))
   const max=vec(s).multiplyScalar(.5).addScalar(-rad),min=max.clone().negate()
   for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i)
     core.copy(v).clamp(min,max)
     v.sub(core).setLength(rad).add(core)
     pos.setXYZ(i,v.x,v.y,v.z)
   }
   g.computeVertexNormals()
   this.add(g.rotateY(turn).rotateZ(tilt).translate(...p),c,r)
 }
 finish(parent:T.Group,edible=true){
   for(const [roughness,list] of this.batches){
     const m=new T.Mesh(mergeGeometries(list),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness}))
     m.castShadow=m.receiveShadow=true
     m.userData.edible=edible
     parent.add(m)
   }
 }
}
// 尖叶从中心向外弯折，两侧收尖，叶脊向上隆起。
export function crown(b:Parts,[x,y,z]:Point,len:number,count:number){
 for(let i=0;i<count;i++){
   const a=i*tau/count+.37
   b.patch((u,v)=>{
     const w=(v-.5)*len*.46*sin(u*PI),d=len*u*(.94+.08*sin(5*i))
     return [x+d*cos(a)-w*sin(a),y+len*(.17*sin(u*PI)-.16*u*u)-Math.abs(w)*.42,z+d*sin(a)+w*cos(a)]
   },u=>blend('#265619','#8dc934',u),10,4)
 }
 b.line([[x,y,z],[x,y+len*.32,z],[x+.16*len,y+.52*len,z]],len*.085,'#588820')
}
function strawberry(b:Parts){
 // 经度错位排列的籽窝和果皮用同一组极坐标，避免旋转时露出悬空籽粒。
 const radius=(t:number)=>.332*sqrt(Math.max(0,1-t*t))*(1+.46*t)
 const seeds:Point[]=[]
 for(let j=0;j<7;j++){
   const t=-.79+j*.254,n=Math.round(radius(t)*45)
   for(let i=0;i<n;i++){
     const a=(i+j*.5)*tau/n,rad=radius(t)
     const p:Point=[rad*cos(a),.435+.415*t,rad*sin(a)]
     seeds.push(p)
     b.oval(p,[.013,.024,.013],'#ffdc76',-.26*cos(a),.38,7)
   }
 }
 b.patch((u,v)=>{
   const t=2*v-1,a=tau*u,x=radius(t)*cos(a),z=radius(t)*sin(a),y=.435+.415*t
   let d=1
   for(const [sx,sy,sz] of seeds)if(Math.abs(y-sy)<.06)d-=.034*Math.exp(-((x-sx)**2+(z-sz)**2+(y-sy)**2*.52)*1650)
   return [x*d,y-.046*v**12,z*d]
 },(_,v)=>blend('#af0025','#ff3925',v**.85),96,62,.32)
 crown(b,[0,.814,0],.285,8)
}
function grapes(b:Parts){
 for(let j=0;j<5;j++){
   const n=[1,4,6,7,4][j]
   for(let i=0;i<n;i++){
     const a=tau*i/n+j*1.67,r=[0,.128,.207,.235,.142][j]
     b.oval([r*cos(a),.126+j*.172+.025*sin(a*3),r*sin(a)],[.133,.15,.133],
      (_,v)=>blend('#42125b',i%2?'#a361d5':'#8353ce',v),0,.34,18)
   }
 }
 b.line([[0,.75,0],[.04,.96,0],[.2,1.04,.02]],.029,'#855627')
 b.patch((u,v)=>{
   const w=(v-.5)*.46*sin(PI*u)*(1+.24*cos(6*PI*u))
   return [.05-u*.44,.96-.12*u-.5*w,.04+w+.16*u]
 },u=>blend('#3a7c21','#a3d337',u),24,6)
 b.line([[.05,.965,.04],[-.16,.91,.12],[-.39,.844,.2]],.009,'#bde35b')
}
function carrot(b:Parts){
 b.patch((u,v)=>{
   const a=u*tau,r=.153*pow(sin(v*PI),.28)*pow(v,.57)*(1+.04*sin(5*a)+.016*sin(61*v))
   return [(v-.5)*.62+r*cos(a)*.78,.022+.75*v-r*cos(a)*.626,r*sin(a)]
 },(_,v)=>blend('#ffb42c','#ff5a09',v),36,44,.48)
 for(let i=1;i<9;i++){
   const v=i*.095+.04,r=.153*pow(sin(v*PI),.28)*pow(v,.57)
   for(const side of [-1,1])b.line([-.45,0,.45].map(a=>{
     const d=r*sin(a+.31*sin(i))
     return [(v-.5)*.62+d*.78,.022+.75*v-d*.626,side*r*cos(a+.31*sin(i))]
   }),.005,i%2?'#ffcc56':'#c44809')
 }
 for(let i=-2;i<=2;i++){
   const a=.72+i*.41
   const at=(d:number):Point=>[.285+d*sin(a),.75+d*cos(a),.045*i]
   b.line([at(0),at(.14),at(.285)],.016,'#7fbc21')
   for(let j=1;j<4;j++)for(const k of [-1,1])b.oval(at(.083*j+.022),[.047,.1,.039],j===3?'#97d332':'#4fa928',-a+k*.47)
 }
}
function lettuce(b:Parts){
 // 每片叶独立展开，外叶波浪更大，内叶偏黄，叶脉沿同一曲面取点。
 for(let j=0;j<12;j++){
   const a=j*2.4,k=j/12
   const leaf:Surface=(u,v)=>{
     const t=2*v-1,w=t*(.4-.22*k)*sin(PI*u*.72)**.75
     const curl=.018*sin(17*t+j)*u**3+.013*cos(10*u+j)*t*t
     const d=(.47-.33*k)*sin(u*2.1)+.03*u**8+curl-.14*t*t*u
     return [d*sin(a)+w*cos(a),.02+u*(.64+.17*k)+curl+.018*sin(13*t)*u**4-.24*t*t*u,d*cos(a)-w*sin(a)]
   }
   b.patch(leaf,(u,v)=>blend('#e2f887',k>.63?'#a7d726':j%2?'#47aa26':'#64c732',u+.22*Math.abs(v-.5)),24,48,.71)
   const vein=(u:number,v:number):Point=>{
     const [x,y,z]=leaf(u,v)
     return [x+.008*sin(a),y,z+.008*cos(a)]
   }
   b.line(Array.from({length:16},(_,i)=>vein(.02+i*.053,.5)),.014,'#d2ef83')
   for(const s of [-1,1])for(const t of [.27,.44,.6])b.line([vein(t,.5),vein(t+.09,.5+s*.15),vein(t+.22,.5+s*.34)],.005,'#bfe872')
 }
}
function bananas(b:Parts,green:boolean){
 for(let i=0;i<3;i++){
   const curve=(v:number):Point=>[-.4+(.89-.09*i)*v,.68+(.047-.154*i)*v-(.32+i*.027)*sin(PI*v),.175*(i-1)+.043*sin(v*PI+i)]
   b.patch((u,v)=>{
     const a=u*tau,r=.114*pow(sin(PI*v),.34)*(1+.057*cos(5*a))
     const [x,y,z]=curve(v),s=Math.atan2(.047-.154*i-(.32+i*.027)*PI*cos(PI*v),.89-.09*i)
     return [x-r*sin(s)*cos(a),y+r*cos(s)*cos(a),z+r*sin(a)]
   },(u,v)=>blend('#86ad20',green?'#c4e338':'#ffda16',Math.min(1,7*v,8*(1-v))*(.91+.09*cos(5*tau*u))),24,36,.47)
   b.line([curve(.04),[-.424,.71,(i-1)*.084],[-.433,.819,0]],.038,'#9db628')
   b.oval(curve(.994),[.032,.025,.032],'#683212',.64)
 }
 b.oval([-.433,.824,0],[.047,.022,.053],'#75461e')
}
// 托盘内的食材采用局部坐标，稍向前倾，让正面视角也能看到切面。
function steak(b:Parts){
 const outline=(a:number,r:number):Point=>{
   const f=r*(1+.11*cos(3*a)-.06*sin(2*a)+.038*sin(5*a))
   return [.373*f*cos(a)-.036,.337-.129*f*sin(a),.256*f*sin(a)]
 }
 b.patch((u,v)=>{
   const [x,y,z]=outline(u*tau,1-.043*cos(v*PI)**8)
   return [x,.127+v*(y+.09-.127),z]
 },(u,v)=>blend('#9c1424','#ff6573',v+.09*sin(u*32)),72,12,.38)
 for(const s of [-1,1]){
   const face=(a:number,r:number):Point=>{
     const [x,y,z]=outline(a,r)
     return [x,s===1?y+.09+.02*(1-r**8):.127,z]
   }
   b.patch((u,v)=>face(u*tau,.96*v),(u,v)=>blend('#b31026','#ff5260',.56+.14*sin(46*v+4*tau*u)+.12*cos(21*u)),72,26,.38)
   b.line(Array.from({length:49},(_,i)=>face(i*tau/48,.951)),.019,'#ffe2bd')
   for(let j=0;j<9;j++){
     const a=j*.71
     b.line([.19,.42,.55,.68,.93].map((r,i)=>face(a+.26*sin(1.7*i+j)+r*.55,r)),j%3?.005:.009,'#ffbdac')
   }
 }
 for(let j=0;j<3;j++)b.line(Array.from({length:19},(_,i)=>{
   const a=.26+i*.15,[x,y,z]=outline(a,1)
   return [x,.127+(.26+j*.22)*(y+.09-.127)+.012*sin(a*7+j),z]
 }),.006,'#ffbea7')
}
function shrimp(b:Parts){
 for(let j=0;j<3;j++){
   const x=(j-1)*.267,z=(j-1)*.11
   const point=(a:number):Point=>[x+.105*cos(a),.299+.128*sin(a),z-.065*sin(a)]
   for(let i=0;i<8;i++){
     const a=.68+i*.55,r=.066-i*.0038
     b.oval(point(a),[r,r*1.18,r],(_,v)=>blend('#ffce90',i%2?'#e34c21':'#ff7521',.22+.78*v),a,.32)
   }
   const [hx,hy,hz]=point(.63)
   for(const s of [-1,1]){
     b.oval([hx+.022,hy+.015,hz+s*.054],[.013,.014,.012],'#401f2a')
     b.line([[hx,hy+.026,hz],[hx+.071,hy+.079,hz],[hx+.032,hy+.141,hz+s*.07],[hx-.085,hy+.146,hz+s*.089]],.004,'#f57e44')
     const [tx,ty,tz]=point(4.56)
     b.oval([tx+.05,ty+s*.02,tz],[.071,.031,.019],'#ff6637',s*.48)
   }
 }
}
function fish(b:Parts,c:string,long:boolean){
 const h=long?.117:.171
 b.patch((u,v)=>{
   const a=tau*u,r=sin(PI*v)**.7*(1.34-.87*v)
   return [-.461+v*.77,.304+h*r*cos(a),.147*r*sin(a)]
 },u=>blend('#fff6ce',c,.56+.58*cos(u*tau)),32,32,.31)
 for(const s of [-1,1]){
   b.oval([.359,.327+s*.065,0],[.137,.056,.026],c,s*.63)
   b.oval([-.302,.36,.112*s],[.039,.039,.018],'#fff4cc')
   b.oval([-.309,.36,.126*s],[.027,.027,.012],'#122440',0,.25)
   b.oval([-.316,.37,.137*s],[.009,.009,.005],'#ffffff')
   b.line([[-.245,.39,.112*s],[-.204,.33,.147*s],[-.241,.26,.115*s]],.008,'#345269')
   b.oval([-.089,.281,.144*s],[.106,.044,.015],c,-.42)
   for(let i=0;i<6;i++){
     const x=-.111+i*.052,r=sin(PI*(x+.461)/.77)**.7*(1.34-.87*(x+.461)/.77)
     b.line([[x,.38,.137*r*s],[x+.016,.35,.147*r*s],[x,.327,.147*r*s]],.004,'#b8d9df')
   }
 }
 b.oval([-.023,.322+h,0],[.134,.051,.022],c,.21)
}
function dumplings(b:Parts){
 for(let j=0;j<6;j++){
   const x=(j%3-1)*.603,z=j<3?-.219:.206
   const seam=(u:number):Point=>[x+.293*cos(PI*u),.202+.297*sin(PI*u),z+.095*sin(PI*u)+.029*sin(17*PI*u)]
   b.patch((u,v)=>{
     const a=u*tau,t=sin(PI*v)**.75
     return [x+.29*cos(PI*v),.218+t*(.05+.137*cos(a)),z+t*(.075+.139*sin(a))]
   },u=>blend('#e7ad61','#fff3c8',.6+.49*cos(u*tau)),24,24,.68)
   b.patch((u,v)=>{
     const [px,py,pz]=seam(u)
     return [px,py-.174*v*sin(PI*u),pz+.05*v]
   },u=>blend('#ffdeb0','#fff6d5',.5+.5*sin(17*PI*u)),52,6,.68)
   b.line(Array.from({length:35},(_,i)=>seam(i/34)),.017,'#fff0cd',.68)
 }
}
function corn(b:Parts,fresh:boolean){
 for(let j=0;j<(fresh?1:2);j++){
   const at=(x:number,y:number,z:number):Point=>fresh?[x*.72-y*.694,.53+x*.694+y*.72,z]:[x,.174+j*.319+y,z]
   const angle=fresh?.767:0
   b.oval(at(0,0,0),[.59,.132,.132],'#eb9310',angle)
   for(let k=-6;k<=6;k++)for(let i=0;i<10;i++){
     const a=i*tau/10,r=.119-.024*(k/6)**6
     b.oval(at(k*.087,r*cos(a),r*sin(a)),[.049,.047,.047],(k+3*i)%4?'#ffc01e':'#ffdf47',angle,.37,8)
   }
   if(fresh)for(const s of [-1,1])b.patch((u,v)=>{
     const a=(v-.5)*2.1
     return at(-.618+u*(s===1?.82:.56),s*(.108+.189*u*u)*cos(a),.21*sin(a)*sin(PI*u)**.58+.045)
   },u=>blend('#468725','#bee547',u),20,12)
 }
}

// 多个储存状态复用相同几何和基础材质，实验室复制后才修改颜色。
const library=new Map<string,T.Group>()
export function detailedFood(parent:T.Group,name:string,c=''){
 const key=({'冻虾':'鲜虾','鲜牛肉':'冻牛排'} as Record<string,string>)[name]??name
 const recipes:Record<string, (b:Parts)=>void>={
   '草莓':strawberry,'葡萄':grapes,'胡萝卜':carrot,'生菜':lettuce,
   '未熟香蕉':b=>bananas(b,false),'青芭蕉':b=>bananas(b,true),
   '鲜玉米':b=>corn(b,true),'冷冻玉米':b=>corn(b,false),
   '冻牛排':steak,'鲜虾':shrimp,'速冻水饺':dumplings,
 }
 const recipe=recipes[key]??(key.match(/^鲜(鲈|黄|带|鳕)鱼$/)?(b:Parts)=>fish(b,c,key==='鲜带鱼'):null)
 if(!recipe)return false
 if(!library.has(key)){
   const b=new Parts(),g=new T.Group()
   recipe(b);b.finish(g);library.set(key,g)
   console.debug('[食材] 已合批',key,g.children.length)
 }
 const copy=library.get(key)!.clone()
 copy.children.forEach(m=>{if(m instanceof T.Mesh)m.material=m.material.clone()})
 parent.add(copy)
 return true
}

// 番茄与西兰花保留原骨架，时间实验室可分别驱动果皮、花球和菜梗。
export function tomatoTop(g:T.Group,x:number,y:number,z:number,size:number){
 const b=new Parts()
 crown(b,[x,y,z],size,6)
 b.finish(g)
}
export function tintSkin(m:T.Mesh,bud=false){
 const geo=m.geometry
 const mat=m.material as T.MeshStandardMaterial
 mat.roughness=bud?.81:.27
 mat.vertexColors=true
 if(geo.attributes.color)return
 const p=geo.attributes.position,colors=[]
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
   const k=(y+1)*.5
   const col=bud?blend('#385c38','#eeff96',.18+k*.63+.35*sin(39*x+25*z)*cos(32*y-11*x)):blend('#871f5a','#fffbbb',k)
   colors.push(col.r,col.g,col.b)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
}
