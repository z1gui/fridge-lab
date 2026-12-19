import {Parts,blend,type Point} from './foodModels'
import type {Entry} from './catalog'
const {PI,cos,sin}=Math,tau=2*PI
// 统一在餐盒局部坐标内排布，切面朝向观察者。
function cutFruit(b:Parts,n:string,c:string){
 const pumpkin=n==='切开南瓜',water=n==='切开西瓜'
 const shell=pumpkin?'#c86414':water?'#248c39':'#9fa132'
 for(const s of [-1,1]){
   const at=(u:number,v:number,z:number):Point=>{
     const a=(u-.5)*2.5
     return [.37*v*sin(a)+.061*s,.511-.353*v*cos(a),z+.134*s]
   }
   for(const z of [-.088,.088]){
     b.patch((u,v)=>at(u,v,z),(_,v)=>v>.91?blend(shell,shell,0):v>.81?blend('#fff2bd',shell,.12):blend(c,'#ffdb64',v*.14),21,18)
     for(let j=0;j<8;j++){
       const p=at(.103+.113*j,pumpkin?.42:.62+.09*sin(j*7),z)
       b.oval(p,[.014,.024,.009],water?'#4b2621':'#ffe3a8',j*.22-.76)
     }
   }
   b.patch((u,v)=>at(u,1,.176*v-.088),shell,23,3)
   for(const u of [0,1])b.patch((v,t)=>at(u,v,.176*t-.088),c,12,3)
 }
}
function seafood(b:Parts,n:string,c:string){
 if(n.includes('鱿鱼')){
   for(let j=0;j<2;j++){
     const x=(j-.5)*.43
     b.oval([x,.394,0],[.114,.153,.126],(_,v)=>blend('#bd6072','#fff1dc',v),0,.33)
     for(const s of [-1,1]){
       b.oval([x+s*.089,.44,0],[.054,.094,.035],c,s*.68)
       b.oval([x+s*.065,.323,.104],[.022,.022,.014],'#40293a')
     }
     for(let i=-3;i<=3;i++)b.line([[x,.294,0],[x+i*.035,.205,.038],[x+i*.047,.153,.149],[x+i*.042,.177,.229]],.018,c,.37)
   }
 }else if(n.includes('贝')){
   for(let i=0;i<6;i++){
     const x=(i%3-1)*.281,z=i<3?-.14:.14
     b.oval([x,.236,z],[.132,.115,.124],(_,v)=>blend('#edb479',c,v),0,.39)
     if(n==='鲜贝肉')b.line([[-.12,.01],[0,.115],[.12,.015]].map(([a,h])=>[x+a,.229+h,z+.048]),.024,'#ff8328')
   }
 }else if(n==='鲜蟹肉'){
   for(let i=0;i<11;i++)b.oval([.28*sin(i*2.4),.188+.087*(i%3),.157*cos(i*2.4)],[.153,.06,.062],(_,v)=>blend('#fff3da',c,v**3),.37*sin(i))
 }else{
   for(let j=-1;j<=1;j++){
     const x=j*.25
     b.oval([x,.265,0],[.157,.112,.28],(_,v)=>blend('#6b7381','#ffe3cc',v),-.46,.44)
     for(let k=-2;k<=2;k++)b.line([[x-.101,.35,k*.085-.03],[x,.369,k*.085],[x+.102,.304,k*.085-.03]],.009,'#d2a384')
   }
 }
}
function meats(b:Parts,n:string,c:string){
 if(n.includes('肉馅')){
   for(let i=0;i<26;i++){
     const x=(i%9-4)*.085,y=.176+Math.floor(i/9)*.095
     b.line(Array.from({length:12},(_,j)=>[x+.026*sin(2.6*j+i),y+.023*cos(j*2+i),j*.045-.25]),.043,i%4?c:'#feada1')
   }
 }else if(n==='生鸭肉'||n==='生鸡肉'||n==='熟鸡肉'){
   const duck=n==='生鸭肉'
   for(const i of [-1,1]){
     const x=.187*i
     b.oval([x,.253,0],[.181,.141,.271],(_,v)=>blend(c,duck?'#efab74':'#ffda9c',v*.54),-.33*i,.45,20)
     for(let j=-2;j<=2;j++){
       const z=j*.071
       b.line([-.105,0,.105].map(t=>[x+t,.259+.137*Math.sqrt(1-(t/.18)**2-(z/.267)**2)-t*.21*i,z]),.007,duck?'#bc693c':n==='熟鸡肉'?'#a85824':'#f9be95')
     }
   }
 }else if(/鸡|鸭/.test(n)){
   for(let i=-1;i<=1;i++){
     const wing=n.includes('翅'),x=i*.269
     b.oval([x-.031,.267,.052],[.118,.136,.191],(_,v)=>blend(c,'#ffe6b5',v*.32),.21,.39)
     b.oval([x+.041,.346,-.085],[.074,.134,.089],c,-.44)
     if(wing)b.oval([x+.052,.401,-.132],[.107,.037,.046],c,.42)
     else for(const s of [-1,1])b.oval([x+.076+s*.026,.466,-.107],[.036,.046,.047],'#fff4db')
   }
 }else if(n.includes('排骨')){
   for(let i=-2;i<=2;i++){
     const x=i*.165
     b.block([x,.267,0],[.158,.239,.49],c,.046,0,.053*i)
     b.oval([x,.228,.243],[.048,.051,.021],'#fff0c6')
     b.oval([x,.228,.261],[.026,.029,.01],'#db9987')
     b.oval([x,.377,-.17],[.042,.119,.048],'#ffedcc')
   }
 }else{
   const sheep=n.includes('羊')
   for(let j=0;j<3;j++){
     const y=.184+j*.109,x=.034*sin(j*2)
     b.block([x,y,0],[.783,.115,.512],c,.044)
     b.line(Array.from({length:15},(_,i)=>[x+(i-7)*.051,y+.011*sin(1.3*i+j),.255]),sheep?.012:.022,'#ffe0ca')
     if(j===2)for(let i=-3;i<=3;i++)b.line([[x+i*.094,y+.054,-.224],[x+i*.094-.025,y+.061,0],[x+i*.094+.028,y+.056,.231]],.009,'#ffd6b9')
   }
 }
}
function buns(b:Parts,n:string,c:string){
 for(let j=0;j<6;j++){
   const x=(j%3-1)*.291,z=j<3?-.144:.144
   if(n==='冻年糕'||n==='速冻馒头'){
     b.block([x,.23,z],[.245,n==='冻年糕'?.105:.228,.245],c,n==='冻年糕'?.021:.104)
   }else if(n==='冷冻花卷'){
     b.line(Array.from({length:48},(_,i)=>[x+.086*cos(i*.58),.157+.0048*i,z+.086*sin(i*.58)]),.042,c)
   }else if(n==='速冻烧卖'||n==='速冻包子'){
     const shao=n==='速冻烧卖'
     b.patch((u,v)=>{
       const a=u*tau,r=.127*(1+.112*cos(10*a)*v)*(shao?.85+.12*cos(v*PI*2):sin(v*PI)**.54)
       return [x+r*cos(a),.13+.261*v,z+r*sin(a)]
     },(_,v)=>blend('#e6b877',c,v),32,12)
     if(shao)for(let i=0;i<7;i++)b.oval([x+.057*cos(i*2.4),.397,z+.058*sin(i*2.4)],[.037,.032,.033],i%2?'#b96829':'#e6b450')
     else b.oval([x,.389,z],[.044,.021,.044],'#ffc981')
   }else{
     b.oval([x,.259,z],[.128,.132,.128],(_,v)=>blend('#bb844b',c,.44+v*.65),0,.45,18)
     if(n!=='速冻汤圆')for(let i=0;i<8;i++)b.oval([x+.111*sin(i*2.4),.318,z+.111*cos(i*2.4)],[.011,.012,.015],i%2?'#945738':'#fff5cb',0,.62,6)
   }
 }
}
export function meal(b:Parts,{name:n,color:c,shape,group}:Entry){
 if(shape==='buns')return buns(b,n,c)
 if(n.startsWith('切开'))return cutFruit(b,n,c)
 if(/鱿鱼|贝肉|贝柱|蟹肉|鱼片/.test(n))return seafood(b,n,c)
 if((group===1||group===3||n==='熟鸡肉')&&!/黄油|芝士/.test(n))return meats(b,n,c)
 if(n==='三明治'){
   for(const [i,c] of ['#c77a2e','#ffdc8e','#5bb839','#ed5637','#ffe451','#ffffff','#efb057'].entries()){
     b.block([0,.156+i*.049,0],[.671,.057,.451],c,.023,.047*sin(3*i))
   }
 }else if(n==='饭团'){
   for(const x of [-.2,.2]){
     b.patch((u,v)=>{
       const a=u*tau,r=.193*(1-.32*cos(3*a))*(sin(v*PI)**.12)
       return [x+r*sin(a),.294-r*cos(a),.36*v-.18]
     },c,28,10)
     b.block([x,.211,0],[.159,.172,.373],'#213e32')
   }
 }else if(n==='剩米饭'){
   b.oval([0,.225,0],[.407,.164,.264],'#eacb99')
   for(let i=0;i<134;i++){
     const v=i/134,r=Math.sqrt(1-v*v)
     b.oval([.406*r*sin(i*2.4),.225+.161*v,.264*r*cos(i*2.4)],[.048,.021,.028],i%3?c:'#ffecce',sin(i),.54,6)
   }
 }else if(n==='熟面条'){
   for(let j=0;j<21;j++)b.line(Array.from({length:17},(_,i)=>[.342*cos(i*.4+j)+.048*sin(i+j),.169+.011*j+.03*sin(i+j),.226*sin(i*.4+j)]),.019,j%3?c:'#ffb947')
 }else if(n==='凉拌菜'){
   for(let i=0;i<28;i++){
     const a=2.4*i
     b.block([.206*sin(a),.164+.046*(i%5),.13*cos(a)],[.36,.045,.048],['#339739','#fa7228','#cbeb85','#69472b'][i%4],.014,a,.22*sin(a))
   }
 }else if(n==='即食沙拉'){
   b.oval([0,.185,0],[.385,.093,.246],'#77ad2e')
   for(let i=0;i<21;i++){
     const a=2.4*i,x=.307*sin(a),z=.181*cos(a)
     if(i%4===0)b.oval([x,.251,z],[.078,.08,.076],'#ff3c28',0,.28)
     else b.patch((u,v)=>[x+.129*cos(a)*(2*v-1)+.098*sin(a)*u,.134+u*(.199+.042*sin(14*v)),z+.13*sin(a)*(2*v-1)-.103*cos(a)*u],(_,v)=>blend('#66b129','#d2ef6e',v),6,10)
   }
 }else if(/拼盘|剩菜/.test(n)){
   const palette=n==='水果拼盘'?['#fe493a','#ffb427','#aace36','#83408b']:n==='剩菜'?['#b15a27','#e88c38','#65ab2c','#ead683']:['#5cb724','#ed4123','#b4dd38','#f1d46f']
   for(let i=0;i<29;i++){
     const p:Point=[.33*sin(i*2.4),.185+.07*(i%4),.208*cos(i*2.4)]
     if(i%3===0)b.oval(p,[.112,.069,.082],palette[i%4],sin(i))
     else b.block(p,[.139,.092,.122],palette[i%4],.025,i,sin(i))
   }
 }else{
   const thin=n==='鲜豆皮',cheese=n==='冷冻芝士',butter=n==='冷冻黄油'
   const count=thin?7:cheese?4:butter?1:2
   for(let j=0;j<count;j++)b.block([0,.126+(j+.5)*.31/count,0],[.753,.305/count,.491],c,.022,.054*sin(j))
   if(cheese)for(let i=0;i<7;i++)b.oval([.304*sin(i*2.4),.439,.16*cos(i*2.4)],[.039,.005,.026],'#dc7911')
   if(!butter&&!thin&&!cheese)for(let i=-2;i<=2;i++)b.line([[i*.12,.438,-.218],[i*.12,.438,.213]],.004,'#c0985c')
 }
}
