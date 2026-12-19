import {useEffect,useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'

// 导航和标签页共用同一张静态矢量图，缩放时保留眼睛高光和腮红。
export function FridgeIcon(){
 const fridgeIcon=document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href
 return <img className="fridgeIcon" src={fridgeIcon} alt="" draggable={false}/>
}

// 门上的电子脸和挑战模式共用画法。坐标归一化后再限制瞳孔的行程。
function drawFace(canvas:HTMLCanvasElement,x:number,y:number,blink:boolean,ok?:boolean){
 const c=canvas.getContext('2d')!
 c.clearRect(0,0,400,180)
 c.lineCap='round';c.lineWidth=11
 const ink='#132e63'
 function oval(a:number,b:number,w:number,h:number,color:string){
   c.fillStyle=color;c.beginPath();c.ellipse(a,b,w,h,0,0,Math.PI*2);c.fill()
 }
 function arc(a:number,b:number,w:number,h:number,color=ink){
   c.strokeStyle=color;c.beginPath();c.moveTo(a-w,b);c.quadraticCurveTo(a,b+h,a+w,b);c.stroke()
 }
 for(const s of [-1,1]){
   const a=200+s*102
   oval(a+s*30,127,30,14,'#ff908e')
   if(ok===true||blink)arc(a,85,33,blink?5:-62)
   else{
     oval(a,74,45,54,ink);oval(a,74,38,47,'white')
     const u=a+x*14,v=77+y*15
     oval(u,v,24,31,ink);oval(u-7,v-13,9,10,'white');oval(u+9,v+8,4,4,'#a4eaff')
   }
 }
 if(ok===true){
   c.fillStyle=ink;c.beginPath();c.roundRect(156,95,88,63,[9,9,44,44]);c.fill()
   c.save();c.clip();oval(200,154,32,22,'#ff8185');c.restore()
 }else if(ok===false){
   arc(200,139,28,-38)
   c.fillStyle='#44bcff';c.beginPath();c.moveTo(355,15);c.bezierCurveTo(314,75,394,75,355,15);c.fill()
 }else arc(200,102,32,43)
}
function faceCanvas(){
 const canvas=document.createElement('canvas')
 canvas.width=400;canvas.height=180
 drawFace(canvas,0,0,false)
 return canvas
}
export function doorFace(){
 const map=new T.CanvasTexture(faceCanvas())
 map.colorSpace=T.SRGBColorSpace
 return map
}
export function ChallengeFace({ok,tries}:{ok?:boolean,tries:number}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
   drawFace(ref.current!,0,0,false,ok)
 },[ok,tries])
 return <canvas aria-hidden ref={ref} width="400" height="180" key={tries}
   className={'buddy '+(ok===undefined?'':ok?'cheer':'oops')}/>
}

// 每次开门只触发一阵冷雾，复用贴图和精灵，避免影响食材拾取。
function mist(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=128
 const c=canvas.getContext('2d')!,g=c.createRadialGradient(64,64,0,64,64,64)
 g.addColorStop(0,'white');g.addColorStop(.45,'#d6faffab');g.addColorStop(1,'#bcefff00')
 c.fillStyle=g;c.fillRect(0,0,128,128)
 const map=new T.CanvasTexture(canvas)
 const group=new T.Group()
 const clouds=Array.from({length:18},()=>{
   const puff=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}))
   puff.raycast=()=>{};group.add(puff)
   return puff
 })
 group.visible=false
 return {group,clouds,start:-10,open:false}
}
export function usePersonality(root:T.Group,doors:T.Group[],map:T.CanvasTexture,opened:boolean[],reduced:boolean,reaction?:boolean){
 const fog=useMemo(()=>[mist(),mist()],[root])
 const gaze=useMemo(()=>new T.Vector3(),[])
 const screen=useMemo(()=>root.getObjectByName('eyes')!,[root])
 const eye=useRef({x:0,y:0,blink:false})
 useEffect(()=>{
   fog.forEach(f=>root.add(f.group))
   return ()=>fog.forEach(f=>{
     root.remove(f.group);f.clouds[0].material.map?.dispose()
     f.clouds.forEach(p=>p.material.dispose())
   })
 },[root,fog])
 // 上门关闭时，直接在门面显示放置结果。
 useEffect(()=>{
   drawFace(map.image as HTMLCanvasElement,eye.current.x,eye.current.y,false,reaction)
   map.needsUpdate=true
 },[reaction,map])
 useFrame(({pointer,camera,clock,size},dt)=>{
   if(reduced)return
   const t=clock.elapsedTime
   if(reaction===undefined&&doors[0].rotation.y<1.45){
     screen.getWorldPosition(gaze).project(camera)
     const a=(pointer.x-gaze.x)*size.width,b=(gaze.y-pointer.y)*size.height
     const length=Math.max(255,Math.hypot(a,b)),e=eye.current
     const x=T.MathUtils.damp(e.x,a/length,12,dt),y=T.MathUtils.damp(e.y,b/length,12,dt)
     const blink=(t+1)%4.3<.14
     if(Math.abs(e.x-x)+Math.abs(e.y-y)>.012||blink!==e.blink){
       drawFace(map.image as HTMLCanvasElement,x,y,blink);map.needsUpdate=true
       Object.assign(e,{x,y,blink})
     }
   }
   fog.forEach((f,i)=>{
     if(opened[i]&&!f.open)f.start=t+.13
     f.open=opened[i]
     const age=t-f.start
     f.group.visible=f.open&&age>=0&&age<1.85
     if(!f.group.visible)return
     f.clouds.forEach((p,j)=>{
       const u=T.MathUtils.clamp((age-(j%6)*.085)/1.4,0,1)
       const x=((j*7)%18)/17-.5
       p.position.set(x*(2.6+u*1.6),doors[i].position.y+(j%3-1)*(i?.44:1.06)-u*u*.85,1.32+u*1.65)
       p.scale.set(1+u*1.65,.56+u,1)
       p.material.opacity=Math.sin(u*Math.PI)*(i?.54:.39)
     })
   })
 })
}
