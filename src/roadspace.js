// Distance to each mapped surface lane. Shared by supports and street furniture.
export function roadSpace(s,walks=false) {
 const cells=new Map(),size=12
 const key=(x,z)=>x*65536+z
 for(const [p,w,l,kind] of s.roads){
   if((!walks&&(w<3.39||kind==='pedestrian'))||l>0||Math.abs(p[0])>1320||Math.abs(p[1])>1350)continue
   for(let i=2;i<p.length;i+=2){
     const x=p[i-2],z=p[i-1],bx=p[i],bz=p[i+1]
     const dx=bx-x,dz=bz-z,d=dx*dx+dz*dz
     if(!d)continue
     const pad=w*.5+3
     const edge={x,z,dx,dz,d,w}
     for(let a=Math.floor((Math.min(x,bx)-pad)/size);a<=Math.floor((Math.max(x,bx)+pad)/size);a++)
       for(let b=Math.floor((Math.min(z,bz)-pad)/size);b<=Math.floor((Math.max(z,bz)+pad)/size);b++){
         const k=key(a,b)
         if(!cells.has(k))cells.set(k,[])
         cells.get(k).push(edge)
       }
   }
 }
 return (x,z,margin=.55,axisX=0,axisZ=0)=>{
   const roads=cells.get(key(Math.floor(x/size),Math.floor(z/size)))
   if(!roads)return true
   for(const q of roads){
     if((q.dx*axisX+q.dz*axisZ)**2>.43*q.d)continue
     const u=x-q.x,v=z-q.z,t=Math.min(1,Math.max(0,(u*q.dx+v*q.dz)/q.d))
     if((u-t*q.dx)**2+(v-t*q.dz)**2<(q.w*.5+margin)**2)return false
   }
   return true
 }
}
// Check a complete crown against elevated traffic lanes, including the
// vertical clearance below them. Low plants under a high viaduct can stay.
export function clearsDeck(s){
 const segments=[]
 for(const [id,rows] of Object.entries(s.trafficGrades||{})){
   const [p,w]=s.roads[id]
   for(let i=0;i<rows.length;i++){
      const x=p[i*2],z=p[i*2+1],u=p[i*2+2]-x,v=p[i*2+3]-z
      segments.push({x,z,u,v,d:u*u+v*v,w:w*.5+.58,h:rows[i]})
   }
 }
 return ([x,y,z,,w,h=w])=>{
   if(x> -101||x< -440||z< -328||z>210)return true
   for(const q of segments){
     const u=x-q.x,v=z-q.z,t=Math.max(0,Math.min(1,(u*q.u+v*q.v)/(q.d||1)))
     if((u-t*q.u)**2+(v-t*q.v)**2>(q.w+3.78*w)**2)continue
     const level=q.h[Math.round(t*(q.h.length-1))]
     if(level>y-1&&level<y+11*h)return false
   }
   return true
 }
}
