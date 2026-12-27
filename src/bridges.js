import {roadSpace} from './roadspace.js'
import {elevation} from './surface.js'
import {promenadeData} from './promenade.js'

// The survey mesh stops at the first and last tread. Continue to the 5m
// ground grid with an abutment on the west and stairs on the lower east.
export const poolLanding=[
 [-148.86,-258.85,4.42,3.19,22.68],
 ...Array.from({length:10},(_,i)=>[-98.59+i*.31,-261.88-i*.017,.32,2.86,19.02-i*.165])
]
// End faces of the two concrete abutments under Kowloon Park Drive.
export const haiphongWalls=[
  [-212.51,89.51,10.27],[-207.72,101.97,9.94]
]

// Geometry, vehicle clearance and contact volumes follow the same spans.
// Split the sloped deck into short sections instead of a single tall box.
export function bridgeData(s,structures=[]){
 const sections=[],solids=[],piers=[],ramps=[]
 const measured=new Set(structures.flatMap(o=>o.replaceRoads||[]))
 if(measured.has(387))for(const [x,z,top] of haiphongWalls){
    const path=[]
    for(const [u,v] of [[-9.04,-.27],[9.04,-.27],[9.04,.27],[-9.04,.27]])
       path.push(x+.99816*u+.0606*v,z-.0606*u+.99816*v)
    solids.push([[path],3.3,top,'bridge'])
 }
 if(measured.has(2167))for(const [x,z,w,d,top] of poolLanding){
    const a=w*.5,b=d*.5
    solids.push([[[x-a,z-b,x+a,z-b,x+a,z+b,x-a,z+b]],16,top,'bridge'])
 }
 const clear=roadSpace(s)
 // The two short links in Kowloon Park finish on longer footbridges.
 // Compute the rise of the main span at the junction for both decks.
 const walks=s.roads.filter(([p,w,l,k])=>l&&k==='footway'&&w<3&&p[0]<0&&p[0]>-250&&p[1]>-300&&p[1]<30)
 const gardenHeight=(x,z,p)=>{
   const [a,b,c,d]=p,dx=c-a,dz=d-b,len=Math.hypot(dx,dz)
   const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(len*len)))
   if(len>20){
      const start=elevation(s,a,b),end=elevation(s,c,d)
      return start+(end-start)*t+.13+Math.sin(t*Math.PI)*2.76
   }
   const trunk=walks.find(([q])=>Math.hypot(q[0]-q[2],q[1]-q[3])>20&&
     Math.abs((c-q[0])*(q[3]-q[1])-(d-q[1])*(q[2]-q[0]))<Math.hypot(q[0]-q[2],q[1]-q[3])&&
     Math.hypot(q[0]-c,q[1]-d)+Math.hypot(c-q[2],d-q[3])<Math.hypot(q[0]-q[2],q[1]-q[3])+1)
   const h=trunk?gardenHeight(c,d,trunk[0]):elevation(s,c,d)+.13
   return (elevation(s,a,b)+.13)*(1-t)+h*t+.21*Math.sin(t*Math.PI)
 }
 for(const [id,[p,w,l,kind,name]] of s.roads.entries()){
   if(measured.has(id))continue
   if(!l||Math.abs(p[0])>930||Math.abs(p[1])>900||name==='Avenue of Stars'||l>2)continue
   const pathBridge=w<3&&kind==='footway'
   const garden=pathBridge&&p[0]<0&&p[0]>-250&&p[1]>-300&&p[1]<30
   const width=garden?2.24:w<3?3.1:w+.65
   const surface=(x,z)=>garden?gardenHeight(x,z,p):elevation(s,x,z)+l*6.8
   const thickness=garden?.31:.8
   let toPier=14
   for(let i=2;i<p.length;i+=2){
     const ax=p[i-2],az=p[i-1],bx=p[i],bz=p[i+1]
     const len=Math.hypot(bx-ax,bz-az)
     if(len<.1)continue
     const dx=(bx-ax)/len,dz=(bz-az)/len
     const u=dz*width/2,v=-dx*width/2
     const n=Math.ceil(len/3.8)
     let x0=ax,z0=az,h0=surface(ax,az)
     for(let j=1;j<=n;j++){
       const x1=ax+(bx-ax)*j/n,z1=az+(bz-az)*j/n,h1=surface(x1,z1)
       const path=[x0+u,z0+v,x0-u,z0-v,x1-u,z1-v,x1+u,z1+v]
       const dy=h1-h0
       const angle=Math.atan2(dx,dz),pitch=-Math.atan2(dy,len/n)
       sections.push([(x0+x1)/2,(h0+h1)/2,(z0+z1)/2,angle,width,Math.hypot(len/n,dy),pitch,garden])
       solids.push([[path],Math.min(h0,h1)-thickness-.02,Math.max(h0,h1)+1.065,'bridge'])
       x0=x1;z0=z1;h0=h1
     }
     for(;toPier<len;toPier+=garden?13:30){
       const r=Math.min(.85,width*.135)
       let x,z,ok=false
       for(const t of [0,-2,2,-4,4,-7,7,-10,10,-13,13]){
         const dist=toPier+t
         if(dist<.5||dist>len-.5)continue
         x=ax+dist*dx;z=az+dist*dz
         if(!clear(x,z,r+.34)||piers.some(p=>(x-p[0])**2+(z-p[2])**2<12))continue
         ok=true;break
       }
       if(!ok)continue
       const h=surface(x,z),base=elevation(s,x,z)-.32,top=h-thickness*.5
       piers.push([x,(base+top)/2,z,0,r*2,top-base,r*2])
       solids.push([[[x-r,z-r,x+r,z-r,x+r,z+r,x-r,z+r]],base,top,'pier'])
     }
     toPier-=len
   }
 }
 // The Park Drive scan stops short of the first twenty metres of road.
 // Derive both the short infill and its contact from one measured profile.
 const rampId=1400,grade=structures.find(q=>q.decks?.[rampId])?.decks[rampId]
 if(grade){
    const [p,w]=s.roads[rampId]
    let distance=0
    for(let j=0;j<grade.length;j++){
       const a=p[2*j],b=p[2*j+1],dx=p[2*j+2]-a,dz=p[2*j+3]-b
       const h=grade[j],n=h.length-1,len=Math.hypot(dx,dz),step=len/n
       const u=dz*w*.5/len,v=-dx*w*.5/len
       for(let k=0;k<n;k++){
          distance+=step
          if(distance>=29)continue
          const x=a+dx*(k+.5)/n,z=b+dz*(k+.5)/n,y=(h[k]+h[k+1])*.5
          if(y<elevation(s,x,z)+.035)continue
          const rise=h[k+1]-h[k],du=dx/(2*n),dv=dz/(2*n)
          ramps.push([x,y-.007,z,Math.atan2(dx,dz),w,1,Math.hypot(step,rise)+.17,-Math.atan2(rise,step)])
          solids.push([[[x-du+u,z-dv+v,x-du-u,z-dv-v,x+du-u,z+dv-v,x+du+u,z+dv+v]],1,y-.007,'bridge'])
       }
    }
 }
 const promenade=promenadeData(measured)
 solids.push(...promenade.solids)
 return {sections,solids,piers,ramps,promenade}
}
