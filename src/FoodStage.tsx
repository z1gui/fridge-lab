import * as T from 'three'
import {useFrame,useThree,Canvas} from '@react-three/fiber'
import {useLayoutEffect,useMemo,useRef,useState,type RefObject,type PointerEvent} from 'react'
import {RotateCcw,Rotate3d,Pause,Minus,Plus} from 'lucide-react'
import {ageModel} from './timeModel'
import './foodStage.css'

const start={x:.24,y:-.26,zoom:1,panX:0,panY:0}
const minimum=.7,maximum=2.4
function makeView(){
 return {...start,target:{...start},vx:0,vy:0,auto:false,refresh:()=>{}}
}
type View=ReturnType<typeof makeView>

// 只有一条惯性曲线，两组在同一帧读取相同角度。暂停后不再请求绘制。
function Motion({view,reduced}:{view:View,reduced:boolean}){
 const invalidate=useThree(state=>state.invalidate)
 useLayoutEffect(()=>{
   view.refresh=invalidate
   return ()=>{view.refresh=()=>{}}
 },[view,invalidate])
 useFrame((_,dt)=>{
   const t=Math.min(.05,dt),decay=Math.exp(-6*t)
   const goal=view.target
   goal.y+=(view.vy+(view.auto?.64:0))*t
   goal.x+=view.vx*t
   view.vx*=decay;view.vy*=decay
   let moving=view.auto||Math.abs(view.vx)+Math.abs(view.vy)>.008
   for(const axis of ['x','y','zoom','panX','panY'] as const){
     const d=goal[axis]-view[axis]
     if(reduced||Math.abs(d)<.0004)view[axis]=goal[axis]
     else{
       view[axis]+=d*(1-Math.exp(-21*t))
       moving=true
     }
   }
   if(moving)invalidate()
   else view.vx=view.vy=0
 },-1)
 return null
}

// 在原始表面上求最大旋转半径，细长的食材也能充分利用视口。按原模型缓存，不随时间缩放。
const framing=new WeakMap<T.Group,{center:T.Vector3,radius:number}>()
function measure(source:T.Group,copy:T.Group){
 const prior=framing.get(source)
 if(prior)return prior
 copy.updateMatrixWorld(true)
 const bounds=new T.Box3()
 copy.traverseVisible(m=>{if(m instanceof T.Mesh)bounds.expandByObject(m,true)})
 const center=bounds.getCenter(new T.Vector3()),vertex=new T.Vector3()
 let squared=0
 copy.traverseVisible(m=>{
   if(!(m instanceof T.Mesh))return
   const pos=m.geometry.attributes.position
   for(let i=0;i<pos.count;i++){
     vertex.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld)
     squared=Math.max(squared,vertex.distanceToSquared(center))
   }
 })
 const frame={center,radius:Math.max(.01,Math.sqrt(squared))}
 framing.set(source,frame)
 return frame
}
function Showcase({source,view,id,age,side}:{side:number,id:number,age:number,source:T.Group,view:View}){
 const invalidate=useThree(state=>state.invalidate)
 const display=useMemo(()=>{
   const copy=source.clone()
   copy.visible=true;copy.position.setScalar(0);copy.rotation.set(0,0,0);copy.scale.setScalar(1)
   copy.traverse(m=>{
     if(m instanceof T.Mesh&&(!m.material.visible||m.geometry.type==='PlaneGeometry'&&m.rotation.x< -1))m.visible=false
   })
   const {center,radius}=measure(source,copy)
   copy.position.sub(center)
   const pivot=new T.Group();pivot.add(copy)
   pivot.scale.setScalar(.85/radius)
   return {pivot,model:ageModel(copy,id,side)}
 },[source,id,side])
 useLayoutEffect(()=>()=>display.model.dispose(),[display])
 useLayoutEffect(()=>{display.model.apply(age);invalidate()},[display,age,invalidate])
 useFrame(({size,camera})=>{
   display.pivot.rotation.set(view.x,view.y,0,'XYZ')
   const zoom=Math.min(size.width/(side?2:1),size.height)*view.zoom/2
   if(!zoom)return
   display.pivot.position.set((side*(size.width/4+3))/zoom+view.panX/view.zoom,view.panY/view.zoom,0)
   if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
 })
 return <primitive object={display.pivot} dispose={null}/>
}

type Touch={x:number,y:number,at:number}
type Props={
 stage:RefObject<HTMLDivElement|null>,source:T.Group,id:number,age:number,otherAge?:number,
 reduced:boolean,onReady:()=>void
}
export function FoodStage({stage,source,id,age,otherAge,reduced,onReady}:Props){
 const view=useMemo(makeView,[])
 const points=useRef(new Map<number,Touch>()).current
 const velocity=useRef({x:0,y:0})
 const [auto,spin]=useState(false),[percent,show]=useState(100)
 const dual=otherAge!==undefined
 // 移动量按视口短边归一化。缩回原倍率时回到中心，双组在同一位置看细节。
 function pan(dx:number,dy:number){
   const el=stage.current!
   const unit=2/Math.max(1,Math.min(el.clientWidth/(dual?2:1),el.clientHeight))
   const reach=Math.max(0,view.target.zoom-1)*.92
   view.target.panX=T.MathUtils.clamp(view.target.panX+dx*unit,-reach,reach)
   view.target.panY=T.MathUtils.clamp(view.target.panY-dy*unit,-reach,reach)
   view.refresh()
 }
 function zoom(factor:number){
   const value=T.MathUtils.clamp(view.target.zoom*factor,minimum,maximum)
   view.target.zoom=value
   pan(0,0);show(Math.round(value*100))
 }
 function rotate(on:boolean){
   spin(on);view.auto=on;view.vx=view.vy=0
   view.refresh()
 }
 function reset(){
   rotate(false)
   // 复位走最短弧，避免连续转动多圈后反向回卷。
   for(const axis of ['x','y'] as const){
     const delta=start[axis]-view[axis]
     view.target[axis]=view[axis]+Math.atan2(Math.sin(delta),Math.cos(delta))
   }
   view.target.zoom=1;pan(0,0);show(100)
   console.debug('[食材展台] 复位',id)
 }
 useLayoutEffect(()=>{
   const el=stage.current!
   const wheel=(event:WheelEvent)=>{
     event.preventDefault()
     const amount=event.deltaY*(event.deltaMode===1?16:1)
     zoom(Math.exp(-T.MathUtils.clamp(amount,-180,180)*.0016))
   }
   el.addEventListener('wheel',wheel,{passive:false})
   return ()=>el.removeEventListener('wheel',wheel)
 },[view,stage,dual])
 function release(e:PointerEvent<HTMLDivElement>){
   const last=points.get(e.pointerId)
   if(!last)return
   points.delete(e.pointerId)
   if(!points.size&&!reduced&&e.type==='pointerup'&&e.timeStamp-last.at<90){
     view.vx=velocity.current.x;view.vy=velocity.current.y;view.refresh()
   }
   velocity.current={x:0,y:0}
 }
 return <div className="showroom" data-enlarged={percent>100}>
   <div className="spin" ref={stage} tabIndex={0} role="group" aria-label="拖动或方向键旋转，滚轮或双指缩放，放大后按住 Shift 拖动或双指平移，双击复位"
     onDoubleClick={reset}
     onKeyDown={e=>{
       if(e.key==='Home')reset()
       else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?1/1.2:1.2)
       else if(e.key.startsWith('Arrow')){
         rotate(false)
         view.target.y+=e.key==='ArrowLeft'?-.26:e.key==='ArrowRight'?.26:0
         view.target.x+=e.key==='ArrowUp'?-.26:e.key==='ArrowDown'?.26:0
       }else return
       e.preventDefault();view.refresh()
     }}
     onPointerDown={e=>{
       if(e.button!==0||points.size>=2)return
       rotate(false)
       e.currentTarget.setPointerCapture(e.pointerId)
       points.set(e.pointerId,{x:e.clientX,y:e.clientY,at:e.timeStamp})
       velocity.current={x:0,y:0}
     }}
     onPointerMove={e=>{
       const prev=points.get(e.pointerId)
       if(!prev)return
       if(points.size===2){
         const other=Array.from(points.values()).find(p=>p!==prev)!
         const before=Math.hypot(prev.x-other.x,prev.y-other.y)
         const after=Math.hypot(e.clientX-other.x,e.clientY-other.y)
         if(before>8&&after>8)zoom(after/before)
         pan((e.clientX-prev.x)/2,(e.clientY-prev.y)/2)
       }else if(e.shiftKey&&view.target.zoom>1){
         pan(e.clientX-prev.x,e.clientY-prev.y)
         velocity.current={x:0,y:0}
       }else{
         const scale=5/Math.max(210,Math.min(e.currentTarget.clientWidth,e.currentTarget.clientHeight))
         const dx=(e.clientY-prev.y)*scale,dy=(e.clientX-prev.x)*scale
         view.target.x+=dx;view.target.y+=dy
         const dt=Math.max(12,e.timeStamp-prev.at)/1000
         velocity.current.x=T.MathUtils.clamp(dx/dt,-4,4)
         velocity.current.y=T.MathUtils.clamp(dy/dt,-5,5)
         view.refresh()
       }
       prev.x=e.clientX;prev.y=e.clientY;prev.at=e.timeStamp
     }} onLostPointerCapture={release} onPointerUp={release} onPointerCancel={release}>
     <Canvas frameloop="demand" orthographic camera={{position:[0,0,5],near:.1,far:20}} dpr={[1,1.75]}
       onCreated={({gl})=>{gl.localClippingEnabled=true;onReady()}}>
       <hemisphereLight args={['white','#c4d9ff',1.65]}/>
       <directionalLight color="#fff6ee" position={[-4,5,4]} intensity={2.25}/>
       <directionalLight color="#ecf7ff" position={[3,2,-3]} intensity={1.5}/>
       <Motion view={view} reduced={reduced}/>
       <Showcase {...{source,view,id,age}} side={dual?-1:0}/>
       {dual&&<Showcase {...{source,view,id}} age={otherAge} side={1}/>}
     </Canvas>
   </div>
   <div className="spinTip" role="group" aria-label="食材视角">
     <button className="autoTurn" aria-label={auto?'暂停旋转':'自动旋转'} aria-pressed={auto} onClick={()=>rotate(!auto)}>
       {auto?<Pause size={18}/>:<Rotate3d size={19}/>}<span>{auto?'暂停':dual?'同步旋转':'自动旋转'}</span>
     </button>
     <button aria-label="缩小食材" disabled={percent<=70} onClick={()=>zoom(1/1.2)}><Minus size={17}/></button>
     <output aria-label="放大倍率">{percent}%</output>
     <button aria-label="放大食材" disabled={percent>=240} onClick={()=>zoom(1.2)}><Plus size={17}/></button>
     <button aria-label="复位食材" title="复位视角" onClick={reset}><RotateCcw size={17}/></button>
   </div>
 </div>
}
