import test from 'node:test'
import assert from 'node:assert/strict'
import {maxScale} from '../src/display.js'
import {passBy} from '../src/acoustics.js'
import {pilot} from '../src/flight.js'

test('Retina supersampling has a fixed pixel budget',()=>{
 assert.equal(maxScale(1440,900,1),1)
 assert.ok(maxScale(1440,900,2)>1.5)
 for(const [w,h] of [[400,230],[1728,1117],[3024,1964],[6016,3384]]){
   assert.ok(maxScale(w,h,2)**2*w*h<2950001)
 }
})
test('relative approach, left-right pan and altitude follow the player',()=>{
 const f=pilot({x:0,y:5,z:0,yaw:0,pitch:0})
 const car={x:7,y:5,z:-4,vx:0,vz:8,bus:false}
 const a=passBy(f,car)
 assert.ok(a.hz>145&&a.pan>0)
 f.yaw=Math.PI
 const b=passBy(f,car)
 assert.ok(b.hz<145&&b.pan<0)
 f.y=180
 assert.equal(passBy(f,car),null)
})
