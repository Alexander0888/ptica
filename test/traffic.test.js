import test from 'node:test'
import assert from 'node:assert/strict'
import {rng} from '../src/lib.js'
import {routes} from '../src/traffic.js'
import {alongLane,makeConvoys} from '../src/lanes.js'
import s from '../public/streets.json' with{type:'json'}

const cars=Array.from({length:5},()=>[])
const trips=makeConvoys(routes(s).lines.filter(l=>!l.l),rng(411),cars)
test('both halves of Nathan Road are connected for over a kilometre',()=>{
 assert.equal(trips.filter(t=>t.name==='Nathan Road'&&t.length>1000).length,2)
})
test('northbound traffic stays on the left in two-way streets',()=>{
 const lane={length:120,closed:false,parts:[{x:0,z:0,dx:0,dz:-1,at:0,one:0,w:6}]}
 const {x,z,dx,dz}=alongLane(lane,40,-1,false)
 assert.ok(x<-1&&Math.abs(z+40)<.01&&dx===0&&dz===-1)
})
test('convoys retain their spacing after an hour of game time',()=>{
 const carList=cars.flat()
 for(const line of trips){
   for(const side of [-1,0,1]){
      const group=carList.filter(c=>c.route===line&&c.side===side)
      if(group.length<2)continue
      const gaps=t=>{
        const pos=group.map(c=>(c.t+c.speed*t)%line.length).sort((x,y)=>x-y)
        return pos.map((x,i)=>(pos[i+1]??pos[0]+line.length)-x).sort((x,y)=>x-y)
      }
      const initial=gaps(0)
      assert.ok(initial[0]>12)
      gaps(3600).forEach((d,i)=>assert.ok(Math.abs(d-initial[i])<.00001))
   }
 }
})

import {mobileObstacles} from '../src/mobile.js'
import {pilot,step} from '../src/flight.js'
const road={floor:()=>3.1,boundary:[-100,-100,100,-100,100,100,-100,100],ceiling:514}
const bus={x:0,y:3.18,z:0,c:1,s:0,speed:8,bus:true}
function move(opts,count){
 const f=pilot({x:0,z:12,y:5,yaw:0,pitch:0,...opts})
 for(let i=0;i<count;i++)step(f,{},road)
 return f
}
test('head-on contact with a bus bounces, flight above it stays clear',()=>{
 mobileObstacles(road,[bus],[],{value:0})
 const low=move({},56),high=move({y:8.42},56)
 assert.ok(low.hits===1&&low.z>12)
 assert.ok(high.hits===0&&high.z<0)
})
test('ferry hull blocks a low pass, the airspace above it stays open',()=>{
 const ship={position:{x:0,z:0},tangent:{x:1,z:0},speed:2,i:0,type:0}
 mobileObstacles(road,[],[ship],{value:0})
 const low=move({},65),high=move({y:15},65)
 assert.ok(low.hits===1&&low.z>12)
 assert.ok(high.hits===0&&high.z<0)
})
