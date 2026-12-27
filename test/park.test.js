import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {park,parkPaths} from '../src/park.js'
import {roadSpace} from '../src/roadspace.js'
import {elevation} from '../src/surface.js'
import streets from '../public/streets.json' with{type:'json'}
import surface from '../public/surface.json' with{type:'json'}

const s={...streets,surface}
const level=(x,z)=>elevation(s,x,z)
test('tree exclusion area follows the real paths through Kowloon Park',()=>{
 const clear=roadSpace(s,true)
 for(const [x,z] of [[-136,40],[-136,33],[-100,-4],[-227,-269]]){
   assert.equal(clear(x,z,1.14),false)
 }
})
test('park benches are seated on the path grade and the lake has its flock',()=>{
 const rows=[]
 const details=park(new Scene(),s,{level},{value:0},parkPaths(s),rows)
 const points=rows.filter(p=>p[4]===.267)
 assert.ok(details.benches>30)
 assert.equal(details.flamingos,93)
 assert.equal(points.length,details.benches*3)
 for(let i=0;i<points.length;i+=3){
   const [a,b,c]=points.slice(i,i+3).map(([x,,z])=>level(x,z))
   assert.ok(Math.abs(a-c)<.28)
   assert.ok(Math.abs((a+c)*.5-b)<.105)
 }
})
