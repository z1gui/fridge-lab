import * as T from 'three'
import atlas from './textures/food.jpg?inline'
import room from './textures/kitchen.jpg?inline'

// 使用同一厨房图生成柔化的反射环境，亮窗用于勾勒金属和玻璃轮廓。
export function kitchen(scene:T.Scene){
  const tex=new T.TextureLoader().load(room,img=>{
    const c=document.createElement('canvas');c.width=1536;c.height=768
    const ctx=c.getContext('2d')!
    ctx.fillStyle='#e7ded2';ctx.fillRect(0,0,1536,768)
    for(let i=0;i<3;i++)ctx.drawImage(img.image as HTMLImageElement,i*512,160,512,395)
    ctx.fillStyle='#9b8674';ctx.fillRect(0,555,1536,213)
    for(const x of [40,485,923,1250]){
      ctx.fillStyle='#fffef6';ctx.fillRect(x,65,113,440)
      ctx.fillStyle='#6c635b';ctx.fillRect(x+50,65,5,440)
    }
    env.image=c;env.needsUpdate=true
    console.info('[厨房] 环境反射已加载')
  },undefined,e=>console.warn('[厨房] 环境反射加载失败',e))
  const env=new T.Texture()
  env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace
  scene.environment=env;scene.environmentIntensity=.68
  return ()=>{scene.environment=null;tex.dispose();env.dispose()}
}

// 拉丝细纹按水平走向排列，叠加宽幅明暗变化以模拟轧制钢板。
function steel(){
 const c=document.createElement('canvas');c.width=512;c.height=1024
 const ctx=c.getContext('2d')!
 for(let j=0;j<c.height;j++){
   const v=190+Math.random()*38
   ctx.fillStyle='rgb('+v+','+v+','+v+')';ctx.fillRect(0,j,512,1)
 }
 const g=ctx.createLinearGradient(0,0,512,12)
 for(const [i,v] of [0,.28,.05,.12,.01,.2,0].entries()){
   g.addColorStop(i/6,'rgba(45,40,34,'+v+')')
 }
 ctx.fillStyle=g;ctx.fillRect(0,0,512,1024)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return new T.MeshStandardMaterial({map,metalness:.8,roughness:.305,bumpMap:map,bumpScale:.0018})
}
export const inox=steel()
export const rim=new T.MeshStandardMaterial({color:'#d4d5d3',metalness:.8,roughness:.2})
export const clear=new T.MeshPhysicalMaterial({color:'#d1e8ed',transparent:true,opacity:.21,roughness:.075,depthWrite:false,clearcoat:1,reflectivity:.85})
// 图集使用独立 UV 范围，留出边缘避免远处混入相邻纹理。
const loader=new T.TextureLoader()
const maps:T.Texture[]=[]
const sheet=loader.load(atlas,()=>{maps.forEach(m=>m.needsUpdate=true);console.info('[材质] 食材纹理已加载')},undefined,e=>console.error('[材质] 图集无法读取',e))
sheet.colorSpace=T.SRGBColorSpace
export function organic(index:number,roughness:number,bumpScale:number,color='#ffffff'){
 const map=sheet.clone();maps.push(map)
 map.repeat.set(.475,.475);map.offset.set(.012+index%2*.5,index<2?.512:.012);map.anisotropy=4
 return new T.MeshStandardMaterial({color,map,bumpMap:map,bumpScale,roughness})
}
