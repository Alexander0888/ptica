import * as T from 'three'
import {batch,model,propMaterial} from './parts.js'
import {along,lights} from './ground.js'
import {contains} from './collision.js'
import {edge} from './flight.js'
import {rng,TAU} from './lib.js'
import {roadSpace} from './roadspace.js'
import {poolLanding} from './bridges.js'

export function parkPaths(s){
 const park=s.greens.find(q=>q[0].length>40&&contains(q,-183,-155)&&contains(q,-203,-95))
 const out=[]
 if(!park)return out
 const clear=roadSpace(s)
 for(const [p,w,l,k] of s.roads){
   if(l||w>4.4||!(k==='footway'||k==='path'||k==='pedestrian'))continue
   if(Math.abs(p[0]+174)>310||Math.abs(p[1]+160)>370)continue
   along(p,19,(x,z,dx,dz)=>{
     if(!contains(park,x,z)||!clear(x,z,1.3))return
     const u=x+dz*(w*.5+.42)
     let v=z-dx*(w*.5+.42)
     if(poolLanding.some(([a,b,w,d])=>Math.abs(a-u)<w*.5+.47&&Math.abs(b-v)<d*.5+.47))v+=2.45
     if(s.surface?.pools?.some(({paths})=>contains(paths,u,v)))return
     if(out.some(pt=>(pt[0]-u)**2+(pt[1]-v)**2<55)||s.ponds.some(q=>contains(q,u,v)))return
     out.push([u,v,Math.atan2(dx,dz)])
   })
 }
 return out
}
function flamingo(feeding){
 const m=model(),pink=0xf6aaa6,leg=0xc86e76,white=0xffe9cd,beak=0x261d29
 const oval=new T.SphereGeometry(.5,12,8)
 const wing=new T.SphereGeometry(.5,10,6)
 const segment=(a,b,r,c)=>{
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z
    m.pole(x+dx*.5,y+dy*.5,z+dz*.5,r,Math.hypot(dx,dy,dz)+.009,r,c,.72,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy))
 }
 for(const s of [-1,1]){
   const a=[s*.054,.626,0],h=[s*.071,.33,-.106+s*.041],b=[s*.067,-.04,.028+s*.102]
   segment(a,h,.017,leg);segment(h,b,.015,leg)
   m.part('leaf',...h,.03,.034,.03,leg,.72)
 }
 m.part(oval,0,.683,.001,.286,.31,.602,pink,.73,0,feeding?.48:-.23)
 for(const s of [-1,1]){
    const tilt=feeding?.40:-.14
    m.part(wing,s*.104,.7,-.035,.117,.217,.458,0xed978b,.73,0,tilt)
    m.part(wing,s*.062,.665,-.223,.139,.154,.245,0xb94e4e,.65,0,tilt)
    for(let j=0;j<5;j++)m.part('leaf',s*(.151-.009*j),.695-.003*j+.025*j*Math.sin(tilt),-.054-.031*j,.038,.045,.124,0xf5a08d,.59,0,tilt+.26)
 }
 const path=feeding?[[0,.671,.162],[0,.599,.298],[0,.464,.336],[0,.315,.306],[0,.176,.378],[0,.126,.442]]:
 [[0,.73,.182],[0,.827,.308],[0,.92,.312],[0,1.012,.214],[0,1.098,.181],[0,1.204,.224],[0,1.26,.304]]
 const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
 const neck=new T.TubeGeometry(curve,20,.032,8,false)
 const p=neck.attributes.position,n=neck.attributes.normal
 for(let i=0;i<p.count;i++){
   const u=neck.attributes.uv.getX(i),r=.009*Math.pow(1-u,3)-.010*u
   p.setXYZ(i,p.getX(i)+r*n.getX(i),p.getY(i)+r*n.getY(i),p.getZ(i)+r*n.getZ(i))
 }
 m.part(neck,0,0,0,1,1,1,0xffb7ab,.71)
 const [,y,z]=path.at(-1)
 m.part(wing,0,y,z,.099,.096,.142,white,.87)
 m.part(wing,0,y-.021,z+.08,.064,.06,.099,0xeb7f84,.89,0,.48)
 m.part(wing,0,y-.063,z+.115,.051,.094,.055,beak,.66,0,-.26)
 for(const s of [-1,1])m.part('leaf',s*.049,y+.009,z+.018,.014,.016,.014,beak,.66)
 return m.build()
}
export function park(scene,s,world,time,paths,shadows=[]){
 const lamps=[],benches=[],points=[],r=rng(991)
 const mat=propMaterial(time),lamp=model(),seat=model()
 const lips=[],rim=model()
 rim.box(0,.058,0,1,.144,.37,0xc3cdc9,.09)
 rim.box(0,.132,0,1,.012,.075,0x477797,.18)
 for(const {paths,y} of s.surface.pools||[])for(const p of paths){
   for(let j=0;j<p.length;j+=2){
      const i=(j+2)%p.length,dx=p[i]-p[j],dz=p[i+1]-p[j+1]
      lips.push([p[j]+dx*.5,y,p[j+1]+dz*.5,Math.atan2(-dz,dx),Math.hypot(dx,dz)+.058,1,1])
   }
 }
 batch(scene,rim.build(),mat,lips)
 if(lips.length){
    const base=model()
    base.box(0,.5,0,1,1,1,0x6d6770)
    const tiles=model()
    tiles.box(0,-.045,0,1,.09,1,0x74717a,.12)
    batch(scene,base.build(),mat,poolLanding.map(([x,z,w,d,top])=>[x,16,z,0,w,top-16.035,d]))
    batch(scene,tiles.build(),mat,poolLanding.map(([x,z,w,d,top])=>[x,top,z,0,w+.025,1,d+.04]))
    const rail=model()
    for(const side of [-1,1]){
       for(let i=0;i<=9;i+=3)rail.pole(.31*i,.44-.165*i,side*1.31,.054,.91,.054,0xb1b5bf)
       rail.pole(1.395,.1375,side*1.31,.077,3.29,.077,0xb1b5bf,0,0,0,Math.atan2(-.31,-.165))
    }
    batch(scene,rail.build(),mat,[[-98.59,19.02,-261.88,.055]])
 }
 lamp.pole(0,1.39,0,.094,2.86,.094,0x343239)
 lamp.pole(0,.227,0,.175,.51,.175,0x222935)
 lamp.pole(0,2.866,0,.261,.21,.261,0xffdb8f,1.31)
 lamp.pole(0,3.016,0,.434,.086,.434,0x36373b)
 for(const sign of [-1,1]){
    seat.box(0,.118,sign*.706,.432,.612,.091,0x3d4144)
    seat.box(.213,.691,sign*.706,.054,.58,.05,0x262b2a)
 }
 for(let i=0;i<3;i++){
    seat.box(.12-i*.17,.471,0,.149,.059,1.815,0x875636)
    seat.box(.19,.63+i*.124,0,.043,.111,1.815,0x86593e)
 }
 for(const [x,z,a] of paths){
    const y=world.level(x,z)
    lamps.push([x,y,z,a])
    shadows.push([x,y,z,a,.205])
    points.push([x,y+2.87,z,1,.721,.32,.5])
    if(r()<.29){
       const u=Math.sin(a),v=Math.cos(a),px=x+u*1.62,pz=z+v*1.62
       const y1=world.level(px-u*.706,pz-v*.706),y2=world.level(px+u*.706,pz+v*.706)
       const h=world.level(px,pz)
       if(Math.abs(y2-y1)<.27&&Math.abs(h-.5*(y1+y2))<.085&&!s.ponds.some(q=>contains(q,px,pz))){
          benches.push([px,.5*(y1+y2),pz,a,1,1,1,-Math.atan2(y2-y1,1.412)])
          for(const t of [-.63,0,.63])shadows.push([px+t*u,h,pz+t*v,a,.267])
       }
    }
 }
 batch(scene,lamp.build(),mat,lamps,230)
 batch(scene,seat.build(),mat,benches,230)
 lights(scene,points)
 const flocks=[[],[]],stones=[]
 const birds=propMaterial(time,`
   float clock=time*.83+phase*2.;
   float rise=smoothstep(.58,1.3,p.y);
   p.x+=rise*.115*sin(clock);
   p.y+=.012*sin(clock*2.1)*smoothstep(0.,.8,p.y);
   p.z+=rise*.042*sin(clock*2.4);
 `,`
   vC*=.49+.096*sin(phase*4.2)+.118*max(n.y,0.);
   vC+=vec3(.021,.043,.079)*max(0.,n.y);
 `)
 const rings=new T.ShaderMaterial({
   uniforms:{time},transparent:true,depthWrite:false,side:T.DoubleSide,
   vertexShader:`uniform float time;varying vec2 p;varying float age;
     void main(){
       p=uv-.5;
       age=fract(time*.388+float(gl_InstanceID)*.773);
       gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
     }`,
   fragmentShader:`varying vec2 p;varying float age;
     void main(){
       float r=length(p),q=age*.31-r;
       float ripple=exp(-abs(q+.073)*110.)*.63+exp(-abs(q)*152.);
       float alpha=clamp(age*8.,0.,1.)*pow(1.-age,1.6)*ripple;
       gl_FragColor=vec4(.61,.68,.79,alpha*.37);
     }`
 })
 const stone=model()
 stone.part('leaf',0,.05,0,1.12,.58,.814,0x575051)
 for(const [i,h] of Object.entries(s.surface.lakes)){
   const q=s.ponds[i],p=q[0]
   along([...p,...p.slice(0,2)],1.03,(x,z)=>{
      if(r()<.77)stones.push([x,h,z,r()*TAU,.58+r()*.77,.43+r()*.89,.85+r()*.75])
   })
   if(!contains(q,-214,-112))continue
   const places=[]
   for(let j=0;j<680&&places.length<93;j++){
      const [x0,z0]=[[-225,-116],[-237,-117],[-223,-103],[-204,-114],[-179,-123],[-166,-119],[-182,-108]][j%7]
      const x=x0+(r()-.5)*8,z=z0+(r()-.5)*7
      if(!contains(q,x,z)||edge(x,z,p).distance<1.05||places.some(([u,v])=>(x-u)**2+(z-v)**2<.83))continue
      places.push([x,z])
      const a=j%7+1.51*r()
      flocks[r()<.28?1:0].push([x,h+.04,z,a,.89+r()*.21])
   }
 }
 batch(scene,stone.build(),mat,stones,180)
 for(const [i,rows] of flocks.entries())batch(scene,flamingo(i===1),birds,rows)
 batch(scene,new T.PlaneGeometry(1.96,1.96).rotateX(-Math.PI/2),rings,flocks.flat().map(([x,y,z,a,k])=>[x,y+.012,z,a,k]))
 return {lamps:lamps.length,benches:benches.length,flamingos:flocks[0].length+flocks[1].length}
}
