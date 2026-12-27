import {guard,enter} from './recovery.js'
// World space is east, up, south, in metres. Heading is clockwise from north.
export const SPEED=120/3.6, STEP=1/120, RADIUS=.5
const HALF=Math.PI/2
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function inside(x,z,p) {
  let yes=false
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const ax=p[i],az=p[i+1],bx=p[j],bz=p[j+1]
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)yes=!yes
  }
  return yes
}
export function edge(x,z,p){
  let dist=Infinity,dx=0,dz=0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const ax=p[i],az=p[i+1],u=p[j]-ax,v=p[j+1]-az
    const t=clamp(((x-ax)*u+(z-az)*v)/(u*u+v*v||1),0,1)
    const ex=x-ax-u*t,ez=z-az-v*t,d=ex*ex+ez*ez
    if(d<dist){dist=d;dx=ex;dz=ez}
  }
  const length=Math.sqrt(dist)
  return {distance:length,nx:dx/(length||1),nz:dz/(length||1)}
}
export function pilot(overrides={}){
  return {x:-124,y:368,z:28,yaw:Math.atan2(262,-656),pitch:-Math.atan2(323,Math.hypot(262,656)),roll:0,
    turn:0,returning:false,elapsed:0,hits:0,lastHit:-1,...overrides}
}
export function step(f,keys,world,dt=STEP){
  const {boundary,ceiling}=world
  f.elapsed+=dt
  const trail=enter(f,SPEED*dt)
  if(!trail)return
  const turn=(keys.right?1:0)-(keys.left?1:0)
  const climb=(keys.up?1:0)-(keys.down?1:0)
  f.pitch=clamp(f.pitch+climb*1.05*dt,-HALF,HALF)
  let target=turn
  if(!inside(f.x,f.z,boundary)){
    const near=edge(f.x,f.z,boundary)
    if(near.distance>24)f.returning=true
    if(f.returning){
      // Yaw alone cannot return a vertical flight. Blend in a horizontal
      // component only while the automatic border turn is in progress.
      if(Math.abs(f.pitch)>1.15)f.pitch-=Math.sign(f.pitch)*1.38*dt
      const desired=Math.atan2(-near.nx,near.nz)
      const delta=Math.atan2(Math.sin(desired-f.yaw),Math.cos(desired-f.yaw))
      target=clamp(delta*2.15,-1,1)
    }
  }else f.returning=false
  f.turn+=(target-f.turn)*(1-Math.exp(-dt/.105))
  f.yaw+=f.turn*HALF*dt
  f.roll+=(Math.PI/6*f.turn-f.roll)*(1-Math.exp(-dt/.154))
  const path=SPEED*dt
  const prevX=f.x,prevY=f.y,prevZ=f.z
  f.x+=Math.sin(f.yaw)*Math.cos(f.pitch)*path
  f.z-=Math.cos(f.yaw)*Math.cos(f.pitch)*path
  f.y+=Math.sin(f.pitch)*path
  let contact=null
  const hit=kind=>{
    contact=kind
    if(f.elapsed-f.lastHit<.22)return
    f.hits++
    f.lastHit=f.elapsed;f.lastImpact=kind
    world.onHit?.(kind)
  }
  if(f.y>ceiling){
    f.y=2*ceiling-f.y
    f.pitch=-Math.abs(f.pitch)
    hit('ceiling')
  }
  let floor=world.floor(f.x,f.z)+RADIUS
  if(f.y<floor&&prevY<floor-.05&&world.floor(prevX,prevZ)===0){
    // A seawall is vertical. A low approach should not teleport to the quay.
    f.x=prevX
    f.z=prevZ
    f.yaw+=Math.PI
    f.turn=0
    floor=RADIUS
    hit('quay')
  }
  if(f.y<floor){
    f.y=prevY>=floor?2*floor-f.y:floor
    // Reflect around the actual ground normal. On a rising path this
    // clears a slope in one impact, rather than tapping it every step.
    const terrain=world.level
    if(terrain&&floor>RADIUS){
      const nx=terrain(f.x-.5,f.z)-terrain(f.x+.5,f.z)
      const nz=terrain(f.x,f.z-.5)-terrain(f.x,f.z+.5)
      const dx=Math.sin(f.yaw)*Math.cos(f.pitch),dz=-Math.cos(f.yaw)*Math.cos(f.pitch),dy=Math.sin(f.pitch)
      const d=Math.min(0,nx*dx+dy+nz*dz)*2/(1+nx*nx+nz*nz)
      const x=dx-nx*d,z=dz-nz*d
      if(Math.hypot(x,z)>.001)f.yaw=Math.atan2(x,-z)
      f.pitch=Math.max(.082,Math.atan2(dy-d,Math.hypot(x,z)))
    }else f.pitch=Math.max(.082,Math.abs(f.pitch))
    hit(floor===RADIUS?'water':'ground')
  }
  world.mobile?.(f,hit)
  world.resolve?.(f,prevX,prevY,prevZ,hit)
  const min=world.floor(f.x,f.z)+RADIUS
  if(f.y<min){
    if(prevY>=min-.04)f.y=min
    else{f.x=prevX;f.z=prevZ;f.y=Math.max(RADIUS,prevY)}
    f.pitch=Math.max(.08,Math.abs(f.pitch))
  }
  guard(f,trail,Math.hypot(f.x-prevX,f.y-prevY,f.z-prevZ),path,contact,world)
}
