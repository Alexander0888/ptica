import {overlap} from './fleet.js'
import {zone} from './network.js'
import {assignTimetable,scheduledPose} from '../src/timetable.js'
import {readFile,writeFile} from 'node:fs/promises'
export async function fleetCheck(name='public/timetable.json',hz=40){
 const data=JSON.parse(await readFile(name))
 const batches=[[],[],[],[],[]]
 assignTimetable(data,batches)
 const n=Math.round(data.period*.1*hz)
 let collisions=0,examples=[],samples=0,maximum=0,least=Infinity
 for(let k=0;k<n;k++){
   const cells=new Map(),t=k/hz
   let count=0
   for(let type=0;type<5;type++)for(const a of batches[type]){
      const p=scheduledPose(a,t)
      if(!p)continue
      p.bus=type>=3;p.name=a.route.name;p.id=data.tracks.indexOf(a.route)
      samples++;count++
      const x=Math.floor(p.x/15),z=Math.floor(p.z/15),key=x*65536+z
      for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
         const group=cells.get(key+i*65536+j)
         if(!group)continue
         for(const q of group)if(overlap(p,q,p.bus,q.bus,0)){
            if(examples.length<5)examples.push([p.id,q.id,t,p.x,p.z])
            collisions++
         }
      }
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push(p)
   }
   maximum=Math.max(maximum,count);least=Math.min(least,count)
 }
 const ends=data.tracks.filter(q=>!q.closed).flatMap(q=>[zone(q.coords[0]/100,q.coords[2]/100),zone(q.coords.at(-3)/100,q.coords.at(-1)/100)])
 return {seconds:data.period*.1,hz,tracks:data.tracks.length,loops:data.tracks.filter(q=>q.closed).length,minOutside:+Math.min(...ends).toFixed(1),count:[least,maximum],samples,collisions,examples}
}
if(process.argv[1]?.endsWith('/fleet-check.js')){
 const result=await fleetCheck(process.argv[2],+process.env.HZ||40)
 console.log(result)
 await writeFile('previews/traffic.json',JSON.stringify(result,null,2))
 if(result.collisions||result.minOutside<90)process.exitCode=1
}
