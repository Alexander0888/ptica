import test from 'node:test'
import assert from 'node:assert/strict'
import {stride,walker} from '../src/people.js'
import {closeWalker} from '../src/close-walker.js'

test('planted feet stay in place on level ground over the entire range of walking speeds',()=>{
 let n=0,soleSlip=0
 const p=new Float32Array(12)
 for(const scale of [.88,.96,1.05])for(const v of [.87,1.18,1.51]){
    const previous=[null,null]
    for(let i=0;i<600;i++){
       const t=i/120
       stride(p,0,t,scale,v)
       assert.ok(p.every(Number.isFinite))
       for(const leg of [0,1]){
           const j=4+4*leg,lift=p[j+1],foot=t*v+scale*p[j]
           assert.ok(lift>=0&&lift<=.142)
           if(!lift&&previous[leg]!==null){
              soleSlip=Math.max(soleSlip,Math.abs(foot-previous[leg]))
              n++
           }
           previous[leg]=lift===0?foot:null
       }
    }
 }
 assert.ok(n>4900)
 assert.ok(soleSlip<.000001)
})
test('walkers share the same limb rig in close-up and at street distance',()=>{
 for(let id=0;id<4;id++){
    const near=closeWalker(0x994422,id),far=walker(0x994422,id)
    for(const geo of [near,far]){
       const attributes=geo.attributes
       assert.equal(attributes.position.count,attributes.bone.count)
       assert.ok(attributes.position.array.every(Number.isFinite))
       assert.deepEqual([...new Set(attributes.bone.array)].sort((a,b)=>a-b),[-2,-1,0,1,2])
       geo.computeBoundingBox()
       assert.ok(geo.boundingBox.min.y>=0)
       assert.ok(geo.boundingBox.max.y>1.7&&geo.boundingBox.max.y<1.87)
    }
    assert.ok(near.index.count>far.index.count*3)
 }
})

import {routes} from '../src/traffic.js'
import {alongWalk,walkingCircuits} from '../src/walks.js'
import s from '../public/streets.json' with{type:'json'}
test('each city footpath closes without a jump even when changing sides',()=>{
 const tracks=walkingCircuits(routes(s).walks)
 assert.ok(tracks.some(t=>t.oneWay>1000))
 for(const t of tracks){
   assert.ok(Math.abs(t.oneWay*2-t.length)<.001)
   for(const p of t.parts){
      const a=alongWalk(t,p.at,-.55),b=alongWalk(t,(p.at-.001+t.length)%t.length,-.55)
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.003)
   }
 }
})
