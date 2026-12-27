import d from '../public/district.json' with {type:'json'}
import s from '../public/streets.json' with {type:'json'}
import {makeWorld} from '../src/collision.js'
import {bridgeData} from '../src/bridges.js'
import {pilot,step,inside} from '../src/flight.js'
const spans=bridgeData(s),w=makeWorld(d,s,spans.solids)
const good=[]
for(const [x,h,z,a,width,len] of spans.sections){
 if(h>11||len<2.3||!inside(x,z,w.boundary))continue
 for(let beta=-.8;beta<.9;beta+=.2){
  const yaw=Math.PI-a+Math.PI/2+beta
  let total=0,last
  for(const half of [8,12,20,28,35,45,55,65,80]){
    const f=pilot({x:x-half*Math.sin(yaw),y:5.55,z:z+half*Math.cos(yaw),yaw,pitch:0})
    const start=[f.x,5.55,f.z]
    for(let i=0;i<half*7.2;i++)step(f,{},w)
    if(f.hits)break
    total=half*2
    last=start.concat(x,5.55,z)
  }
  if(total>10)good.push({total,last,width,len})
 }
}
for(const o of good.sort((a,b)=>b.total-a.total||b.width-a.width).slice(0,7))console.log(o.total,o.last.map(v=>v.toFixed(2)).join(','),o.width,o.len)
