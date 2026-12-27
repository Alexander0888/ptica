import {chromium,webkit} from 'playwright'
import {preview} from 'vite'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import os from 'node:os'
import assert from 'node:assert/strict'
const file=process.env.FILE
const live=process.env.GAME_URL
const server=file||live?null:await preview({preview:{host:'127.0.0.1',port:5388}})
const target=file?pathToFileURL(file).href:live||server.resolvedUrls.local[0]
fs.mkdirSync('previews',{recursive:true})
const safari=process.env.BROWSER==='webkit'
let browser
try{
 browser=safari?await webkit.launch({executablePath:os.homedir()+'/Library/Caches/ms-playwright/webkit-2388/pw_run.sh'}):await chromium.launch({
   channel:'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('console',e=>{if(['error','warning'].includes(e.type())){console.error(e.text().slice(0,350));if(e.type()==='error')errors.push(e.text().slice(0,100))}})
 page.on('pageerror',e=>{errors.push(String(e));console.warn(e)})
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 page.on('requestfailed',r=>errors.push(r.url()))
 if(file)page.on('request',r=>{
    if(/^https?:/i.test(r.url()))errors.push('Network request from standalone '+r.url())
 })
 const start=Date.now()
 await page.goto(target)
 await page.waitForFunction(()=>window.ptica?.ready,null,{timeout:live?180000:45000})
 const ready=Date.now()-start
 const result=await page.evaluate(()=>window.ptica.loaded)
 console.log('first ready',ready,'loaded',Date.now()-start,result)
 assert.equal(result.failures.length,0)
 assert.equal(result.distant,result.available)
 assert.ok(result.loaded>0&&result.structures>0)
 if(live)await page.screenshot({path:'previews/published-'+(safari?'webkit':'chrome')+'.jpg',quality:93})
 const state=()=>page.evaluate(()=>({...window.ptica.f,audio:window.ptica.audio.state()}))
 const a=await state()
 console.log('renderer',await page.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return [gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),document.querySelector('#loading').hidden,window.ptica.world.ceiling]
 }))
 await page.keyboard.down('ArrowUp')
 await page.keyboard.down('ArrowRight')
 await page.waitForTimeout(620)
 await page.keyboard.up('ArrowUp')
 await page.keyboard.up('ArrowRight')
 const b=await state()
 await page.waitForTimeout(980)
 const c=await state()
 console.log('steering',{elapsed:b.elapsed-a.elapsed,pitch:b.pitch-a.pitch,bank:b.roll,yaw:b.yaw-a.yaw,settled:c.roll,pitchHold:c.pitch-b.pitch,sound:c.audio})
 assert.ok(b.pitch>a.pitch&&b.yaw>a.yaw&&b.roll>0&&Math.abs(c.roll)<.09)
 assert.equal(c.audio,'running')
 const stats=await page.evaluate(async()=>{
   const times=[]
   const t0=window.ptica.f.elapsed
   const start=performance.now()
   let prev=start
   do{
     await new Promise(requestAnimationFrame)
     const t=performance.now();times.push(t-prev);prev=t
   }while(prev-start<4200)
   times.sort((a,b)=>a-b)
   return {fps:1000*times.length/(prev-start),median:times[Math.floor(times.length/2)],p95:times[Math.floor(times.length*.95)],simSec:window.ptica.f.elapsed-t0}
 })
 console.log('rendering',stats)
 const impacts=await page.evaluate(async()=>{
   const {f}=window.ptica,old=f.hits
   Object.assign(f,{x:-520,y:2,z:868,yaw:1.64,pitch:-Math.PI/2,roll:0,turn:0})
   for(let i=0;i<10&&f.hits===old;i++)await new Promise(requestAnimationFrame)
   return [f.hits-old,f.pitch,f.y]
 })
 console.log('water bounce',impacts)
 assert.ok(impacts[0]===1&&impacts[1]>0)
 const under=await page.evaluate(async()=>{
   const {f}=window.ptica
   const hits=f.hits
   // Choose the open clearance above double-deckers and below the bridge.
   Object.assign(f,{x:-329.91,y:8.24,z:-75,yaw:Math.atan2(-.69,29.85),pitch:0,roll:0,turn:0})
   while(f.z>-125&&f.hits===hits)await new Promise(requestAnimationFrame)
   return [f.hits-hits,f.z,f.y,f.hits>hits?f.lastImpact:null]
 })
 console.log('bridge passage',under)
 assert.equal(under[0],0)
 console.log('errors',errors)
 assert.equal(errors.length,0)
 const end=await page.evaluate(()=>window.ptica.tiles.stats())
 assert.equal(end.failures.length,0)
 fs.writeFileSync('previews/'+(live?'published-':'check-')+(safari?'webkit':'chrome')+'.json',JSON.stringify({ready,result,stats,impacts,under,end,errors},null,2))
}finally{
 await browser?.close()
 await server?.close()
}
