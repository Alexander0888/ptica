import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {pilot,step} from '../src/flight.js'
import {bridgeData} from '../src/bridges.js'
import {roadSpace} from '../src/roadspace.js'
import {ships} from '../src/harbour.js'
import {makeWorld} from '../src/collision.js'
import district from '../public/district.json' with {type:'json'}
import streets from '../public/streets.json' with {type:'json'}
import surface from '../public/surface.json' with{type:'json'}
streets.surface=surface


const spans=bridgeData(streets)
const world=makeWorld(district,streets,spans.solids)
test('bridge columns stay off the ground traffic lanes',()=>{
 const clear=roadSpace(streets)
 assert.ok(spans.piers.length>25)
 for(const [x,y,z,,width] of spans.piers)assert.ok(clear(x,z,width/2+.28))
})
test('50 m flight through the mapped section west of Kowloon Park',()=>{
 const f=pilot({x:-329.91,y:5.55,z:-75,yaw:Math.atan2(-.69,29.85),pitch:0})
 for(let i=0;i<180;i++)step(f,{},world)
 assert.ok(f.z<-124&&f.hits===0)
})
test('a low run over Bird Lake fits between the lake and wooden walkway',()=>{
 const f=pilot({x:-178,y:19.7,z:-108,yaw:Math.atan2(40.3,28),pitch:0})
 for(let i=0;i<70;i++)step(f,{},world)
 assert.ok(f.x>-163&&f.hits===0)
})
test('a higher approach to the same park bridge meets its deck',()=>{
 const f=pilot({x:-178,y:20.9,z:-108,yaw:Math.atan2(40.3,28),pitch:0})
 for(let i=0;i<70&&!f.hits;i++)step(f,{},world)
 assert.equal(f.lastImpact,'bridge')
 assert.equal(f.hits,1)
})
test('bow, sides and stern of the harbour fleet remain offshore',()=>{
 const sim=ships(new Scene(),{value:0},null)
 for(const {i,curve,type} of sim.jobs)for(let j=0;j<=250;j++){
   const u=j/250,p=curve.getPointAt(u),t=curve.getTangentAt(u)
   const a=type?9.7:16.75,b=type?3.3:4.99
   for(const k of [-1,0,1])for(const m of [-1,0,1]){
     const x=p.x+k*t.x*a+m*t.z*b,z=p.z+k*t.z*a-m*t.x*b
     assert.equal(world.floor(x,z),0,'boat '+i+' @ '+j)
   }
 }
})

import {elevation,renderSurface} from '../src/surface.js'
test('terrain interpolation agrees with its triangles, including the diagonal',()=>{
 const sample={surface:{values:[400,400,400,400,400,500,400,700,404],size:3,step:5}}
 const pos=[],idx=[]
 renderSurface(sample,pos,idx)
 assert.equal(idx.length,24)
 assert.equal(elevation(sample,0,0),4)
 assert.equal(elevation(sample,2.5,2.5),6)
 assert.ok(Math.abs(elevation(sample,3.75,3.75)-5.02)<.001)
})
test('Signal Tower rests on the hill, while Bird Lake is lower and the pier is near sea level',()=>{
 assert.ok(Math.abs(world.floor(308,297)-32.9)<1)
 assert.ok(world.floor(-214,-112)>14&&world.floor(-214,-112)<22)
 assert.ok(world.floor(-330,-95)<3.5)
 assert.equal(world.floor(-242,820),0)
})

test('all eight ships clear each other throughout the repeating sailing schedule',()=>{
 const sim=ships(new Scene(),{value:0},null)
 const repeat=1152
 const initial=sim.jobs.map(job=>job.position.clone())
 for(const job of sim.jobs)assert.equal(repeat%(job.period*(job.type?1:2)),0)
 let nearest=Infinity
 for(let j=0;j<=repeat*8;j++){
   sim.update(j/8)
   for(const a of sim.jobs)for(const b of sim.jobs){
     if(b.i<=a.i)continue
     const gap=a.position.distanceTo(b.position)-(a.type?10.5:17.7)-(b.type?10.5:17.7)
     nearest=Math.min(nearest,gap)
   }
 }
 assert.ok(nearest>25,'minimum estimated hull separation '+nearest)
 for(const job of sim.jobs)assert.ok(initial[job.i].distanceTo(job.position)<1e-6)
})
