// 正式部署使用相对路径，离线单页把脚本、样式和图集全部内联。
import {readFileSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
const read=path=>readFileSync('dist/'+path,'utf8')
function styles(path){
 return read(path).replace(/url\(["']?([^"')]+\.webp)["']?\)/g,(_,src)=>{
   const asset=src.startsWith('/')?src.slice(1):join(dirname(path),src)
   return 'url(data:image/webp;base64,'+readFileSync(join('dist',asset)).toString('base64')+')'
 })
}
// 单文件版内联标签图标，导航直接读取同一个地址。
const page=read('index.html').replace(/href="\.\/([^"]+\.svg)"/,(_,path)=>
 'href="data:image/svg+xml;base64,'+readFileSync(join('dist',path)).toString('base64')+'"')
if(!page.includes('data:image/svg+xml;base64,'))throw Error('冰箱图标内联失败')
console.info('[构建] 已内联标签页与导航共用的冰箱图标')
const html=page.replace(/<script[^>]*src="\.?\/([^"]+)"[^>]*><\/script>/,(_,path)=>'<script type="module">'+read(path).replace(/<\/script/gi,'<\\/script')+'</script>').replace(/<link[^>]*href="\.?\/([^"]+\.css)"[^>]*>/,(_,path)=>'<style>'+styles(path)+'</style>')
if(!html.includes('<style>')||!html.includes('data:image/webp;base64,')||html.length<100000)throw Error('资源内联失败，请检查构建路径')
writeFileSync('dist/fridge-lab.html',html)
console.info('[构建] 已导出含图鉴的离线版 dist/fridge-lab.html')
