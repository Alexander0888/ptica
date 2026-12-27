import {SPEED} from './flight.js'

// Broad-band pass-by noise and low engine resonance. The flight direction is
// the camera's forward vector, so lateral placement follows turns naturally.
export function passBy(f,road,boats=[]){
 if(f.y>95)return null
 let best=.035,source=null
 function consider(x,y,z,vx,vz,radius,base,level){
   const dx=x-f.x,dy=y-f.y,dz=z-f.z
   const d2=dx*dx+dy*dy+dz*dz
   const loud=level/(1+d2/(radius*radius))
   if(loud<=best)return
   const d=Math.max(1,Math.sqrt(d2))
   const sy=Math.sin(f.yaw),cy=Math.cos(f.yaw),speed=SPEED*Math.cos(f.pitch)
   const pan=(cy*dx+sy*dz)/d
   const towards=(dx*(sy*speed-vx)+dy*SPEED*Math.sin(f.pitch)-dz*(cy*speed+vz))/d
   const shift=343/(343-towards)
   best=loud
   source={pan:Math.min(.96,Math.max(-.96,pan)),hz:base*shift,level:loud}
 }
 if(road)consider(road.x,road.y,road.z,road.vx,road.vz,road.bus?14:10,road.bus?84:145,road.bus?.86:.68)
 for(const boat of boats)consider(boat.position.x,2,boat.position.z,boat.tangent.x*boat.speed,boat.tangent.z*boat.speed,boat.type?19:33,boat.type?126:63,1)
 return source
}
