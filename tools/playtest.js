// A real-time offline run of the packaged game. No debug camera, time
// acceleration, teleporting or writes to the game state.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1512,height:900},deviceScaleFactor:2,offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())})
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))})
 const shot=id=>p.screenshot({path:'previews/live-'+id+'.jpg',quality:94,type:'jpeg',scale:'css'})
 await p.goto(pathToFileURL('Ptica.html').href,{waitUntil:'commit'})
 await p.locator('#loading img').waitFor({state:'visible'})
 await shot('arrival')
 await p.waitForFunction(()=>window.ptica?.ready,null,{timeout:60000})
 await p.mouse.click(710,420)
 await p.evaluate(()=>{
   const frames=[],log=[],issues=[]
   const {f,world,tiles}=window.ptica
   let prev=0,last=0,returns=0,leaving=false,next=0,flight=0,peak=0,maxStep=0
   function inspect(t){
     const {elapsed,x,y,z,hits,returning}=f
     if(prev){
       frames.push(t-prev)
       maxStep=Math.max(maxStep,elapsed-last)
     }
     prev=t;last=elapsed
     if(!Number.isFinite(x+y+z)||y>world.ceiling+.01||y<world.floor(x,z)+.49)issues.push(elapsed)
     if(returning&&!leaving)returns++
     leaving=returning
     if(elapsed>=next){
        const state=tiles.stats()
        peak=Math.max(peak,state.loaded)
        log.push({elapsed,x,y,z,hits,returning,visited:state.visited,scale:window.ptica.screen.scale()})
        next=elapsed+.99
     }
     flight=requestAnimationFrame(inspect)
   }
   const wall=performance.now(),start=f.elapsed
   flight=requestAnimationFrame(inspect)
   window.getFlightTest=()=>{
     cancelAnimationFrame(flight)
     const duration=(performance.now()-wall)/1000
     frames.sort((a,b)=>a-b)
     const q=k=>+frames[Math.floor(k*(frames.length-1))].toFixed(2)
     return {duration,simulated:f.elapsed-start,frames:frames.length,averageFPS:+(frames.length/duration).toFixed(2),
       median:q(.5),p95:q(.95),p99:q(.99),longest:q(1),maxStep,returns,contacts:f.hits,
       audio:window.ptica.audio.state(),tiles:tiles.stats(),peak,issues,log}
   }
 })
 const wait=async t=>p.waitForFunction(t=>window.ptica.f.elapsed>=t,t,{timeout:40000})
 async function hold(t,code,duration){
   await wait(t)
   await p.keyboard.down(code)
   await wait(t+duration)
   await p.keyboard.up(code)
 }
 await wait(2);await shot('departure')
 await wait(13);await shot('museum')
 await wait(23);await shot('harbour')
 await wait(28);await shot('water')
 await wait(36);await shot('return')
 await hold(37,'ArrowRight',.45)
 await hold(40,'ArrowDown',.35)
 await wait(43);await shot('street')
 await p.setViewportSize({width:1024,height:730})
 await hold(46,'ArrowLeft',.67)
 await hold(49,'ArrowUp',.68)
 await wait(51);await shot('resize')
 await p.setViewportSize({width:1512,height:900})
 await p.keyboard.press('KeyM')
 await wait(55);await p.keyboard.press('KeyM')
 await wait(64);await shot('outlook')
 await wait(69)
 const result=await p.evaluate(()=>window.getFlightTest())
 result.errors=errors
 await writeFile('previews/playtest.json',JSON.stringify(result,null,2))
 console.log({...result,log:undefined})
 assert.equal(result.issues.length+errors.length+result.tiles.failures.length,0)
 assert.equal(result.audio,'running')
 assert.ok(result.simulated>65&&result.returns>0&&result.contacts>0)
}finally{await browser.close()}
