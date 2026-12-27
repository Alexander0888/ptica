import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {meshContacts} from '../src/details.js'
import {geometryOf} from './geometry.js'
import {makeWorld} from '../src/collision.js'
import {bridgeData} from '../src/bridges.js'
import {pilot,step} from '../src/flight.js'
import {mobileObstacles} from '../src/mobile.js'
import {ships} from '../src/harbour.js'
import surface from '../public/surface.json' with{type:'json'}
import streets from '../public/streets.json' with{type:'json'}
import district from '../public/district.json' with{type:'json'}
import models from '../public/models.json' with{type:'json'}
import structures from '../public/structures.json' with{type:'json'}
import frontage from '../public/frontage.json' with{type:'json'}
streets.surface=surface
const support=frontage.bases.map(([paths,b,h])=>[paths,b,h,'wall'])
const world=makeWorld(district,streets,[...bridgeData(streets,structures).solids,...support])
const time={value:0},fleet=ships(new T.Scene(),time,null)
mobileObstacles(world,[],fleet.jobs,time)
const [x,y,z,yaw,pitch]=process.argv.slice(2).map(Number)
const f=pilot({x:x??-219,y:y??84,z:z??587,pitch:pitch??-Math.PI/2})
if(yaw!==undefined)f.yaw=yaw
const live=new Map(),cache=new Map()
meshContacts(world,live)
const depart=world.depart
let count=0
world.depart=f=>{
 const ok=depart(f)
 if(++count<9)console.log('possible exit',+f.elapsed.toFixed(2),ok,f.yaw.toFixed(2),f.pitch.toFixed(2))
 return ok
}
let slow=0,maxTravel=0
for(let j=0;j<120*+(process.env.SECONDS_TO_TRY||90);j++){
 if(j%120===0){
    live.clear()
    world.disabled.clear()
    for(const e of [...models,...structures]){
      const [a,b,c,d]=e.box
      if(Math.max(a-f.x,f.x-c,b-f.z,f.z-d)>96)continue
      if(!cache.has(e)){
        const g=await geometryOf(e)
        cache.set(e,{g,tree:new MeshBVH(g),v:new T.Vector3(),vel:new T.Vector3(),contact:{}})
      }
      live.set(e,cache.get(e))
      for(const id of e.replace)if(id!==205518)world.disabled.add(id)
    }
 }
 const {x,y,z,hits}=f
 step(f,{},world)
 if(Math.abs(f.elapsed-Number(process.env.AT))<.075) {
   const vec=new T.Vector3(f.x,f.y,f.z),near=[]
   for(const [e,item] of live){
     if(item.g.boundingBox.distanceToPoint(vec)>3.5)continue
     const pt=item.tree.closestPointToPoint(vec,{},0,3.5)
     if(pt)near.push(e.name.slice(0,11)+' '+pt.distance.toFixed(2))
   }
   console.log(j,[f.elapsed,x,y,z,f.x,f.y,f.z].map(q=>q.toFixed(3)).join(' '),near.join(','))
 }
 const dist=Math.hypot(x-f.x,y-f.y,z-f.z)
 maxTravel=Math.max(maxTravel,dist)
 if(dist<.01)slow++
 if(f.hits>hits&&(hits<20||hits%50===0))console.log([f.elapsed,f.x,f.y,f.z,f.yaw,f.pitch,dist].map(q=>q.toFixed(2)).join(' '),f.lastImpact)
}
console.log({hits:f.hits,slow,exits:count,maxTravel,loaded:cache.size})
if(f.hits>40||slow>20)process.exitCode=1
