import {clamp,RADIUS,SPEED} from './flight.js'

// Boxes in each vehicle's local right / up / forward frame, in metres.
// Ferry bows are narrower than their decks and cars have a lower bonnet.
const saloon=[
 [0,.95,.91,2.34,0],[.91,1.51,.76,1.24,-.18]
]
const coach=[[0,4.31,1.228,5.67,0]]
const ferry=[
 [-.4,7.51,4.76,11.48,0],[-.4,7.25,4.13,14,0],[-.4,4.75,3.25,15.46,0],
 [-.4,2.39,2.2,16.32,0],[7.45,9.31,2.89,2.19,7.41],[7.45,9.31,2.89,2.19,-7.41],[7.45,11,1.14,1.14,0]
]
const launch=[[-.38,2.05,3.01,6.52,0],[-.27,1.83,2,8.35,0],[1.8,3.12,2.72,5.66,-1],[3,4.42,2.24,3.86,-2.16]]
function push(f,shape,x,y,z,s,c,v,hit,kind){
 const rx=f.x-x,rz=f.z-z
 if(Math.abs(rx)>20||Math.abs(rz)>20)return
 const localX=rx*c-rz*s,localY=f.y-y,localZ=rx*s+rz*c
 let best=null
 for(const [bottom,roof,width,length,m] of shape){
   const u=localX,w=localZ-m
   if(Math.abs(u)>width+RADIUS||Math.abs(w)>length+RADIUS||localY>roof+RADIUS||localY<bottom-RADIUS)continue
   let dx=u-clamp(u,-width,width),dy=localY-clamp(localY,bottom,roof),dz=w-clamp(w,-length,length)
   let d=Math.hypot(dx,dy,dz)
   if(d>=RADIUS)continue
   if(d<.0001){
     const ax=width-Math.abs(u),az=length-Math.abs(w),ay=roof-localY
     if(ay<ax&&ay<az)dy=1
     else if(ax<az)dx=Math.sign(u)||1
     else dz=Math.sign(w)||1
     d=-Math.min(ax,az,ay)
   }else{dx/=d;dy/=d;dz/=d}
   if(!best||d<best.d)best={d,nx:dx*c+dz*s,ny:dy,nz:dz*c-dx*s}
 }
 if(!best)return
 const {d,nx,ny,nz}=best
 const a=RADIUS-d+.002
 f.x+=a*nx;f.y+=a*ny;f.z+=a*nz
 const fx=Math.sin(f.yaw)*Math.cos(f.pitch),fy=Math.sin(f.pitch),fz=-Math.cos(f.yaw)*Math.cos(f.pitch)
 const dot=nx*fx+ny*fy+nz*fz
 const approach=dot-v*(nx*s+nz*c)/SPEED
 if(approach>=0)return
 const response=approach*(approach<-.86||Math.abs(ny)>.62?2:1.18)
 const tx=fx-response*nx,ty=fy-response*ny,tz=fz-response*nz
 f.pitch=Math.atan2(ty,Math.hypot(tx,tz))
 if(Math.abs(tx)+Math.abs(tz)>.001)f.yaw=Math.atan2(tx,-tz)
 hit(kind)
}
export function mobileObstacles(world,traffic,fleet,time){
 world.mobile=(f,hit)=>{
   if(f.y>68)return
   // Extrapolate the last render pose by the fraction of a frame consumed
   // by fixed physics steps. The capture harness can also step independently.
   const dt=clamp(f.elapsed-time.value,0,.21)
   for(const a of traffic){
     push(f,a.bus?coach:saloon,a.x+dt*a.s*a.speed,a.y,a.z+dt*a.c*a.speed,a.s,a.c,a.speed,hit,'vehicle')
   }
   if(f.y>12.4)return
   for(const {type,position,tangent,speed,i} of fleet){
     const {x,z}=tangent
     push(f,type?launch:ferry,position.x+x*dt*speed,.109*Math.sin(f.elapsed*1.8+i),position.z+z*dt*speed,x,z,speed,hit,'ship')
   }
 }
}
