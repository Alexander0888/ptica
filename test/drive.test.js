import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fleetCheck} from '../tools/fleet-check.js'
import {fixedWorld} from '../tools/fixed-world.js'
import {pilot,step} from '../src/flight.js'
import {assignTimetable,scheduledPose,poseOnRoad} from '../src/timetable.js'
import timetable from '../public/timetable.json' with{type:'json'}

test('vehicle volumes do not overlap throughout the 48 second schedule',async()=>{
 const result=await fleetCheck('public/timetable.json',10)
 assert.ok(result.minOutside>90)
 assert.ok(result.count[0]>330)
 assert.equal(result.collisions,0)
})
test('crossing the schedule boundary retains every visible vehicle and heading',()=>{
 const list=[[],[],[],[],[]]
 assignTimetable(timetable,list)
 for(const q of list.flat()){
   const t=scheduledPose(q,0)
   assert.deepEqual(t,scheduledPose(q,4800))
 }
 for(const q of timetable.tracks.filter(o=>o.closed)){
    const a=poseOnRoad(q,q.count-.001),b=poseOnRoad(q,.001)
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.02)
    assert.ok(a.dx*b.dx+a.dz*b.dz>.999)
 }
})
test('flight beneath the full Kowloon Park Drive deck clears Haiphong Road',async()=>{
 const world=await fixedWorld()
 for(const y of [6.5,7.25,8,8.5,9.2]){
    const f=pilot({x:-240,y,z:97.32,yaw:Math.atan2(1,.061),pitch:0})
    for(let i=0;i<207;i++)step(f,{},world)
    assert.equal(f.hits,0)
    assert.ok(f.x>-183)
 }
})
