import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {fixedWorld} from '../tools/fixed-world.js'
import {contains} from '../src/collision.js'
import {pilot,step} from '../src/flight.js'
import {landmarkPlan,terracePool} from '../src/landmarks.js'
import district from '../public/district.json' with{type:'json'}
import models from '../public/models.json' with{type:'json'}
test('newer tower footprints are separate from the textured survey',()=>{
 const plan=landmarkPlan(district,models)
 assert.ok(plan.ids.has(287713))
 assert.ok(models.every(m=>m.replace.every(id=>!plan.ids.has(id))))
 const [outline]=plan.rows.find(e=>e[6]===287713)
 for(let i=0;i<terracePool.length;i+=2){
    assert.ok(contains(outline,terracePool[i],terracePool[i+1]))
 }
 const replacement=landmarkPlan(district,[{replace:[287713,287650]}])
 assert.ok(!replacement.ids.has(287713))
 assert.equal(replacement.solids.length,0)
})
test('the roof pool is flyable and the sky bar rejects a head-on impact',async()=>{
 const world=await fixedWorld()
 for(const [x,z,yaw,hits] of [[193,340.1,1.6,0],[222,348,0,1]]){
    const f=pilot({x,y:185.04,z,yaw,pitch:0})
    for(let i=0;i<169;i++)step(f,{},world)
    assert.equal(f.hits,hits)
    if(!hits)assert.ok(f.x>239)
    else assert.ok(f.z>350)
 }
})
