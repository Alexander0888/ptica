import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const server=await createServer({server:{host:'127.0.0.1',port:5317}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',headless:true})
 const page=await browser.newPage()
 await page.goto(server.resolvedUrls.local[0]+'credits.txt')
 const result=await page.evaluate(async()=>{
   const {soundscape}=await import('/src/audio.js')
   const rate=48000
   let t=0
   const ctx=new OfflineAudioContext(2,rate*6,rate)
   const audio=soundscape(ctx,()=>t)
   audio.enable()
   const floor=()=>t<4?3.1:0
   for(let j=0;j<360;j++){
     t=j/60
     if(j===60)audio.impact('wall')
     if(j===240)audio.impact('water')
     if(j===300)audio.mute()
     audio.update({x:0,y:5,z:0,pitch:0,turn:0,roll:0,yaw:0,elapsed:t},{floor},j>=120&&j<180?{x:3,y:4,z:0,vx:0,vz:8,bus:true}:null)
   }
   const buffer=await ctx.startRendering()
   function measure(start,end){
     const rms=[],peak=[]
     for(let c=0;c<2;c++){
       const samples=buffer.getChannelData(c)
       let total=0,max=0
       for(let i=Math.round(rate*start);i<rate*end;i++){
         total+=samples[i]**2;max=Math.max(max,Math.abs(samples[i]))
       }
       rms.push(+Math.sqrt(total/((end-start)*rate)).toFixed(5))
       peak.push(+max.toFixed(4))
     }
     return {rms,peak}
   }
   const aac=!!window.AudioEncoder&&(await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:160000})).supported
   return {ambient:measure(.4,.9),impact:measure(1,1.15),busRight:measure(2.35,2.9),water:measure(4,4.15),muted:measure(5.7,6),all:measure(0,6),aac}
 })
 console.log(result)
 await fs.writeFile('previews/audio.json',JSON.stringify(result,null,2))
 assert.ok(result.ambient.rms[0]>.002)
 assert.ok(result.impact.rms[0]>1.5*result.ambient.rms[0])
 assert.ok(result.water.rms[0]>1.5*result.ambient.rms[0])
 assert.ok(result.busRight.rms[1]>result.busRight.rms[0]*1.15)
 assert.ok(Math.max(...result.all.peak)<.99)
 assert.ok(Math.max(...result.muted.peak)<.001)
}finally{await browser?.close();await server.close()}
