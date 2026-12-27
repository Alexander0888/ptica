import {step,pilot,inside,edge} from '../src/flight.js'
import {makeWorld,contains} from '../src/collision.js'
import {bridgeData} from '../src/bridges.js'
import {rng} from '../src/lib.js'
import d from '../public/district.json' with {type:'json'}
import s from '../public/streets.json' with {type:'json'}
import surface from '../public/surface.json' with{type:'json'}
s.surface=surface

const w=makeWorld(d,s,bridgeData(s).solids)
const r=rng(50)
for(const mode of ['idle','keys','down','turn']){
 let deep=0,lost=0,floor=0,max=0,example,stuck=0
 const f=pilot()
 let last=pilot(),keys={},reach=0,distance=0,minReach=Infinity,minDistance=Infinity,nearReturn=0
 for(let i=0;i<120*600;i++){
   if(i%96===0)keys=mode==='idle'?{}:mode==='down'?{down:true}:mode==='turn'?{left:true}:{left:r()<.32,right:r()<.32,up:r()<.28,down:r()<.32}
   const a=f.x,b=f.y,c=f.z
   step(f,keys,w)
   const x=f.x,z=f.z,y=f.y
   reach=Math.max(reach,Math.hypot(x-last.x,y-last.y,z-last.z))
   distance+=Math.hypot(x-a,y-b,z-c)
   if((i+1)%600===0){
     minReach=Math.min(minReach,reach)
     minDistance=Math.min(minDistance,distance)
     if(reach<3||distance<100)stuck++
     reach=distance=0
     if(i>0&&Math.hypot(x-last.x,y-last.y,z-last.z)<3)nearReturn++
     last={x,y,z}
   }
   if(!inside(x,z,w.boundary)){
     const dist=edge(x,z,w.boundary).distance
     max=Math.max(max,dist)
     if(dist>100)lost++
   }
   if(y<w.floor(x,z)+.499||y>w.ceiling)floor++
   const obj=w.grid.lookup(x,z).find(o=>o.lo<y&&o.hi>y&&contains(o.paths,x,z))
   if(obj){deep++;if(!example)example=[i,x,y,z,obj.id]}
 }
 console.log({mode,deep,lost,max,floor,stuck,nearReturn,minReach,minDistance,hits:f.hits,example})
 if(deep||lost||floor||stuck)process.exitCode=1
}
