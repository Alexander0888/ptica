import {geometry,rng,TAU} from './lib.js'
import {batch,propMaterial} from './parts.js'
import {contains} from './collision.js'
import {along} from './ground.js'
import {roadSpace} from './roadspace.js'

// A curved spine, with separate tapered leaflets on the two edges.
// All the foliage uses actual vertices with a shared wind field.
function plantShape(palm){
 const pos=[],norm=[],colour=[],tri=[],r=rng(palm?275:91)
 const vertex=(x,y,z,k,bark=false)=>{
    const n=pos.length/3
    pos.push(x,y,z)
    norm.push(Math.cos(x)*.39,.82,Math.sin(z)*.39)
    colour.push(...(bark?[.49*k,.373*k,.25*k,.035]:[.271*k,.471*k,.204*k,.11]))
    return n
 }
 const quad=(a,b,c,d)=>tri.push(a,b,c,a,c,d)
 const h=palm?7.54:0
 if(palm){
   for(let j=0;j<=25;j++){
     const u=j/25,y=u*(h+.58)-.36,w=.139+Math.pow(1-u,10)*.16+.049*Math.sin(u*2.13)+(j%2)*.018
     for(let i=0;i<8;i++){
       const a=TAU*i/8
       const p=vertex(w*Math.cos(a)+.19*u*u,y,w*Math.sin(a),(.8+.19*Math.cos(a))*(j%2?.78:1.04),true)
       const q=i===7?p-7:p+1
       if(j)quad(p-8,q-8,q,p)
     }
   }
 }
 for(let j=0;j<(palm?16:21);j++){
   const a=j*2.399+r()*.27,c=Math.cos(a),s=Math.sin(a)
   const run=palm?3.29+r()*1.15-j*.112:.31+r()*.77
   const fall=palm?j*.23-2.12:.095+r()*.86
   const bend=palm?.67+r()*.65:.16+r()*.27
   const spine=t=>[palm?.19:0,h+(palm?0:-.059)+t*fall+bend*Math.sin(t*Math.PI),run*t]
   const point=(t,x,drop,value,advance=0)=>{
     const [u,y,d]=spine(t)
     return vertex(u+c*(d+advance)-s*x,y-drop,s*(d+advance)+c*x,value)
   }
   const n=palm?18:5,k=.55+r()*.61
   let last
   for(let i=0;i<=n;i++){
      const t=i/n,weight=k*(.70+.31*t)
      const w=palm?.026*(1.-t*.83):.055*Math.sin(t*Math.PI)+.001
      const p=point(t,-w,.39*w,weight),q=point(t,w,0,weight*.71)
      if(i)quad(last,last+1,q,p)
      last=p
      if(palm&&i>1&&i<n){
         for(const side of [-1,1]){
           const extent=side*(.21+.44*Math.sin(Math.PI*t))*(.82+.29*r())
           const sag=(.15+.53*t)*(.8+r()*.55)
           const v=point(t+.041,0,.009,weight)
           const mid=point(t,extent*.49,sag*.28,weight*1.23,.24)
           const tip=point(t,extent,sag,weight*.79,.36+r()*.18)
           const mid2=point(t+.032,extent*.49,sag*.36,weight,.24)
           quad(p,v,mid2,mid)
           tri.push(mid,mid2,tip)
         }
      }
   }
 }
 return geometry({position:[3,pos],normal:[3,norm],paint:[4,colour]},tri)
}

export function palmSite(x,z,index,sy){
  if(index%11!==0||sy<.64||sy>1.87)return false
  return (x>-290&&x<48&&z>-411&&z<38)||
    (x>-239&&x<130&&z>534&&z<659)||(x>226&&x<380&&z>240&&z<381)
}
export function planting(scene,s,rows,time,level,shadows){
 const small=[],palms=[],r=rng(937),clear=roadSpace(s,true)
 const shore=Object.keys(s.surface.lakes).map(i=>s.ponds[i])
 const water=shore.concat((s.surface.pools||[]).map(p=>p.paths))
 const add=(x,z,k)=>{
   if(!clear(x,z,.83)||water.some(q=>contains(q,x,z)))return
   const y=level(x,z)
   if(Math.abs(level(x+.45,z)-level(x-.45,z))>.59||Math.abs(level(x,z+.45)-level(x,z-.45))>.59)return
   const a=r()*TAU
   small.push([x,y,z,a,k,k*(.79+r()*.52),k])
   shadows.push([x,y,z,a,k*.33])
 }
 for(const [i,row] of rows.entries()){
   const [x,y,z,a,k,sy]=row
   if(palmSite(x,z,i)){
      const w=Math.min(1.32,.51+.59*k)
      palms.push([x,y,z,a,w,sy||w,w])
   }
   if(!((x>-307&&x<48&&z>-411&&z<74)||(x>-239&&x<117&&z>526&&z<659)||(x>225&&x<391&&z>240&&z<381)))continue
   if(r()<.58)continue
   for(let j=0;j<3;j++){
      const theta=a+j*1.17
      add(x+Math.cos(theta)*1.06,z+Math.sin(theta)*1.06,.72+r()*.99)
   }
 }
 for(const q of shore){
   const p=q[0]
   along([...p,...p.slice(0,2)],1.31,(x,z,dx,dz)=>{
      if(r()<.31)return
      const side=contains(q,x+dz*.6,z-dx*.6)?-1:1
      add(x+side*dz*.94,z-side*dx*.94,.61+r()*.78)
   })
 }
 const mat=propMaterial(time,`
    float sw=smoothstep(.13,.94,p.y);
    float breeze=sin(1.41*time+phase)+.42*sin(3.2*time+phase+p.x*.63);
    float k=paint.a>.08?.043:.003;
    p.x+=k*breeze*sw*(1.+.24*p.y);
    p.z+=k*sw*cos(phase+.8*time);
 `,`
   float wash=.5+.5*cos(phase*3.712);
   vC*=vec3(.80+wash*.32,.78+.16*wash,.98);
   vC+=max(n.y,0.)*vec3(.026,.047,.064);
   vC+=vec3(.102,.055,.023)*pow(.5+.5*cos(origin.x*.19+origin.z*.07),3.);
   vC*=.56+.44*smoothstep(.01,.76,p.y);
 `)
 batch(scene,plantShape(false),mat,small,174)
 batch(scene,plantShape(true),mat,palms,360)
 return {palms:palms.length,shrubs:small.length}
}
