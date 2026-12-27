import * as T from 'three'
import {walker,gait,stride} from './people.js'
import {closeWalker} from './close-walker.js'
import {doubleDecker,destinations} from './bus.js'
import {alongLane,makeConvoys} from './lanes.js'
import {assignTimetable,scheduledPose} from './timetable.js'
import {car,lightPools} from './taxi.js'
import {model,propMaterial,instances,pose} from './parts.js'
import {rng,TAU} from './lib.js'
import {contains} from './collision.js'
import {contacts} from './contacts.js'
import {upperWalks} from './promenade.js'
import {walkingCircuits,circuit,alongWalk} from './walks.js'

export function routes(s){
 const lines=[],walks=[]
 for(const [id,[p,w,l,k,name,one]] of s.roads.entries()){
   if(Math.abs(p[0])>1000||Math.abs(p[1])>1080||l>1)continue
   const foot=['footway','path','pedestrian'].includes(k)
   if(!foot&&(w<4||k==='service'||!name))continue
   for(let rev=0;rev<(one&&!foot?1:2);rev++){
     const ps=[]
     for(let i=0;i<p.length;i+=2)ps.push([p[i],p[i+1]])
     if(rev)ps.reverse()
     const parts=[]
     let length=0
     for(let i=1;i<ps.length;i++){
       const [x,z]=ps[i-1],dx=ps[i][0]-x,dz=ps[i][1]-z,d=Math.hypot(dx,dz)
       if(d<.1)continue
       const grade=s.trafficGrades?.[id]?.[rev?ps.length-1-i:i-1]
       parts.push({x,z,dx:dx/d,dz:dz/d,d,at:length,grade:grade?(rev?grade.slice().reverse():grade):null})
       length+=d
     }
     if(length<1)continue
     const line={id,rev,name,parts,length,foot,w,one,l,first:ps[0].join(),last:ps.at(-1).join()}
     const dest=foot?walks:lines
     dest.push(line)
   }
 }
 return {lines,walks}
}
export function traffic(scene,s,time,world){
 const r=rng(411)
 const {lines,walks}=routes(s)
 const material=propMaterial(time,'',`
  vec3 d=normalize(cameraPosition-vW);
  float spec=pow(1.-abs(dot(n,d)),4.);
  float light=.5+.5*sin(origin.x*.11+origin.z*.16);
  vC+=vec3(.078,.104,.15)*spec*(1.-min(1.,paint.a));
  vC+=vec3(.131,.085,.038)*light*max(0.,n.y)*(.5+.5*cos(phase));`)
 const humanMat=propMaterial(time,gait,`
  float k=fract(291.21*size);
  float shirt=1.-step(.0001,abs(paint.a-.243));
  vec3 dye=mix(vC,vC.brg,smoothstep(.43,.47,k));
  dye=mix(dye,dye.gbr,smoothstep(.73,.79,k));
  dye=mix(vec3(dot(dye,vec3(.28,.52,.20))),dye,.72);
  dye*=.68+.23*fract(k*3.1);
  vC=mix(vC,dye,shirt);
  vC*=vec3(.84,.84,.89)*(.94+.15*cos(phase*.14));
  vC+=vec3(.049,.044,.042)*max(n.y,0.);
  vC-=.58*max(vC-.35,0.);
 `)
 humanMat.vertexShader='attribute float bone; attribute vec4 bodyStep,rightStep,leftStep;\n'+humanMat.vertexShader
 const list=Array.from({length:9},()=>[])
 if(s.timetable)assignTimetable(s.timetable,list)
 else{
   makeConvoys(lines.filter(l=>!l.l),r,list)
   makeConvoys(lines.filter(l=>l.l&&l.parts.every(p=>p.grade)),rng(242),list)
 }
 function people(route,spacing){
   const count=Math.floor(route.length/spacing+r()),speed=.87+r()*.64
   const start=r()
   for(let j=0;j<count;j++){
      const t=((j+start+r()*.74)%count)*route.length/count
      const lateral=route.deck?-.35-r()*.7:-.335-r()*.21
      list[5+Math.floor(r()*4)].push({route,t,speed,lateral,scale:.88+r()*.17})
   }
 }
 for(const line of walkingCircuits(walks))people(line,26)
 for(const {id,y,points} of upperWalks){
   if(!s.measured?.has(id))continue
   const parts=[]
   let length=0
   for(let i=1;i<points.length;i++){
         const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z,d=Math.hypot(dx,dz)
         parts.push({x,z,dx:dx/d,dz:dz/d,d,at:length})
         length+=d
   }
   people(circuit(parts,length,y),11)
 }
 const colours=[0xe11324,0x9b9fa7,0x384252,0xce1f2c,0xe5aa45,0xd6916c,0x496f9b,0xe6d8cd,0xa04043]
 const pedestrians=(geo,count)=>{
   const motion=new T.InstancedInterleavedBuffer(new Float32Array(count*12),12,1).setUsage(T.DynamicDrawUsage)
   for(const [i,name] of ['bodyStep','rightStep','leftStep'].entries())geo.setAttribute(name,new T.InterleavedBufferAttribute(motion,4,i*4))
   return instances(scene,geo,humanMat,count,true)
 }
 const close=list.map((items,i)=>i>=5?pedestrians(closeWalker(colours[i],i-5),items.length):null)
 const batches=list.map((items,i)=>{
   const c=colours[i]
   const geo=i<3?car(c):i<5?doubleDecker(c):walker(c,i-5)
   return i<5?instances(scene,geo,material,items.length,true):pedestrians(geo,items.length)
 })
 const led=[destinations(scene,batches[3],0),destinations(scene,batches[4],1)]
 const pools=lightPools(scene,list.slice(0,5).reduce((n,a)=>n+a.length,0))
 const shade=contacts(scene,list.reduce((n,a)=>n+a.length,0))
 const obstacles=[]
 let last=0,nearest=null
 function update(t,f){
   const dt=Math.max(0,t-last);last=t
   obstacles.length=0
   nearest=null;let best=60*60
   for(let j=0;j<list.length;j++){
     let count=0,nearCount=0
     for(const a of list[j]){
       const line=a.route
       let x,z,dx,dz,height,tilt
       if(!a.period){
          a.t+=dt*a.speed
          if(a.t>=line.length){a.t%=line.length;if(j<5)a.angle=undefined}
       }
       if(a.period){
          const p=scheduledPose(a,t)
          if(!p)continue
          ;({x,z,dx,dz,height,tilt}=p)
       }else if(j<5){
          if(f){
            const first=line.parts[0],d=650+line.length
            if((first.x-f.x)**2+(first.z-f.z)**2>d*d)continue
          }
          ;({x,z,dx,dz,height,tilt}=alongLane(line,a.t,a.side,j>=3))
       }else{
          ;({x,z,dx,dz}=alongWalk(line,a.t,a.lateral))
          if(line.deck){height=line.deck;tilt=0}
       }
       const y=(height??world.level(x,z))+.08
       const range2=f?(x-f.x)**2+(z-f.z)**2:Infinity
       if(f&&range2>(j<5?650:245)**2)continue
       if(world.grid.lookup(x,z).some(o=>o.lo<=y+1&&o.hi>y+1&&o.kind==='wall'&&contains(o.paths,x,z)))continue
       const ang=Math.atan2(dx,dz)
       a.angle=a.period?ang:(a.angle??ang)+Math.atan2(Math.sin(ang-(a.angle??ang)),Math.cos(ang-(a.angle??ang)))*Math.min(1,dt*8)
       const foot=j>=5,bus=j===3||j===4
       const run=foot?.65:bus?4.42:1.68
       const ax=Math.sin(a.angle)*run,az=Math.cos(a.angle)*run
       const pitch=tilt??-Math.atan2(world.level(x+ax,z+az)-world.level(x-ax,z-az),run*2)
       shade.add(x,y-.08,z,a.angle,pitch,bus,foot)
       if(j<5){
         pools.put(x,y,z,a.angle,bus,pitch)
         if(f&&f.y<75){
           const d=((x-f.x)**2+(z-f.z)**2)*(j>=3?.65:1)
           if(d<34**2&&Math.abs(y-f.y)<18)obstacles.push({x,y,z,s:Math.sin(a.angle),c:Math.cos(a.angle),speed:a.speed,bus:j>=3})
           if(d<best){
             best=d
             nearest={x,y:y+1,z,vx:dx*a.speed,vz:dz*a.speed,bus:j>=3}
           }
         }
       }
       const size=a.scale||1
       if(foot){
          const near=range2+((f?.y??y)-y-.9)**2<38**2
          const person=near?close[j]:batches[j],id=near?nearCount++:count++
          stride(person.geometry.attributes.bodyStep.data.array,id,t,size,a.speed)
          const width=size*(.987+.079*Math.sin(size*941.72))
          pose(person,id,x,y-(near?.094:.11),z,a.angle,width,size,size)
       }else pose(batches[j],count++,x,y,z,a.angle,size,size,size,pitch)
     }
     batches[j].count=count;batches[j].instanceMatrix.needsUpdate=true
     if(close[j]){
        close[j].count=nearCount
        close[j].instanceMatrix.needsUpdate=true
        close[j].geometry.attributes.bodyStep.data.needsUpdate=true
        batches[j].geometry.attributes.bodyStep.data.needsUpdate=true
     }
   }
   led.forEach((m,i)=>{if(m)m.count=batches[3+i].count})
   pools.commit()
   shade.finish()
 }
 update(0)
 return {update,obstacles,near:()=>nearest,counts:list.map(l=>l.length)}
}
