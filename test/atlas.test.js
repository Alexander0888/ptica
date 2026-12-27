import test from 'node:test'
import assert from 'node:assert/strict'
import {tileTriangle,cropToUse,layout} from '../tools/atlas.js'
test('repeating photo bands retain the wall area, including negative UV coordinates',()=>{
 const wall=[[0,0,0,-.25,-3],[9,0,0,3.5,-3],[9,5,0,3.5,2]]
 const result=[]
 tileTriangle(wall,(...q)=>result.push(q))
 assert.ok(result.length>3)
 for(const [x,y,z,u,v] of result){
    assert.equal(z,0)
    assert.ok(u>=0&&u<=1&&v>=0&&v<=1)
    assert.ok(Math.abs(Math.sin(Math.PI*(-.25+x/9*3.75-u)))<1e-7)
    assert.ok(Math.abs(Math.sin(Math.PI*(-3+y-v)))<1e-7)
 }
 let area=0
 for(let k=0;k<result.length;k+=3){
    const [a,b,c]=result.slice(k,k+3)
    area+=((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*.5
 }
 assert.ok(Math.abs(area-22.5)<1e-7)
})
test('cropping preserves a margin and does not remove either edge of a repeating texture',()=>{
 const crop=cropToUse(2048,2048,[.25,.25,.5,.5])
 assert.deepEqual(crop,{left:503,top:503,width:530,height:530})
 assert.equal(cropToUse(2048,2048,[.02,.01,5.67,.44]).height,2048)
 const atlas=layout([{crop},{crop},{crop}],1e6)
 for(const [i,a] of atlas.result.entries()){
   assert.ok(a.x+a.w<atlas.W&&a.y+a.h<atlas.H)
   for(const b of atlas.result.slice(i+1))assert.ok(a.x+a.w<b.x||b.x+b.w<a.x||a.y+a.h<b.y||b.y+b.h<a.y)
 }
})
