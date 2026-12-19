import * as T from 'three'
import {Parts,blend,crown,type Point,type Surface} from './foodModels'
import type {Entry} from './catalog'

// 用周期函数固定果斑和叶脉的位置，冰箱、缩略图、放大展台始终是同一颗。
const {sin,cos,PI,sqrt,abs}=Math,tau=2*PI
const pale=(c:string,k:number)=>new T.Color(c).lerp(new T.Color('#fff485'),k)
const dark=(c:string,k:number)=>new T.Color(c).multiplyScalar(k)
function leaf(b:Parts,p:Point,a:number,w:number,h:number,c:string,lean=.15,ruffle=0){
 const surf:Surface=(u,v)=>{
   const t=2*v-1
   const x=w*t*sin(PI*u)**.72*(1+ruffle*sin(24*u))
   const d=lean*u*u-.32*abs(x)+.009*sin(7*u)
   return [p[0]+x*cos(a)+d*sin(a),p[1]+h*u-.05*t*t*sin(u*PI),p[2]+d*cos(a)-x*sin(a)]
 }
 b.patch(surf,(u,v)=>pale(c,.045+.28*(1-u)**3+.055*abs(v-.5)),13,6,.68)
 b.line([0,.2,.4,.65,.88].map(u=>surf(u,.5)),Math.min(.009,w*.08),'#c9e784')
}
function greens(b:Parts,{name:n,color:c}:Entry){
 const onion=n==='小葱',celery=n==='芹菜',chinese=n==='大白菜',bok=n==='小白菜'
 const herbs=/香菜|茼蒿/.test(n)
 const count=onion?9:herbs?10:chinese?12:8
 for(let i=0;i<count;i++){
   const k=i/count,a=2.4*i,x=sin(a),z=cos(a)
   const len=(onion?.88:celery?.72:herbs?.56:chinese?.31:bok?.27:.36)+.09*sin(i*3.7)
   const spread=(.1+.23*k)*(chinese?.36:bok?.54:.94)
   const top:Point=[x*spread,len,z*spread]
   const white=bok||onion||chinese?'#fffee1':'#beea6a'
   b.patch((u,v)=>{
     const t=u*tau,r=(chinese?.082:bok?.07:celery?.039:onion?.026:.015)*(1-.33*v)
     const d=.07+v*(spread-.07)+.044*sin(v*PI)
     return [x*d+r*cos(t),.014+len*v,z*d+r*sin(t)]
   },(u,v)=>blend(white,c,v**1.7*(.91+.08*cos(u*tau*6))),12,6)
   if(onion){
     b.oval([top[0],len+.013,top[2]],[.018,.011,.018],'#145534')
     b.oval([.067*x,.063,.067*z],[.037,.06,.036],white)
   }else if(herbs||celery){
     for(let j=-1;j<=1;j++){
       leaf(b,top,a+j*.92,celery?.071:n==='香菜'?.078:.046,(n==='茼蒿'?.26:.158)+.059*cos(3*j),c,.14,herbs?.31:.09)
     }
   }else{
     const w=chinese?.247:n==='油麦菜'?.083:bok?.157:n==='芥蓝'?.17:.123
     const height=(chinese?.68:bok?.47:n==='油麦菜'?.72:.54)-k*.17
     leaf(b,top,a,w,height,c,chinese?.075+.16*k:.17*k,n==='油麦菜'?.22:.065)
     if(n==='芥蓝'&&i%2===0){
       leaf(b,[x*.08,len*.61,z*.08],a+.41,.129,.196,c,.214)
       b.oval([x*.09,.765,z*.09],[.033,.052,.034],'#abc946')
     }
     if(bok||chinese)b.oval([.126*x,.2,.126*z],[.08,.2,.079],white,-.21*x)
   }
 }
 if(onion||herbs)b.add(new T.CylinderGeometry(onion?.186:.195,.18,.061,18,1,true).translate(0,.23,0),'#ffb22b')
}
function mushroom(b:Parts,{name:n,color:c}:Entry){
 const tiny=n==='金针菇',king=n==='杏鲍菇',brown=n==='鲜香菇',cluster=n==='蟹味菇'
 const count=tiny?32:cluster?12:king?2:3
 for(let i=0;i<count;i++){
   const a=i*2.4,d=(tiny||cluster)?.26*sqrt(i/count):king?.19:.232
   const x=king?(i-.5)*.4:d*sin(a),z=king?0:d*cos(a)
   const h=(tiny?.79:cluster?.51:king?.63:brown?.192:.216)+.084*sin(a*4)
   const w=tiny?.047:cluster?.091:king?.184:.222
   const r=king?.155:w*(tiny?.31:cluster?.42:.48)
   b.add(new T.CylinderGeometry(r*.64,r,h,12).translate(x,h/2,z),(_,v)=>blend('#dfb680','#fff5d7',v))
   b.oval([x,h,z],[w,w*(king?.55:tiny?.98:.71),w],(_,v)=>v<.39?new T.Color('#f1dbb9'):pale(c,v*.077),0,.63,tiny?9:18)
   if(brown)for(let j=0;j<3;j++){
     const t=j*PI/3
     b.line([-.125,0,.125].map(l=>[x+cos(t)*l,h+.156-l*l*1.46,z+sin(t)*l]),.011,'#fce2a7')
   }
 }
}
// 果皮绕纵轴成形。梨颈、桃缝、南瓜沟槽和柑橘皮各用独立的半径函数。
function fruit(b:Parts,{name:n,color:c}:Entry){
 const pear=/梨|牛油果|柚子|无花果/.test(n),peach=n.includes('桃子'),apple=n.includes('苹果')
 const melon=n.includes('瓜'),pump=n.includes('南瓜'),pine=n.includes('菠萝'),dragon=n.includes('火龙果')
 const onion=/葱|蒜/.test(n),garlic=n.includes('大蒜'),kiwi=n.includes('猕猴桃')
 const tall=/木瓜|芒果|菠萝|火龙果|猕猴桃/.test(n),striped=n.includes('西瓜')
 const h=pump?.304:tall?.46:pear?.444:melon?.399:.352,w=pump?.474:tall?.302:melon?.433:.356
 const surf:Surface=(u,v)=>{
   const a=tau*u,t=-cos(PI*v)
   let r=w*sqrt(Math.max(0,1-t*t))
   if(pear)r*=1-.39*t-.07*cos(5*t)
   if(n==='未熟木瓜')r*=1-.24*t+.06*cos(6*a)
   if(onion)r*=1-.37*t+(garlic?.142:.064)*cos(9*a)
   if(apple||peach)r*=1+.11*t+.037*cos(5*a)
   if(peach)r*=1-.12*Math.exp(-60*cos(a)**2)
   if(pump)r*=1+.088*cos(10*a)
   if(pine)r*=1+.043*cos(11*a+v*32)*cos(11*a-v*32)
   if(/橙子|牛油果|柚子/.test(n))r*=1+.012*sin(41*a)*cos(75*v)
   const dent=(apple||peach||pump)?.096:0
   return [r*cos(a)+(n.includes('芒果')?.093*sin(3*t):0),h*(1+t)-dent*(v**14-(1-v)**14),r*sin(a)]
 }
 b.patch(surf,(u,v)=>{
   const a=u*tau
   if(striped)return blend('#18582b','#9cc747',.49+.64*cos(11*a+.24*sin(42*v)))
   if(pine)return blend('#b56811','#ffd332',.58+.43*cos(11*a+v*32)*cos(11*a-v*32))
   if(n.includes('哈密瓜'))return blend(c,'#fff3bb',Math.max(0,cos(16*a+.3*sin(v*19)))**8*.72)
   if(peach||apple||n.includes('芒果'))return blend(c,'#ffcf64',.04+.52*v**4+.12*cos(a*2))
   if(pump||onion)return dark(c,.84+.14*cos(a*(pump?10:9))+.1*v)
   return pale(c,.014+.073*v*v)
 },pine?90:56,pine?42:28,kiwi||onion?.77:apple?.28:.43)
 const y=surf(0,1)[1]
 if(kiwi){
   for(let j=0;j<123;j++){
     const at=surf(j*.382,.11+.78*(j/123))
     b.oval(at,[.006,.012,.006],j%3?'#855b32':'#deaf6a',.4, .76,5)
   }
 }
 if(pine||dragon){
   for(let j=0;j<(pine?15:21);j++){
     const a=j*2.4
     const p:Point=pine?[0,y-.057,0]:surf(j*.382,.14+.035*j)
     leaf(b,p,PI/2-a,pine?.083:.059,pine?.46-j*.019:.158,pine?'#469337':'#90bb2d',pine?.18+.013*j:.075)
   }
 }else if(n.includes('石榴')){
   for(let j=0;j<7;j++)b.oval([.067*cos(j*.898),y,.067*sin(j*.898)],[.033,.076,.03],'#983721',-.36*cos(j*.898))
 }else if(kiwi||n.includes('李子')){
   b.oval([0,y,0],[.053,.018,.053],'#5a341e')
 }else{
   const stem=onion?'#c89951':pump?'#637336':'#745129'
   b.line([[0,y-.047,0],[0,y+.044,0],[.045,y+.121,0]],pump?.048:onion?.041:.021,stem)
   if(!melon&&!onion&&!n.includes('牛油果'))leaf(b,[0,y+.046,0],-1.35,.079,.104,'#509a2d',.239)
   if(garlic||onion)for(let i=0;i<6;i++)b.line([[0,y,0],[.044*sin(i),y+.144,.044*cos(i)]],.008,'#ffe29c')
 }
}
function berries(b:Parts,{name:n,color:c}:Entry){
 const cherry=n==='樱桃',cluster=/桑葚|黑莓|树莓/.test(n)
 if(cluster){
   for(let i=0;i<44;i++){
     const a=2.4*i,t=i/43,r=.229*sin(t*PI)**.54
     b.oval([r*sin(a),.09+t*(n==='桑葚'?.69:.47),r*cos(a)],[.097,.101,.097],dark(c,.73+.43*sin(i)**2).getStyle(),0,.29,10)
   }
   crown(b,[0,n==='桑葚'?.75:.54,0],.25,6)
   return
 }
 const count=cherry?2:n==='蓝莓'?9:4
 for(let i=0;i<count;i++){
   const r=cherry?.221:count===9?.147:.195
   const turn=i*2.094+Math.floor(i/3)*1.04
   const x=cherry?(i-.5)*.441:sin(turn)*.192,z=cherry?0:cos(turn)*.192
   const y=r+Math.floor(i/3)*r*1.43
   b.oval([x,y,z],[r,r*.98,r],(_,v)=>pale(c,.065*v**2),0,cherry?.22:.56,18)
   if(cherry)b.line([[x,y+.182,z],[x*.65,.653,.04],[0,.873,0]],.016,'#659736')
   else if(n==='荔枝')for(let k=0;k<66;k++){
     const t=(k-32.5)/33,s=r*sqrt(1-t*t)
     b.oval([x+s*cos(k*2.4),y+r*t,z+s*sin(k*2.4)],[.027,.027,.027],k%3?c:'#ff8261',0,.6,6)
   }
   else if(n==='蓝莓'){
     b.oval([x,y+.14,z],[.049,.013,.049],'#232354')
     crown(b,[x,y+.145,z],.054,5)
   }else b.oval([x,y+r,z],[.046,.012,.046],'#81502a')
 }
 if(cherry)leaf(b,[0,.862,0],1.3,.088,.066,'#439627',.277)
}
function roots(b:Parts,{name:n,color:c}:Entry){
 if(n==='生姜'){
   for(const [x,y,s,a] of [[0,.23,.39,1.36],[-.21,.39,.23,.4],[.14,.4,.29,-.32],[.3,.51,.16,-1.16],[-.29,.55,.13,.54]]){
     b.oval([x,y,0],[.132,s,.158],(_,v)=>blend('#bf7928','#f4cb78',.48+.23*cos(v*27)+.29*v),a,.61,18)
   }
   return
 }
 const tuber=/土豆|红薯|紫薯|芋头/.test(n),pod=n==='鲜豌豆荚',lotus=n==='莲藕'
 const bundle=/豇豆|芦笋/.test(n),egg=n==='完整茄子',pepper=n==='青辣椒',bell=n.includes('甜椒')
 const count=bundle?6:tuber||lotus?2:1
 for(let j=0;j<count;j++){
   const x=bundle?.142*sin(j*2.4):0,z=bundle?.142*cos(j*2.4):count===2?(j-.5)*.44:0
   const width=bundle?.048:bell?.32:pepper?.092:tuber||lotus?.215:egg?.21:.137
   const length=bell?.68:tuber?.68:lotus?.74:1.03+.058*sin(5*j)
   const slope=bell?0:tuber||lotus?1.18:.64
   const at=(v:number,r=0,d=0):Point=>{
     const curve=(egg||pepper||pod?.143:.036)*sin(v*PI)
     return [x+(v-.5)*length*sin(slope)+r*cos(slope)-curve,.014+width*sin(slope)+length*v*cos(slope)-r*sin(slope),z+d]
   }
   const surf:Surface=(u,v)=>{
     const a=tau*u
     let r=width*(sin(PI*v)**(bundle?.09:tuber?.47:.23))
     if(egg)r*=1.04+.39*cos(PI*v)
     if(pepper||n==='白萝卜')r*=.12+1.14*v
     if(pod)r*=.85+.11*cos(11*PI*v)
     if(bell)r*=1+.17*cos(4*a)+.11*v
     if(tuber)r*=1+.061*sin(3*a+v*14)+.085*sin(3*PI*v)
     if(n==='红薯'||n==='紫薯')r*=sin(v*PI)**.37
     if(lotus)r=width*(1-.27*sin(PI*v)**36)
     return at(v,r*cos(a),r*sin(a)*(pod?.47:1))
   }
   b.patch(surf,(u,v)=>{
     if(n==='白萝卜')return blend(c,'#91cb46',v**8)
     if(n==='芋头'||n==='山药')return dark(c,.87+.18*sin(v*88))
     if(n==='整根黄瓜')return blend('#1b5428','#70ba36',.14+.28*v+.12*cos(10*tau*u))
     return dark(c,.79+.24*v+.07*cos((bell?4:8)*tau*u))
   },bundle?12:32,26,egg||bell?.26:.55)
   if(lotus)for(const v of [0,1]){
     b.oval(at(v),[.016,width,width],'#ffedc5',PI/2-slope)
     for(let i=0;i<8;i++)b.oval(at(v+(v?.015:-.015),.133*cos(i*PI/4),.133*sin(i*PI/4)),[.013,.036,.04],'#a36531',PI/2-slope)
   }
   if(tuber||n==='整根黄瓜'||n==='山药')for(let i=0;i<24;i++)b.oval(surf(i*.382,.1+i*.034),[.013,.009,.011],dark(c,.45).getStyle(),0,.59,6)
   if(n==='芦笋')for(let i=0;i<6;i++)b.oval(at(.954+i*.008,.021*cos(2*i),.021*sin(2*i)),[.029,.081,.023],i%2?'#799340':'#588236',-.68)
   if(bell||egg||pepper)crown(b,at(.976),bell?.237:egg?.182:.114,5)
   if(n==='白萝卜'||n==='西葫芦')for(let i=-1;i<2;i++)leaf(b,at(.956),i*1.4,.051,.168,'#58982d',.134)
   if(pod)for(let i=0;i<5;i++)b.oval(at(.16+.17*i,0,.059),[.085,.09,.085],'#9dd53d',0,.39)
 }
}
export function produce(b:Parts,e:Entry){
 switch(e.shape){
   case 'fruit':case 'bulb':return fruit(b,e)
   case 'berries':return berries(b,e)
   case 'mushroom':return mushroom(b,e)
   case 'leaf':return greens(b,e)
   case 'root':case 'long':case 'pepper':return roots(b,e)
   default:throw Error('未配置的果蔬模型 '+e.name)
 }
}
