import {readTemperatures,saveTemperatures,zonesConfig} from './temperatureSettings'
import {onProfileChange} from './localProfiles'
import {TipBoard} from './TipBoard'
import {Crate} from './Pantry'
import {Catalog} from './FoodCatalog'
import {cycleMs,restock} from './challengeRules'
import {isRoom} from './catalog'
import {FoodViewer,type Exhibit} from './FoodViewer'
import {FridgeIcon,usePersonality} from './Personality'
import {useThree} from '@react-three/fiber'
import React,{useMemo,useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Canvas,useFrame} from '@react-three/fiber'
import {BookOpen,StickyNote,CircleHelp,Minus,Plus,RotateCcw,ZoomIn,ZoomOut,X,ChevronRight,Snowflake,Thermometer,MousePointer2,ArrowLeft,ArrowUpRight,SlidersHorizontal} from 'lucide-react'
import * as T from 'three'
import {build,prepareFood} from './model'
import './style.css'
import {Challenge,useGameItems,type GameState,type Placement,type Pictures,type PictureLoader} from './Challenge'
import {Trophy,Timer} from 'lucide-react'

import {cue,installSound,SoundSwitch} from './sound'
import {foods} from './foods'
const zoneOf=(i:number)=>isRoom(i)?-1:foods[i][1].startsWith('冷冻')?1:0
const GUIDE=foods.length,HELP=GUIDE+1,TIPS=GUIDE+2,REVEAL_NOTE=GUIDE+3
function target(obj:T.Object3D|null):string {
 return obj?obj.userData.action??target(obj.parent):''
}
type NotePoint={x:number,y:number,visible:boolean}
type Props={notePoint:React.RefObject<(()=>NotePoint)|null>,revealing:boolean,inspect:React.RefObject<((id:number)=>Exhibit)|null>,game:GameState,rackView:boolean,doors:boolean[],temps:number[],zoom:number,selected:number,act:(s:string)=>void,openNote:()=>void,turn:React.RefObject<number>}
function Scene({notePoint,revealing,inspect,game,rackView,doors,temps,zoom,selected,act,turn,openNote}:Props){
 const model=useMemo(build,[])
 const {root,foods:items,doors:panels,floats}=model
 useGameItems(model,game)
 const playing=game.playing
 const note=useMemo(()=>root.getObjectByName('freshNote')!,[root])
 const projected=useMemo(()=>new T.Vector3(),[])
 const [hover,set]=useState('')
 const scale=useRef(1),lens=useRef(0)
 const zone=doors.findIndex(Boolean)
 const reduced=useMemo(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches,[])
 useEffect(()=>{
   // 设定温度同步到门上的电子屏
   temps.slice(0,2).forEach((t,i)=>{
    const mat=(root.getObjectByName(i?'freeze':'display') as T.Mesh).material as T.MeshBasicMaterial
    const ctx=(mat.map!.image as HTMLCanvasElement).getContext('2d')!
    ctx.clearRect(0,0,512,128);ctx.fillText(String(t).padStart(2,'0')+'°',256,100,510);mat.map!.needsUpdate=true
   })
 },[temps,root])
 // 取当前 3D 坐标，门架、缩放和旋转后的模型都从原位飞出。
 const camera=useThree(s=>s.camera)
 usePersonality(root,panels,model.eyes,playing?game.opened:doors,reduced,game.reaction)
 React.useLayoutEffect(()=>{
   inspect.current=id=>{
     const source=prepareFood(items[id])
     if(!source.parent||isRoom(id)){
       const box=document.querySelector('.homeCrate')?.getBoundingClientRect()
       return {source,x:box?box.left+box.width/2:innerWidth*.74,y:box?box.top+box.height/2:innerHeight*.45,width:80}
     }
     const bounds=new T.Box3().setFromObject(source)
     const center=bounds.getCenter(new T.Vector3()).project(camera)
     return {source,x:(center.x+1)*innerWidth/2,y:(1-center.y)*innerHeight/2,width:bounds.getSize(new T.Vector3()).x*camera.zoom}
   }
   return ()=>{inspect.current=null}
 },[camera,items,inspect])
 // 两个入口读取同一张便利贴的实时投影。开门遮住纸面时先让镜头退回，等门转正。
 const viewport=useThree(s=>s.gl.domElement)
 function locateNote(){
   const rect=viewport.getBoundingClientRect()
   camera.updateMatrixWorld()
   note.getWorldPosition(projected).project(camera)
   return {
     x:rect.left+(projected.x+1)*rect.width/2,y:rect.top+(1-projected.y)*rect.height/2,
     visible:Math.abs(projected.x)<.95&&Math.abs(projected.y)<.95&&panels[0].rotation.y+root.rotation.y<1.25
   }
 }
 React.useLayoutEffect(()=>{
   notePoint.current=locateNote
   return ()=>{notePoint.current=null}
 },[notePoint,note,camera,viewport])
 // 先转动门轴，再将镜头对准所选内胆。动画中切换区域时从当前位置继续。
 useFrame(({camera,size,clock},dt)=>{
   const ease=(a:number,b:number,s=7)=>reduced?b:T.MathUtils.damp(a,b,s,Math.min(dt,.064))
   const w=size.width,h=size.height,portrait=w/h<.95
   // DOM 放置区和模型共享同一屏幕坐标，切换模式只移动镜头与门轴。
   const box=playing?game.board.current?.getBoundingClientRect():null
   const anyOpen=game.opened.some(Boolean)
   panels.forEach((door,i)=>{
     door.rotation.y=ease(door.rotation.y,playing?(game.opened[i]?2.78:0):doors[i]?2.44:0,6.4)
     door.userData.light.intensity=door.rotation.y*.77
   })
   const opened=zone>=0
   const cover=opened?T.MathUtils.smoothstep(panels[zone].rotation.y,.42,2.23):0
   const home=Math.min(h/(portrait?10.55:9.79),w/(portrait?6.15:5.4))
   const fit=Math.min(h/(zone===0?5.67:3.28),w/(portrait?4.02:zone===1?7.05:8.25))
   const framing=box?Math.min(box.width/6.96,box.height/6.44):T.MathUtils.lerp(home,fit,cover)
   scale.current=ease(scale.current,playing?1:zoom)
   lens.current=ease(lens.current||home,framing,9)
   const factor=lens.current*scale.current
   camera.zoom=factor;camera.updateProjectionMatrix()
   camera.rotation.x=ease(camera.rotation.x,playing?-.037:-Math.atan2(2.3,15))
   camera.position.y=-Math.tan(camera.rotation.x)*camera.position.z
   root.rotation.y=ease(root.rotation.y,playing?(anyOpen?.072:.235):turn.current)
   const point=selected>=0?items[selected]:null
   const center=portrait?(rackView?3.06:.07):point?.userData.rack?2.23:1.27
   root.position.x=ease(root.position.x,box?(box.left+box.width/2-w/2)/framing-(anyOpen?1.56:0):opened?-center:portrait?-.48:0)
   const y=zone===1?-2.11:.94
   root.position.y=ease(root.position.y,box?(h/2-box.top-box.height/2)/framing:opened?-y-.014*h/framing:-(portrait?.042:.072)*h/home)
   // 仅在用户请求时读取画布矩形，避免平时逐帧测量布局。
   if(!playing&&revealing&&panels.every(door=>door.rotation.y<.09))openNote()
   floats.forEach((f,i)=>{
     const time=reduced?0:clock.elapsedTime
     const [x,v,z,angle]=[[-.344,.034,1.26,.31],[.396,.054,1.18,-.41],[-.316,-.218,1.48,-.43],[.308,-.207,1.66,.34]][i]
     f.position.set(x*w/factor,v*h/factor+.11*Math.sin(time*1.25+i*1.5),0)
     f.rotation.set(.15,.28*Math.sin(time*.6+i),angle+.06*Math.cos(time+i))
     f.scale.setScalar(ease(f.scale.x,playing||opened||portrait||i===3?0:z*home/factor,9))
     f.visible=f.scale.x>.005
   })
   // 将真实模型投影到交互层，命中区域随镜头、门轴和食材重新排列同步。
   if(box&&game.board.current){
     camera.updateMatrixWorld()
     game.board.current.querySelectorAll<HTMLElement>('[data-spot]').forEach(hit=>{
       const item=items[Number(hit.dataset.spot)]
       if(!item.visible)return
       item.getWorldPosition(projected)
       projected.y+=item.userData.hitHeight*.5
       projected.project(camera)
       const x=(projected.x+1)*w/2-box.left,y=(1-projected.y)*h/2-box.top
       hit.style.left=x.toFixed(1)+'px';hit.style.top=y.toFixed(1)+'px'
       hit.style.width=Math.max(34,item.userData.hitWidth*factor+5).toFixed(1)+'px'
       hit.style.height=Math.max(33,item.userData.hitHeight*factor+5).toFixed(1)+'px'
     })
   }
   items.forEach((item,i)=>{
     if(!item.visible)return
     const hot=!playing&&(zoneOf(i)===1?temps[1]>-18:temps[0]>4||temps[0]<0)
     const active=!playing&&(hover==='food'+i||selected===i)
     item.scale.setScalar(ease(item.scale.x,playing?(item.userData.targetScale??1):(item.userData.homeScale??1)*(active?1.044:1)))
     if(!playing&&item.userData.homeDepth)item.scale.z*=item.userData.homeDepth
     item.traverse(m=>{
      if(m instanceof T.Mesh && m.material.emissive && !m.material.transparent)m.material.emissive.setHex(hot?0x732000:active?0x181507:0)
     })
   })
 })
 return <><hemisphereLight args={['#ffffff','#c3daff',1.6]}/><directionalLight castShadow shadow-mapSize={[2048,2048]} shadow-normalBias={.012} shadow-intensity={.46} shadow-bias={-.00025} shadow-radius={3} color='#fff8f2' position={[-5,6,4]} intensity={1.97}/><directionalLight position={[3,2,-4]} intensity={.68}/>
 {floats.map(f=><primitive key={f.uuid} object={f}/>)}
 <directionalLight position={[2,2,6]} intensity={.72}/>
 <primitive object={root} onPointerMove={(e:any)=>{const s=target(e.object);set(s)
   const tip=document.getElementById('foodTip')
   if(tip&&e.pointerType==='mouse'){
     tip.hidden=s!=='tips'&&!s.startsWith('food')
     if(!tip.hidden){
       tip.textContent=s==='tips'?'点开看看保鲜技巧':foods[Number(s.slice(4))][0]
       tip.style.left=Math.min(innerWidth-100,e.clientX+14)+'px'
       tip.style.top=Math.max(8,e.clientY-42)+'px'
     }
   }
   document.body.style.cursor=s?'pointer':''}}
 onPointerOut={()=>{const tip=document.getElementById('foodTip');if(tip)tip.hidden=true;set('');document.body.style.cursor=''}}
 onClick={(e:any)=>{e.stopPropagation();if(e.delta>=6)return
   const action=target(e.object)
   if(action==='tips')openNote()
   else act(action)}}/></>
}
function App(){
 useEffect(installSound,[])
 const [play,startGame]=useState(['#challenge','#spot'].includes(location.hash))
 useEffect(()=>{const sync=()=>startGame(['#challenge','#spot'].includes(location.hash));window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync)},[])
 const [doors,D]=useState([false,false]),[temps,Tp]=useState(readTemperatures),[zoom,Z]=useState(1),[page,P]=useState(-1)
 const [stock,stocked]=useState(()=>restock())
 const [roomGuide,setRoomGuide]=useState(false)
 const load=useRef<PictureLoader|null>(null)
 // 浏览器后台可能暂停计时；回来后按实际时间补货。查看模型时等退出再交换。
 const due=useRef(Date.now()+cycleMs)
 useEffect(()=>{
   if(play||page!==-1)return
   let timer=0
   const refresh=()=>{
     clearTimeout(timer)
     const now=Date.now()
     if(now>=due.current){stocked(old=>restock(old));due.current=now+cycleMs}
     timer=window.setTimeout(refresh,due.current-now)
   }
   refresh();document.addEventListener('visibilitychange',refresh)
   return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',refresh)}
 },[play,page])
 const [rackView,R]=useState(false)
 const [compare,setCompare]=useState(false)
 const [lab,setLab]=useState(false)
 const [settings,S]=useState(false)
 const zone=doors.findIndex(Boolean)
 const turn=useRef(.235),drag=useRef<number|null>(null)
 const inspect=useRef<((id:number)=>Exhibit)|null>(null)
 // 图鉴在展台下保持挂载，关闭展台时原来的筛选、键盘焦点和滚动位置都能保留。
 const [card,setCard]=useState<{id:number,el:HTMLButtonElement}|null>(null)
 const browsing=page===GUIDE
 const selected=browsing?(card?.id??-1):page>=0&&page<GUIDE?page:-1
 const openCard=React.useCallback((id:number,el:HTMLButtonElement)=>{
   cue('pick',0,id%4);setLab(false);setCompare(false);setCard({id,el})
   console.info('[图鉴] 立体查看',foods[id][0])
 },[])
 function exhibit(id:number){
   const info=inspect.current!(id)
   if(!browsing||!card?.el.isConnected)return info
   const r=card.el.getBoundingClientRect()
   return {...info,x:r.left+r.width/2,y:r.top+r.height*.38,width:r.width*.68}
 }
 const zoomBy=(by:number)=>Z(z=>Math.max(.8,Math.min(1.65,z+by)))
 function focus(i:number){
   const tip=document.getElementById('foodTip');if(tip)tip.hidden=true
   setCompare(false);setLab(false);R(false);D([i===0,i===1]);turn.current=i<0?.235:.09;Z(1);P(-1);S(false)
   console.info('[镜头]',i<0?'全景':i?'冷冻':'冷藏')
 }
 const lastTip=useRef('')
 useEffect(()=>onProfileChange(()=>{Tp(readTemperatures());lastTip.current=''}),[])
 const notePoint=useRef<(()=>NotePoint)|null>(null)
 const tipOrigin=useRef({x:0,y:0})
 const [reveal,setReveal]=useState(false)
 const previewNote=page===REVEAL_NOTE||(page===TIPS&&reveal)
 function openTips(){
   const point=notePoint.current?.()
   if(!point?.visible){
     setReveal(true);S(false);P(REVEAL_NOTE);return
   }
   setReveal(page===REVEAL_NOTE)
   tipOrigin.current=point
   const hint=document.getElementById('foodTip')
   if(hint)hint.hidden=true
   document.body.style.cursor=''
   P(TIPS);S(false);cue('pick')
   console.info('[保鲜技巧] 打开便签')
 }
 const act=(s:string,simulate=false,dual=false)=>{
   if(!s)return
   const id=Number(s.replace(/^[a-z]+/,''))
   if(s.startsWith('door'))focus(doors[id]?-1:id)
   else {cue('pick',0,id%4);focus(zoneOf(id));R(stock.slots.includes(id)?stock.slots.indexOf(id)>=11:foods[id][1].includes('门架'));P(id);setLab(simulate);setCompare(dual);console.info('[食材]',foods[id][0])}
 }
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{if(!play&&!browsing&&page!==TIPS&&selected<0&&e.key==='Escape'){if(settings)S(false);else if(page>=0)P(-1);else focus(-1)}}
   window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
 },[page,settings,play,selected])
 function adjust(i:number,d:number){
   cue(d>0?'up':'down')
   const next=[...temps];next[i]+=d;Tp(next);saveTemperatures(next);console.info('[温控] 设定值',next)
 }
 const note=[temps[2]>=30?'室温偏高，菜筐应避开阳光和热源。':'',temps[0]>4?'冷藏偏暖，鲜奶和生肉等易腐食材建议保持在 4°C 或以下。':temps[0]<0?'冷藏低于冰点，蔬菜可能受冻。':'',temps[1]>-18?'冷冻偏暖，建议调至 −18°C 或以下。':''].filter(Boolean).join(' ')
 const board=useRef<HTMLElement>(null)
 const [placed,place]=useState<Placement[]>([])
 const [images,ready]=useState<Pictures>({})
 const [opened,setOpened]=useState([false,false])
 // 以门轴目标状态为准，覆盖键盘、点击模型、图鉴选取和进入挑战时的自动开门。
 const lastDoors=useRef([false,false])
 useEffect(()=>{
   const current=play?opened:doors
   current.forEach((open,i)=>{
     if(open!==lastDoors.current[i])cue(open?'open':'close',i*.066,i?-3:0)
   })
   lastDoors.current=current
 },[play,doors,opened])
 const autoOpen=useRef<number|undefined>(undefined)
 const toggle=(i:number)=>{
   window.clearTimeout(autoOpen.current)
   setOpened(old=>old.map((open,j)=>i===j?!open:open))
 }
 function prepareBoard(enter:boolean){
   window.clearTimeout(autoOpen.current)
   setOpened([false,false])
   if(!enter){place([]);return}
   console.info('[挑战] 切换到放置视角')
   const delay=matchMedia('(prefers-reduced-motion: reduce)').matches?0:360
   autoOpen.current=window.setTimeout(()=>setOpened([true,true]),delay)
 }
 useEffect(()=>{
   if(!play)prepareBoard(false)
   return()=>window.clearTimeout(autoOpen.current)
 },[play])
 const [reaction,reactTo]=useState<boolean>()
 const game={stock,load,roomTemp:temps[2],reaction,reactTo,playing:play,board,placed,opened,ready}
 return <main className={play?'inGame inside':zone<0?'home':'inside'}>
 <div className="sky"><h1>冰箱使用指南</h1>{['✦','✧','✦','✦','✧','✦'].map((s,i)=><i key={i}>{s}</i>)}</div>
 <header><button className="brand" aria-label="Fridge Lab，返回冰箱全景" onClick={()=>focus(-1)}><FridgeIcon/>Fridge Lab</button>
 <nav><button className="play" onClick={()=>{P(-1);S(false);document.body.style.cursor="";location.hash='challenge';startGame(true)}}><Trophy size={18}/>放置挑战</button><button onClick={()=>{setRoomGuide(false);P(GUIDE);S(false)}}><BookOpen size={18}/>食材图鉴</button><button className="tipsOpen" aria-label="保鲜技巧" onClick={openTips}><StickyNote size={18}/>保鲜技巧</button><button onClick={()=>{S(!settings);P(-1)}} aria-label="温度设置"><SlidersHorizontal size={19}/><span>调温</span></button><button aria-label="操作说明" onClick={()=>{P(HELP);S(false)}}><CircleHelp size={21}/></button><SoundSwitch/></nav></header>
 <section className="stage" onWheel={e=>zoomBy(e.deltaY>0?-.06:.06)} onPointerDown={e=>{drag.current=e.clientX}} onPointerUp={()=>drag.current=null} onPointerLeave={()=>drag.current=null} onPointerMove={e=>{if(drag.current!=null&&e.buttons){turn.current=Math.max(-.35,Math.min(.65,turn.current+(e.clientX-drag.current)*.006));drag.current=e.clientX}}}>
 {/* 弹出展台时保留冰箱画布，暂停被遮挡的背景动画。 */}
 <Canvas frameloop={browsing||page===TIPS||selected>=0?'demand':'always'} shadows orthographic camera={{position:[0,2.3,15],near:.1,far:60}} dpr={[1,2]} gl={{antialias:true,alpha:true}} fallback={<p>请开启 WebGL 以查看冰箱</p>}>
 <Scene openNote={openTips} revealing={page===REVEAL_NOTE} notePoint={notePoint}
   doors={previewNote?[false,false]:doors} zoom={previewNote?1:zoom} {...{inspect,game,rackView,temps,selected,act,turn}}/></Canvas>
 </section>
 {play?<Challenge {...game} setDoors={setOpened} prepare={prepareBoard} place={place} toggle={toggle} images={images} exit={()=>{history.replaceState(null,'',location.pathname+location.search);startGame(false)}}/>:<>
 {zone<0?<div className="calls">{['冷藏室','冷冻室'].map((name,i)=><button key={i} onClick={()=>focus(i)}><span>{i?<Snowflake/>:<Thermometer/>}</span>{name}<small>{temps[i]}°C</small><ArrowUpRight size={17}/></button>)}</div>:<div className="switch"><button onClick={()=>focus(-1)}><ArrowLeft size={18}/>全景</button>{['冷藏室','冷冻室'].map((n,i)=><button key={n} aria-pressed={zone===i} onClick={()=>focus(i)}>{n} {temps[i]}°C</button>)}</div>}
 {zone>=0&&<button className="rack" onClick={()=>{P(-1);R(!rackView);Z(1)}}>{rackView?'查看箱内':'查看门架'} <ArrowUpRight size={16}/></button>}
 <div id="foodTip" hidden/>
 {zone<0&&<div className="homeCrate">
   <Crate ids={stock.room} images={images} open={i=>act('food'+i)}/>
   <button title="查看全部室温食材，每 5 分钟轮换" onClick={()=>{setRoomGuide(true);P(GUIDE);S(false)}}>室温菜筐 · {temps[2]}°C</button>
 </div>}
 <aside>
 {browsing&&<Catalog room={roomGuide} open={openCard} close={()=>{setCard(null);P(-1)}}/>}
 {selected>=0&&inspect.current&&<FoodViewer key={selected} {...{temps,lab,setLab,compare,setCompare}}
   change={i=>{if(browsing&&card){cue('pick',0,i%4);setCard({...card,id:i})}else act('food'+i,true,compare)}}
   id={selected} get={exhibit} close={guide=>{if(browsing)setCard(null);else{setRoomGuide(false);P(guide?GUIDE:-1)}}}/>}
 {page===TIPS&&<TipBoard origin={tipOrigin.current} last={lastTip} close={()=>P(-1)}/>}
 {page===HELP&&<div className="card detail"><button className="close" aria-label="关闭" onClick={()=>P(-1)}><X size={19}/></button>
 <h2>操作说明</h2><p>冰箱和室温菜筐每 5 分钟换一批食材，可以从图鉴查看全部。点黄色便利贴抽取保鲜技巧，也可以写下自己的技巧。点上门或下门，镜头会推近对应温区。再次点已打开的门或选择全景即可返回。</p><p>点选食材，拖动模型可旋转查看，滚轮或双指缩放，双击复位，按 Esc 收起。左右拖动旋转冰箱，滚轮缩放，点击回转箭头复位视角。</p><p>用加减按钮调整模拟设定温度。实际箱温请使用温度计测量。</p><a href="https://www.cfs.gov.hk/sc_chi/consumer_zone/safefood_all/five_keys_apply_store.html" target="_blank" rel="noreferrer">查看食品贮存指南 ↗</a>
 </div>}
 {settings&&<div className="card temp"><button className="close" aria-label="关闭温控" onClick={()=>S(false)}><X size={18}/></button><h2>温度设置</h2>
 {temps.map((t,i)=><div className="row" key={i}>{i===1?<Snowflake/>:<Thermometer/>}{['冷藏室','冷冻室','室温'][i]}
 <button aria-label={(['冷藏','冷冻','室温'][i])+'降温'} disabled={t<=zonesConfig[i].min} onClick={()=>adjust(i,-1)}><Minus/></button><strong>{t}°C</strong><button aria-label={(['冷藏','冷冻','室温'][i])+'升温'} disabled={t>=zonesConfig[i].max} onClick={()=>adjust(i,1)}><Plus/></button></div>)}
 {note&&<small role="status">{note}</small>}</div>}
 </aside>
 <footer><div className="bar">
 <button title="缩小" onClick={()=>zoomBy(-.15)}><ZoomOut/></button><button title="放大" onClick={()=>zoomBy(.15)}><ZoomIn/></button><button title="复位视角" onClick={()=>{Z(1);turn.current=zone<0?.235:.09}}><RotateCcw/></button></div></footer>
 <div className="hint"><MousePointer2 size={15}/> <span>{zone<0?'点击冰箱门，探索保鲜秘密':'点击食材，查看保存方法'}</span><button className="labQuick" onClick={()=>act(zone===1?'food10':'food3',true)}><Timer size={16}/>时间实验</button></div>
 </>}
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
