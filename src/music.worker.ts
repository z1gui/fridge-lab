import {music} from './score'
// 每小节依次合成并在专用线程拼成循环，主线程只接收最终波形。
const pcm=music()
console.info('[配乐] 16 小节合成完成')
self.postMessage(pcm,{transfer:[pcm.buffer]})
