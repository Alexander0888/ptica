import * as T from 'three'
import {geometry,fogGLSL} from './lib.js'
import {roadSpace} from './roadspace.js'

// Location and width of the clear part of the junction in the road mesh.
// White arrows and crossings use the direction of the mapped traffic lane.
const boxes=[[68.6,455.9,23.6,9.52,.061],[63.37,365.23,16.84,6.15,.026]]
const white=[.605,.605,.562],yellow=[.742,.477,.102],amber=[.695,.448,.078]
export function turnAt(p,back){
 for(let j=p.length-2;j>0;j-=2){
    const dx=p[j]-p[j-2],dz=p[j+1]-p[j-1],len=Math.hypot(dx,dz)
    if(len>back&&len>.01)return [p[j]-back*dx/len,p[j+1]-back*dz/len,dx/len,dz/len]
    back-=len
 }
 return null
}
export function paintStreets(s,level,clear=roadSpace(s)){
 const pos=[],ink=[],idx=[],signals=[]
 const {crossings,turns}=s.roadmarks
 // Split ribbons at the same vertical, horizontal and diagonal grid edges
 // as the rendered terrain. This keeps markings seated on sloping roads.
 function line(x,z,b,e,width,c=white){
    const dx=b-x,dz=e-z,len=Math.hypot(dx,dz)
    if(len<.014)return
    const u=dz/len*width*.5,v=-dx/len*width*.5
    const ts=[0,1]
    for(const [a,d] of [[x,dx],[z,dz],[x+z,dx+dz]]){
       for(let k=5*Math.ceil(Math.min(a,a+d)/5);k<Math.max(a,a+d);k+=5){
          const t=(k-a)/d
          if(t>.001&&t<.999)ts.push(t)
       }
    }
    ts.sort((a,b)=>a-b)
    let prev=-1
    for(const t of ts){
       const i=pos.length/3,a=x+t*dx,b=z+t*dz
       pos.push(a-u,level(a-u,b-v)+.029,b-v,a+u,level(a+u,b+v)+.029,b+v)
       ink.push(...c,...c)
       if(prev>=0)idx.push(prev,i,prev+1,prev+1,i,i+1)
       prev=i
    }
 }
 function polygon(points,color=white){
    const n=pos.length/3
    for(const [x,z] of points){
       pos.push(x,level(x,z)+.032,z);ink.push(...color)
    }
    for(let j=2;j<points.length;j++)idx.push(n,n+j-1,n+j)
 }
 // Offsets are in the local left and forward axes of the road.
 const frame=(x,z,u,v)=>(across,fwd)=>[x+v*across+u*fwd,z-u*across+v*fwd]
 let arrows=0,dashes=0
 for(const [i,[p,w,l,k,name,one]] of s.roads.entries()){
    if(w<5.49||l||!name||k==='pedestrian'||k==='service'||Math.abs(p[0])>865||Math.abs(p[1])>855||s.trafficGrades?.[i])continue
    const count=Math.max(2,Math.round(w/3.2)),space=w/count
    let dist=0
    for(let j=2;j<p.length;j+=2){
       const dx=p[j]-p[j-2],dz=p[j+1]-p[j-1],d=Math.hypot(dx,dz)
       if(d<.01)continue
       const u=dx/d,v=dz/d,at=frame(p[j-2],p[j-1],u,v)
       for(let lane=1;lane<count;lane++){
          const side=w*.5-lane*space
          for(let t=-(dist%5.85);t<d;t+=5.85){
             const a=Math.max(0,t),b=Math.min(d,t+1.92)
             if(b-a<.11)continue
             const [x,z]=at(side,(a+b)*.5)
             if(!clear(x,z,.65,u,v)||crossings.some(([X,Z,,w])=>(X-x)**2+(Z-z)**2<(w*.4+1.85)**2))continue
             line(...at(side,a),...at(side,b),.137);dashes++
          }
       }
       dist+=d
    }
    if(!turns[i])continue
    for(const length of [12,36,63]){
       if(length>dist-3)continue
       const loc=turnAt(p,length)
       if(!loc)continue
       const [x,z,u,v]=loc
       if(!clear(x,z,1.55,u,v)||crossings.some(([X,Z])=>(X-x)**2+(Z-z)**2<37))continue
       const row=frame(x,z,u,v)
       for(const [n,kind] of turns[i].entries()){
          if(!kind.match(/through|left|right/))continue
          const at=frame(...row(w*.5-(n+.5)*space,0),u,v)
          line(...at(0,-2.3),...at(0,.68),.172)
          if(kind.includes('through')){
             line(...at(0,.56),...at(0,1.35),.172)
             polygon([at(-.43,1.21),at(0,2.44),at(.43,1.21)])
          }
          for(const side of [1,-1])if(kind.includes(side===1?'left':'right')){
             line(...at(0,.56),...at(side*.62,1.12),.186)
             polygon([at(side*.72,.55),at(side*1.12,1.54),at(side*.18,1.36)])
          }
          arrows++
       }
    }
 }
 for(const [x,z,a,w,controlled,id] of crossings){
    const u=Math.sin(a),v=Math.cos(a),at=frame(x,z,u,v)
    const width=w*.5-.31
    if(s.trafficGrades?.[id])continue
    if(controlled){
       // Two rows of short yellow studs flank a signal-controlled crossing.
       for(const f of [-1.86,1.86]){
          const n=Math.max(3,Math.round(w/.86))
          for(let j=0;j<n;j++){
            const l=width*(2*(j+.5)/n-1)
            line(...at(l-.172,f),...at(l+.172,f),.39,yellow)
          }
       }
       for(const side of s.roads[id][5]?[1]:[1,-1]){
          line(...at(width*side,-3.21*side),...at(s.roads[id][5]?-width:0,-3.21*side),.245)
          const [X,Z]=at((width+1.163)*side,1.62*side)
          if(clear(X,Z,.18))signals.push([X,level(X,Z)-.046,Z,a+(side===1?0:Math.PI)])
       }
    }else{
       const n=Math.max(4,Math.round(w/.97))
       for(let j=0;j<n;j++){
          const l=width*(2*(j+.5)/n-1)
          line(...at(l,-1.44),...at(l,1.44),.433,[.648,.611,.508])
       }
    }
 }
 for(const [x,z,w,d,a] of boxes){
    const at=frame(x,z,Math.sin(a),Math.cos(a))
    for(const side of [-1,1]){
       line(...at(-w*.5,side*d*.5),...at(w*.5,side*d*.5),.148,amber)
       line(...at(side*w*.5,-d*.5),...at(side*w*.5,d*.5),.148,amber)
       for(let m=-Math.floor((w+d)/7);m<=Math.floor((w+d)/7);m++){
          const k=m*3.5,left=Math.max(-w*.5,k-d*.5),right=Math.min(w*.5,k+d*.5)
          line(...at(left,(k-left)*side),...at(right,(k-right)*side),.132,amber)
       }
    }
 }
 return {pos,ink,idx,signals,arrows,dashes}
}
export function markings(scene,s,level,clear){
 const {pos,ink,idx,signals,arrows,dashes}=paintStreets(s,level,clear)
 const material=new T.ShaderMaterial({
   side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
   vertexShader:`attribute vec3 ink;varying vec3 shade,vW;
     void main(){vW=position;shade=ink;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 shade,vW;
     ${fogGLSL}
     void main(){
       float grain=fract(sin(dot(floor(vW.xz*31.),vec2(9.94,17.17)))*481.14);
       float wash=.86+.135*sin(vW.x*.22+vW.z*.26)+.077*(grain-.5);
       gl_FragColor=vec4(haze(shade*wash,vW),1.);
     }`
 })
 const mesh=new T.Mesh(geometry({position:[3,pos],ink:[3,ink]},idx),material)
 scene.add(mesh)
 return {signals,arrows,dashes}
}
