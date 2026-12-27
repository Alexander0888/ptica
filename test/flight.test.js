import test from 'node:test'
import assert from 'node:assert/strict'
import {step,pilot,SPEED,STEP,inside} from '../src/flight.js'
import {makeWorld} from '../src/collision.js'
import {bridgeData} from '../src/bridges.js'
import district from '../public/district.json' with {type:'json'}
import streets from '../public/streets.json' with {type:'json'}
import surface from '../public/surface.json' with{type:'json'}
streets.surface=surface


const sim=(f,w,keys={},frames=120)=>{for(let i=0;i<frames;i++)step(f,keys,w);return f}
const close=(v,w,tol=.00001)=>assert.ok(Math.abs(v-w)<tol,v+' != '+w)
const boundary=[-1000,-1000,1000,-1000,1000,1000,-1000,1000]
const empty={boundary,ceiling:514,floor:()=>0}
const start=(overrides={})=>pilot({x:0,z:0,y:120,pitch:0,yaw:0,...overrides})
test('120 km/h along a diagonal or vertical path without acceleration',()=>{
 for(const pitch of [0,-.32,Math.PI/2,-Math.PI/2]){
   const f=sim(start({pitch}),empty)
   close(Math.hypot(f.x,f.y-120,f.z),SPEED)
   close(f.pitch,pitch)
 }
})
test('yaw inertia, signed bank cap and level return',()=>{
 for(const right of [true,false]){
   const f=sim(start(),empty,{right,left:!right},240)
   close(Math.abs(f.roll),Math.PI/6,.0001)
   assert.equal(f.roll>0,right)
   const before=f.yaw
   sim(f,empty,{right,left:!right})
   close(Math.abs(f.yaw-before),Math.PI/2,.0001)
   sim(f,empty,{},290)
   close(f.roll,0,.00001)
 }
})
test('let go to keep pitch, limit at 90 degrees',()=>{
 const f=sim(start(),empty,{up:true},60)
 const target=f.pitch
 sim(f,empty)
 close(f.pitch,target)
 sim(f,empty,{up:true},150)
 close(f.pitch,Math.PI/2)
})
test('reflect at sea and ceiling with one sound, no loss of speed',()=>{
 for(const up of [false,true]){
   const hits=[]
   const f=sim(start({y:up?510:4,pitch:up?1:-1}),{...empty,onHit:k=>hits.push(k)})
   close(f.pitch,up?-1:1)
   assert.deepEqual(hits,[up?'ceiling':'water'])
   assert.ok(f.y>=.5&&f.y<=514)
 }
})
test('beyond the edge turn back smoothly, no position wrap',()=>{
 const f=start({z:-999})
 let max=0
 for(let i=0;i<650;i++){
   const z=f.z;step(f,{},empty)
   assert.ok(Math.abs(f.z-z)<=SPEED*STEP+1e-7)
   max=Math.max(max,-f.z)
 }
 assert.ok(max>1023&&max<1060)
 assert.ok(inside(f.x,f.z,boundary))
})
const wall=[[-100,-6,100,-6,100,-4,-100,-4]]
const make=(base,roof)=>makeWorld({buildings:[[wall,base,roof,'Tower']],boundary,tallest:[257]}, {land:[],piers:[]})
test('perpendicular impact reverses heading and oblique contact slides',()=>{
 const w=make(0,150)
 const head=sim(start(),w)
 assert.ok(head.z>10&&head.hits===1)
 const side=sim(start({yaw:.87}),w)
 assert.ok(side.x>25&&side.z>-4&&Math.abs(Math.cos(side.yaw))<.05)
})
test('fly under deck, strike underside, land on roof and bounce',()=>{
 const deck=makeWorld({buildings:[],boundary,tallest:[257]},{land:[],piers:[]},[[wall,9,11,'bridge']])
 assert.equal(sim(start({y:3}),deck).hits,0)
 const below=sim(start({z:-5,y:5,pitch:Math.PI/2}),deck,{},18)
 assert.ok(below.pitch<0&&below.hits===1)
 const above=sim(start({z:-5,y:15,pitch:-Math.PI/2}),deck,{},18)
 assert.ok(above.pitch>0&&above.hits===1)
})
test('mapped district has correct tallest building, bridge gap and return',()=>{
 const bridges=bridgeData(streets)
 const w=makeWorld(district,streets,bridges.solids)
 assert.equal(district.tallest[1],'The Masterpiece')
 assert.equal(w.ceiling,514)
 assert.ok(bridges.sections.length>10)
 const f=sim(pilot(),w,{},7200)
 assert.ok(inside(f.x,f.z,w.boundary))
 assert.ok(f.hits>0)
})
test('a vertical trajectory outside the buffer still returns',()=>{
 const f=start({x:1030,y:90,pitch:Math.PI/2,yaw:Math.PI/2})
 sim(f,empty,{up:true},1200)
 assert.ok(inside(f.x,f.z,boundary))
})
test('a seawall reflects a low flyer without a vertical jump',()=>{
 const f=start({y:1.25})
 sim(f,{...empty,floor:(x,z)=>z<-3?3.1:0},{},40)
 assert.ok(f.z>0)
 close(f.y,1.25)
})
