import {tipsApi} from './server.mjs'

// 开发环境共用正式接口，开发记录放在独立目录，禁止静态读取。
export default {
 server:{
   // 多个本机预览地址可以代理到同一服务，避免多进程写同一份数据。
   proxy:process.env.TIPS_PROXY?{'/api':process.env.TIPS_PROXY}:undefined,
   fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/data/**','**/dev-data/**']}},
 plugins:[{name:'fresh-tips',configureServer(server){
   if(process.env.TIPS_PROXY)return
   const api=tipsApi('dev-data')
   server.middlewares.use((req,res,next)=>req.url.startsWith('/api/')?api(req,res):next())
 }}]
}
