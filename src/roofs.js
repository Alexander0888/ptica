import {rng} from './lib.js'
import {contains} from './collision.js'
import {model,batch,propMaterial} from './parts.js'
import {lights} from './ground.js'

// Place secondary roof features only on the footprint fallback layer. Never
// add synthetic machinery to a detailed survey mesh.
export function roofs(scene,rows,world,time){
 const sets=[[],[],[]],lamps=[],r=rng(2201)
 for(const [paths,b,h,kind,name,,id] of rows){
   if(h<19||kind==='Podium'||/Museum|Church|Tower Clock|Sports|Park|Auditoria/.test(name))continue
   const ring=paths[0]
   let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
   let longest=0,angle=0
   for(let i=0;i<ring.length;i+=2){
     const x=ring[i],z=ring[i+1]
     minX=Math.min(minX,x);minZ=Math.min(minZ,z)
     maxX=Math.max(maxX,x);maxZ=Math.max(maxZ,z)
     const dx=ring[(i+2)%ring.length]-x,dz=ring[(i+3)%ring.length]-z
     if(dx*dx+dz*dz>longest){longest=dx*dx+dz*dz;angle=Math.atan2(dx,dz)}
   }
   if(maxX-minX<6||maxZ-minZ<7)continue
   const clear=(x,z)=>{
     if(!contains(paths,x,z))return false
     return !world.grid.lookup(x,z).some(o=>o.hi>h+.05&&o.lo<h+12&&contains(o.paths,x,z))
   }
   const cap=Math.min(6,Math.floor((maxX-minX)*(maxZ-minZ)/210))
   let placed=[]
   for(let i=0;i<18&&placed.length<cap;i++){
     const x=minX+r()*(maxX-minX),z=minZ+r()*(maxZ-minZ)
     const t=placed.length===0&&h>39?0:r()<.65?1:2
     const radius=t===0?4.1:2.4
     if(placed.some(o=>Math.hypot(x-o[0],z-o[1])<o[2]+radius))continue
     if(!clear(x,z)||!clear(x-radius,z-radius)||!clear(x+radius,z-radius)||!clear(x-radius,z+radius)||!clear(x+radius,z+radius))continue
     placed.push([x,z,radius])
     sets[t].push([x,h+.01,z,angle])
     const solid=[x-radius*.65,z-radius*.65,x+radius*.65,z-radius*.65,x+radius*.65,z+radius*.65,x-radius*.65,z+radius*.65]
     world.grid.add([solid],h,h+[3.4,1.6,2.62][t],'roof')
     if(t===0&&h>66)lamps.push([x,h+6.48,z,1.65,.09,.035,1.32])
   }
 }
 const mat=propMaterial(time)
 const plant=model()
 plant.box(0,1.62,0,4.21,3.25,6.0,0x52525b)
 plant.box(0,3.33,0,4.42,.22,6.2,0x76777c)
 plant.box(0,3.495,0,3.61,.09,5.65,0x353539)
 plant.box(0,1.1,3.02,1.25,2.23,.05,0x323441)
 plant.pole(0,4.94,0,.11,3.1,.11,0xa2a1a5)
 for(let i=0;i<4;i++)plant.box(0,1+i*.26,0,4.35,.087,4.85,0x2d353c)
 batch(scene,plant.build(),mat,sets[0],580)
 const air=model()
 air.box(0,.78,0,2.25,1.55,4.08,0x8a8d94)
 for(const sign of [-1,1]){
   air.pole(0,1.56,sign,1.71,.15,1.71,0x313639)
   air.box(0,1.65,sign,.14,.039,1.38,0x808188)
   air.box(0,1.65,sign,1.37,.039,.13,0x777881)
   air.box(sign*1.128,.81,0,.06,.88,3.86,0x373b45)
 }
 batch(scene,air.build(),mat,sets[1],580)
 const tank=model()
 tank.pole(0,1.41,0,2.88,2.44,2.88,0x636875)
 for(let i=0;i<4;i++)tank.pole(0,.43+i*.68,0,2.99,.094,2.99,0x9a9ca8)
 tank.pole(0,2.65,0,1.08,.21,1.08,0x464955)
 batch(scene,tank.build(),mat,sets[2],580)
 lights(scene,lamps)
}
