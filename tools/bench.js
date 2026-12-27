import {chromium} from 'playwright'
import {preview} from 'vite'
import fs from 'node:fs'
const server=await preview({preview:{host:'127.0.0.1',port:5318}})
let browser
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling']})
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:+process.env.DPR||1})
 page.on('pageerror',e=>console.warn(e.message))
 await page.goto(server.resolvedUrls.local[0])
 await page.waitForFunction(()=>window.ptica?.ready)
 console.log(await page.evaluate(()=>window.ptica.loaded))
 const data={}
 for(const [id,x,y,z,yaw,pitch] of [
   ['skyline',-125,299,-52,2.84,-.46],
   ['overPark',-75,144,-25,-1.8,-.48],
   ['Nathan',64,12,447,-.07,0],
   ['birdLake',-225,24,-118,1.54,-.012],
   ['pier',-408,34,856, .51,-.05],
   ['underpass',-328,5.55,-20,-.026,0],
   ['underpassClear',-328,8.24,-20,-.026,0],
 ]){
   const stats=await page.evaluate(async([x,y,z,yaw,pitch])=>{
     const f=window.ptica.f
     Object.assign(f,{x,y,z,yaw,pitch,roll:0,turn:0,returning:false})
     const raf=()=>new Promise(requestAnimationFrame)
     for(let i=0;i<4;i++)await raf()
     const start=performance.now(),hits=f.hits,sim=f.elapsed,dt=[]
     let prev=start
     do{
       await raf()
       const end=performance.now()
       dt.push(end-prev)
       prev=end
     }while(prev-start<3450)
     dt.sort((a,b)=>a-b)
     return {width:document.querySelector('canvas').width,fps:Math.round(dt.length*10000/(prev-start))/10,p95:+dt[Math.floor(dt.length*.95)].toFixed(2),wall:(prev-start)/1000,sim:f.elapsed-sim,hits:f.hits-hits}
   },[x,y,z,yaw,pitch])
   data[id]=stats
   console.log(id,stats)
 }
 fs.writeFileSync('previews/performance'+(process.env.DPR==='2'?'-retina':'')+'.json',JSON.stringify(data,null,2))
}finally{await browser?.close();await server.close()}
