// 只在可见区域之间补齐边框缝隙。空白处仍然退回，不根据标准答案吸附。
export type DropRect={z:number,left:number,right:number,top:number,bottom:number}
export function nearestZone(x:number,y:number,rects:DropRect[],margin:number){
 let distance=Infinity,zone=-1
 for(const rect of rects){
   const dx=Math.max(0,rect.left-x,x-rect.right)
   const dy=Math.max(0,rect.top-y,y-rect.bottom)
   const d=Math.hypot(dx,dy)
   if(d===0)return rect.z
   if(d<=margin&&d<distance){zone=rect.z;distance=d}
 }
 return zone
}

// 冷冻门架的可用宽高与原来的冰棒模型尺寸无关。只压缩过厚包装的纵深。
export function freezerRackFit([w,h,d]:number[]){
 const scale=Math.min(2.49/w,1.06/h,1.65)
 return {scale,depth:Math.min(1,.445/(scale*d))}
}
