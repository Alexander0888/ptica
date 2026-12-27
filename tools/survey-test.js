import {chromium} from 'playwright'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5471}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',headless:true})
 const p=await browser.newPage({viewport:{width:960,height:600}})
 p.on('pageerror',e=>console.error(e.message))
 await p.goto(server.resolvedUrls.local[0]+'?capture')
 await p.waitForFunction(()=>window.ptica?.ready)
 const log=await p.evaluate(async()=>{
   const {step,pilot,inside,edge}=await import('/src/flight.js')
   const {world,tiles,flow,boats}=window.ptica
   // This harness steps physics independently of requestAnimationFrame.
   // Move ships and road traffic on the same clock as the pilot.
   const {mobileObstacles}=await import('/src/mobile.js')
   const time={value:0}
   mobileObstacles(world,flow.obstacles,boats.jobs,time)
   const errors=[],result=[],delays={}
   const starts=[
     {x:208,y:340,z:145,pitch:-Math.PI/2},
     {x:-219,y:84,z:587,pitch:-Math.PI/2},
     {x:-388,y:40,z:702,pitch:-.22,yaw:.24},
     {x:-520,y:28,z:384,pitch:-.02,yaw:1.57},
     {x:201,y:135,z:291,pitch:.04,yaw:0},
     {x:82,y:37,z:464,pitch:-.12,yaw:0},
     {x:366,y:36,z:685,pitch:.13,yaw:-.28},
     {x:-28,y:124,z:104,pitch:-.46,yaw:2.6}
   ]
   let vehicleSamples=0
   for(const [i,opts] of starts.entries()){
      await tiles.load(opts)
      const f=pilot({...opts,elapsed:i*90})
      let max=0,slow=0,under=0,depth=0,bad=0,leap=0
      const trail=[]
      for(let j=0;j<120*90;j++){
         const {x,y,z}=f
         if(j%4===0&&y<70){
            time.value=f.elapsed
            flow.update(f.elapsed,f)
            boats.update(f.elapsed)
            vehicleSamples+=flow.obstacles.length
         }
         step(f,{},world)
         if(j%240===0&&tiles.stats().available>tiles.stats().loaded)await tiles.load(f)
         const dist=Math.hypot(f.x-x,f.y-y,f.z-z)
         if((j%120===0||dist>1.5)&&trail.length<150)trail.push([j/120,f.hits,Math.round(f.x),Math.round(f.y),Math.round(f.z)])
         leap=Math.max(leap,dist)
         if(dist<.01)slow++
         if(!Number.isFinite(dist))bad++
         if(f.y+.01<world.floor(f.x,f.z)+.5||f.y>world.ceiling+.01){under++;depth=Math.max(depth,world.floor(f.x,f.z)+.5-f.y)}
         if(!inside(f.x,f.z,world.boundary))max=Math.max(max,edge(f.x,f.z,world.boundary).distance)
      }
      result.push([i,Math.round(max),f.hits,slow,under,+depth.toFixed(2),bad,+leap.toFixed(3)])
      if(f.hits>40||slow>20||under>1||bad||max>90||leap>1.5){errors.push(i);delays[i]=trail}
   }
   return {tiles:tiles.stats(),result,vehicleSamples,errors,delays:errors.length?delays:undefined}
 })
 const {writeFile}=await import('node:fs/promises')
 await writeFile('previews/survey.json',JSON.stringify(log,null,2))
 console.log(JSON.stringify({...log,delays:undefined}))
 if(log.errors.length||log.tiles.failures.length||!log.vehicleSamples)process.exitCode=1
}finally{await browser?.close();await server.close()}
