import {foods} from './foods'
import type {Pictures} from './Challenge'
import './pantry.css'

// 用同一套模型缩略图绘制小菜筐，避免额外创建 WebGL 画布。
export function Crate({ids,images,open}:{ids:number[],images:Pictures,open?:(id:number)=>void}){
 return <span className="crate">{ids.map(id=>open?
  <button key={id} title={foods[id][0]} onClick={()=>open(id)}><img alt={foods[id][0]} src={images[id]}/></button>:
  <img key={id} src={images[id]} alt={foods[id][0]}/>)}</span>
}

