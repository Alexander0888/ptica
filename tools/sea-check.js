import {Scene} from 'three'
import {ships} from '../src/harbour.js'
import {fixedWorld} from './fixed-world.js'
import {contains} from '../src/collision.js'
import {edge} from '../src/flight.js'
const w=await fixedWorld(),sim=ships(new Scene(),{value:0},null)
const piers=new Set()
for(let x=-900;x<460;x+=20)for(let z=-300;z<731;z+=20){
  for(const o of w.grid.lookup(x,z))if(o.kind==='pier')piers.add(o)
}
console.log(piers.size,'pier volumes')
for(const {i,curve,type} of sim.jobs){
 const bad=[]
   const n=Math.ceil(curve.getLength()/1.8)
   const a=type?9.7:16.75,b=type?3.3:4.99
   let min=Infinity
   for(let j=0;j<=n;j++){
     const u=j/n,p=curve.getPointAt(u),t=curve.getTangentAt(u)
     for(const k of [-1,0,1])for(const m of [-1,0,1]){
       const x=p.x+k*t.x*a+m*t.z*b,z=p.z+k*t.z*a-m*t.x*b
       if(w.floor(x,z)>0)bad.push([j,Math.round(x),Math.round(z)])
   }
     // Conservative bound on the distance from the whole hull, not
     // just the sampled centreline or the four corner points.
     for(const o of piers){
       const distance=contains(o.paths,p.x,p.z)?0:edge(p.x,p.z,o.paths[0]).distance
       min=Math.min(min,distance-Math.hypot(a,b)-1.)
     }
 }
   console.log(i,n+1,'samples',bad.length,'shore contacts','pier clearance ≥',min.toFixed(1),'m')
   if(bad.length||min<=0)process.exitCode=1
}
