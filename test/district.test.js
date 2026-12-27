import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import {geometryOf,probe} from '../tools/geometry.js'
import models from '../public/models.json' with {type:'json'}
import overview from '../public/overview.json' with {type:'json'}
import district from '../public/district.json' with {type:'json'}
import frontage from '../public/frontage.json' with {type:'json'}
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {meshContacts} from '../src/details.js'
import {pilot,step} from '../src/flight.js'
import {fixedWorld} from '../tools/fixed-world.js'
import structures from '../public/structures.json' with{type:'json'}
import {upperWalks} from '../src/promenade.js'

const byName=new Map(models.map(e=>[e.name,e]))
const owner=new Map(models.flatMap(e=>e.replace.map(id=>[id,e])))
test('pedestrian routes above the harbour avoid steps and built-in benches',async()=>{
 for(const {id,y,points} of upperWalks){
   const entry=structures.find(e=>e.replaceRoads?.includes(id))
   const hit=probe(await geometryOf(entry))
   for(let i=1;i<points.length;i++){
     const [x,z]=points[i-1],[a,b]=points[i],d=Math.hypot(x-a,z-b)
     for(let t=0;t<d;t+=.27)for(const r of [-1.12,-.55,0,.55,1.12]){
        const u=x+((a-x)*t-(b-z)*r)/d,v=z+((b-z)*t+(a-x)*r)/d
        const h=hit(u,y+1.75,v,0,-1,0,2.1)?.point.y
        assert.ok(Math.abs(y-h)<.08,`walk ${id} at ${u},${v}, expected ${y}, found ${h}`)
     }
   }
 }
})
test('flight can follow the waterfront below or above both decks',async()=>{
 const world=await fixedWorld()
 for(const [x,z,dx,dz,n,heights] of [[168,657.97,1,-.0756,456,[1.35,6.8]],[-110,647,-92,7,276,[5.94,10.77]]]){
   for(const y of heights){
     const f=pilot({x,y,z,yaw:Math.atan2(dx,-dz),pitch:0})
     for(let i=0;i<n;i++)step(f,{},world)
     assert.equal(f.hits,0)
     assert.ok(Math.hypot(f.x-x,f.z-z)>n*.277)
   }
 }
})
test('physical bridge decks keep a flight corridor over the ground lanes',async()=>{
 const world=await fixedWorld()
 const f=pilot({x:-329.91,y:8.24,z:-75,yaw:Math.atan2(-.69,29.85),pitch:0})
 for(let i=0;i<190;i++)step(f,{},world)
 assert.ok(f.z<-127)
 assert.equal(f.hits,0)
})
test('every street segment has one measured surface and continuous grades',()=>{
 const seen=new Set()
 let n=0
 for(const item of structures){
   for(const id of item.replaceRoads||[]){
     assert.ok(!seen.has(id))
     seen.add(id)
   }
   for(const rows of Object.values(item.decks||{})){
     const v=rows.flat()
     assert.ok(v.length>4)
     for(let j=1;j<v.length;j++)assert.ok(Math.abs(v[j]-v[j-1])<.232)
     n++
   }
 }
 assert.ok(n>=4)
})
test('flying next to a slanted facade cannot pull the eye to a distant triangle',()=>{
  // Within the bounding box, several metres from the face.
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 10,0,10, 10,12,10],3))
  g.computeBoundingBox()
  const world={resolve(){}}
  meshContacts(world,[{g,tree:new MeshBVH(g),v:new T.Vector3(),vel:new T.Vector3(),contact:{}}])
  const f=pilot({x:8,y:4,z:3,yaw:Math.PI,pitch:0})
  const before={...f}
  world.resolve(f,8,4,2.73,()=>assert.fail('Premature impact'))
  assert.deepEqual(f,before)
  f.z=7.6
  let hits=0
  world.resolve(f,8,4,7.32,()=>hits++)
  assert.equal(hits,1)
  assert.ok(Math.abs((f.x-f.z)/Math.SQRT2-.503)<.0001)
})
test('every detailed block is available in both meshes, no duplicate replacements',async()=>{
 const footprints=new Set(district.buildings.map(row=>row[6]))
 assert.equal(owner.size,models.reduce((n,e)=>n+e.replace.length,0))
 for(const id of owner.keys())assert.ok(footprints.has(id),'Unknown building ID '+id)
 const pending=new Set(byName.keys())
 assert.equal(pending.size,models.length)
 for(const sheet of overview){
   for(const [name,size] of sheet.spans){
     assert.ok(pending.delete(name),name)
     assert.ok(size>0&&size%3===0&&size<=byName.get(name).triangles*3,name)
   }
 }
 assert.equal(pending.size,0)
 for(const item of models){
   const path='public/meshes/'+item.name+'.bin'
   assert.equal((await fs.stat(path)).size,item.bytes)
 }
})
test('every storefront and screen in front of survey geometry has a wall behind it',async()=>{
 const byEntry=new Map()
 for(const shop of [true,false])for(const row of shop?frontage.stores:frontage.boards){
   const entry=owner.get(row[7])
   assert.ok(entry)
   if(!byEntry.has(entry))byEntry.set(entry,[])
   byEntry.get(entry).push([row,shop])
 }
 for(const [e,slots] of byEntry){
   const hit=probe(await geometryOf(e))
   for(const [[x,y,z,nx,nz,width],shop] of slots){
     for(const k of [-.49,0,.49]){
       const q=hit(x+k*nz*width,y+(shop?2.49:0),z-k*nx*width,-nx,0,-nz,.4)
       assert.ok(q,e.name+' at '+x+','+z)
     }
   }
 }
})

test('pool edges and the inner islands share one flat water level', async()=>{
 const {default:s}=await import('../public/surface.json',{with:{type:'json'}})
 const {elevation}=await import('../src/surface.js')
 assert.equal(s.pools.length,4)
 assert.equal(s.pools.reduce((n,q)=>n+q.paths.length-1,0),3)
 for(const {paths,y} of s.pools)for(const p of paths)for(let i=0;i<p.length;i+=2){
    assert.ok(Math.abs(elevation({surface:s},p[i],p[i+1])-y)<.001)
 }
})
test('the surveyed pool bridge has flyable bays and solid posts and span',async()=>{
 const w=await fixedWorld()
 for(const [x,y,contact] of [[-112,19.14,false],[-122,19.14,false],[-112,20.95,true],[-120,19.14,true]]){
    const f=pilot({x,y,z:-253,yaw:0,pitch:0})
    for(let i=0;i<57;i++)step(f,{},w)
    assert.equal(f.hits>0,contact)
    if(!contact)assert.ok(f.z< -268)
 }
})
