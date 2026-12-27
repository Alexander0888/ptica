// A short trace of the actual incoming flight provides a known way out of
// concave recesses, even between two completely separate photogrammetry meshes.
const trails=new WeakMap()
const LENGTH=480
function trace(f){
 let t=trails.get(f)
 if(!t){
   t={p:new Float64Array(LENGTH*3),next:0,size:0,bumps:[],recent:[],remaining:0}
   trails.set(f,t)
 }
 return t
}
export function enter(f,step){
 const t=trace(f)
 if(t.remaining>0){
   // Retrace at the same speed. The player can steer again on leaving the
   // recess. The last heading then points away from the original impact.
   let d=step
   while(t.remaining>0&&d>1e-5){
     const index=(t.next+LENGTH-1)%LENGTH
     const dx=t.p[3*index]-f.x,dy=t.p[3*index+1]-f.y,dz=t.p[3*index+2]-f.z
     const len=Math.hypot(dx,dy,dz)
     const wasConsumed=len<=d+.00001
     if(len>1e-5){
       if(len>1.5){t.remaining=0;break}
       const w=Math.min(1,d/len)
       f.x+=dx*w;f.y+=dy*w;f.z+=dz*w
       if(Math.abs(dx)+Math.abs(dz)>.0001)f.yaw=Math.atan2(dx,-dz)
       f.pitch=Math.atan2(dy,Math.hypot(dx,dz))
       f.roll*=.93
       d-=w*len
     }
     if(wasConsumed){t.next=index;t.size--;t.remaining--}
   }
   if(!t.remaining){t.size=0;t.bumps.length=0}
   return null
 }
 const at=3*t.next
 t.p[at]=f.x;t.p[at+1]=f.y;t.p[at+2]=f.z
 t.next=(t.next+1)%LENGTH
 t.size=Math.min(LENGTH,t.size+1)
 return t
}
export function guard(f,t,dist,step,kind,world){
 let repeat=false
 if(f.lastHit===f.elapsed&&['surface','wall','pier','bridge','vehicle','ship'].includes(kind)){
   t.bumps.push(f.elapsed)
   while(t.recent.length&&t.recent[0][0]<f.elapsed-17)t.recent.shift()
   repeat=t.recent.some(([,x,y,z])=>Math.hypot(f.x-x,f.y-y,f.z-z)<3)
   t.recent.push([f.elapsed,f.x,f.y,f.z])
 }
 while(t.bumps.length&&t.bumps[0]<f.elapsed-3.85)t.bumps.shift()
 if(dist<step*.22||t.bumps.length>=3||repeat){
   f.turn=0
   if(world.depart?.(f)){
     t.bumps.length=0;t.recent.length=0
     return
   }
   if(t.size>4)t.remaining=Math.min(t.size,Math.round((1.1+f.elapsed-(t.bumps[0]??f.elapsed))*120))
   else{f.yaw+=Math.PI;f.pitch=-f.pitch}
 }
}
