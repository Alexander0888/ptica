import {Scene} from 'three'
import s from '../public/streets.json' with{type:'json'}
import {fixedWorld} from './fixed-world.js'
import {pilot,step} from '../src/flight.js'
import {traffic} from '../src/traffic.js'
import {mobileObstacles} from '../src/mobile.js'
import timetable from '../public/timetable.json' with{type:'json'}
s.timetable=timetable
const w=await fixedWorld()
for(const y of [5.55,8.24]){
   const time={value:0}
   const flow=traffic(new Scene(),s,time,w)
   mobileObstacles(w,flow.obstacles,[],time)
   const log=[]
   for(const at of Array.from({length:41},(_,i)=>6+i*.125)){
      const f=pilot({x:-329.91,y,z:-75,yaw:Math.atan2(-.69,29.85),pitch:0,elapsed:at})
      for(let i=0;i<182&&!f.hits;i++){
        if(i%5===0){
          time.value=f.elapsed
          flow.update(f.elapsed,f)
        }
        step(f,{},w)
      }
      log.push([at,f.lastImpact||'clear',+f.z.toFixed(1)])
   }
   console.log(y,'clear',log.filter(q=>q[1]==='clear').length,'of',log.length,'contacts',[...new Set(log.map(q=>q[1]))])
   if(log.some(item=>item[1]!=='clear'&&(item[1]!=='vehicle'||y>8))||!log.some(l=>l[1]==='clear'))process.exitCode=1
}
