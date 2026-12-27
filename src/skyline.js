import * as T from 'three'
import {batch,model,propMaterial} from './parts.js'
import {lights} from './ground.js'
import {TAU,geometry,rng,fogGLSL} from './lib.js'

// Distant architectural features keyed by LandsD building ID. Tower positions
// come from the same HK survey coordinates as the foreground.
export function skyline(scene,rows,time){
 const m=model(),dots=[],r=rng(8791)
 const skyFace=propMaterial(time)
 const line=(a,b,size,color,glow=1.3)=>{
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
   const theta=Math.atan2(dx,dz),tilt=-Math.atan2(dy,Math.hypot(dx,dz))
   m.box((b[0]+a[0])/2,(b[1]+a[1])/2,(b[2]+a[2])/2,size,size,Math.hypot(dx,dy,dz),color,glow,theta,tilt)
 }
 const flash=(x,y,z)=>dots.push([x,y,z,2,.04,.01,3.8])
 for(const row of rows){
   const [paths,base,h,kind,name,,id]=row
   const p=paths[0],extent=h-base
   if(extent<58)continue
   let x=0,z=0
   for(let k=0;k<p.length;k+=2){x+=p[k];z+=p[k+1]}
   x/=p.length/2;z/=p.length/2
   if(extent>95||r()<.27){
     m.box(x,h+1.23,z,7,2.48,7,0x464756)
     m.pole(x,h+3.55,z,.49,6,.49,0x808399)
     flash(x,h+6.3,z)
   }
   if(id===96327){
     row[2]=309
     const corners=[[154,2039],[166,2115],[235,2102]]
     const apex=[185,342,2081]
     for(let i=0;i<3;i++){
       const [a,b]=corners[i],[c,d]=corners[(i+1)%3]
       line([a,61,b],[a,309,b],2,0xffd674)
       line([a,309,b],[c,309,d],2.3,0xffdfa2)
       line([a,309,b],apex,2,0xffedb9)
       for(let k=1;k<10;k++){
          const f=k/10
          line([a+(c-a)*f,308,b+(d-b)*f],apex,1.38,0xb3b5b0,.89)
       }
     }
     m.pole(185,359,2081,1.78,42,1.78,0xffffb1,1.42)
     for(let i=0;i<4;i++)m.pole(185,343+i*8.3,2081,4,6.9,4,[0xff4f38,0xe052ff,0xffe874,0x38f4e3][i],1.74)
     flash(185,381,2081)
   }else if(id===121177){
     row[2]=237
     const corner=[[-1062,2139],[-1007,2154],[-1023,2210],[-1079,2193]]
     for(let i=0;i<4;i++){
       const [a,b]=corner[i],[c,d]=corner[(i+1)%4]
       const top=i===0?308:i===3?237:i===1?268:237
       line([a,21,b],[a,top,b],1.36,0xf8ffff,1.53)
       for(let j=0;j<4;j++){
          const y=21+j*54
          line([j%2?a:c,y,j%2?b:d],[j%2?c:a,y+54,j%2?d:b],1.68,0xcbe9ff,1.52)
       }
     }
     m.box(-1044,253,2165,33,31,30,0x31405c,.52,-.28)
     m.box(-1052,284,2153,17,32,17,0x253e55,.61,-.28)
     line([-1079,237,2193],[-1062,308,2139],1.4,0xe4f7ff)
     line([-1007,268,2154],[-1062,308,2139],1.7,0xe4f7ff)
     line([-1062,308,2139],[-1023,237,2210],1.7,0xe4f7ff)
     for(const dx of [0,7]){
       m.pole(-1057+dx,331,2146+dx,.93,69,.93,0xd8e9f7,1.23)
       flash(-1057+dx,366,2146+dx)
     }
   }else if(id===239374||id===197112){
     const ifc=id===239374,x0=ifc?-1280:-1182,z0=ifc?1506:-496
     row[2]=h-(ifc?26:8)
     const rad=ifc?31:40
     const n=ifc?20:12
     for(let i=0;i<n;i++){
       const angle=i/n*TAU
       const dx=Math.sin(angle),dz=Math.cos(angle)
       const ht=h-(ifc?13*Math.abs(Math.sin(angle*2)):4)
       const col=ifc?0xe0f6ff:0xbde7ff
       const top=[x0+dx*(rad-5),ht,z0+dz*(rad-5)]
       line([x0+dx*rad,h-(ifc?30:13),z0+dz*rad],top,ifc?2.2:1.53,col,1.16)
       if(i%3===0)flash(...top)
       if(ifc){
         line([x0+dx*32,110,z0+dz*32],[x0+dx*33,h-27,z0+dz*33],.67,0x96cbec,.85)
       }
     }
     m.pole(x0,h-(ifc?20:6),z0,ifc?49:57,ifc?23:8,ifc?49:57,0x71899c,.72)
   }else if(id===66262){
     for(let k=0;k<26;k++){
       const y=55+k*9.5,col=new T.Color().setHSL(k/27,.90,.59).getHex()
       for(let i=0;i<p.length;i+=2){
         line([p[i],y,p[i+1]],[p[(i+2)%p.length],y,p[(i+3)%p.length]],1.85,col,1.69)
       }
     }
     m.pole(-1749,323,1582,1.55,46,1.55,0xbff5fa,1.4)
     flash(-1749,346,1582)
   }else if(id===122080){
     row[2]=29
     conventionRoof(scene)
   }else if(extent>110&&r()<.72){
     const c=[0x7de3ff,0xffb776,0xff4760,0xffe2ab,0xa888ff,0x63fffa][id%6]
     const wide=r()<.5
     for(let i=0;i<p.length;i+=2){
       const x1=p[i],z1=p[i+1],x2=p[(i+2)%p.length],z2=p[(i+3)%p.length]
       if(Math.hypot(x1-x2,z1-z2)<3.6)continue
       line([x1,h+.36,z1],[x2,h+.36,z2],.94,c,1.35)
       if(wide&&i%4===0)line([x1,h*.69,z1],[x1,h,z1],.61,c,1.2)
     }
   }
 }
 batch(scene,m.build(),skyFace,[[0,0,0]])
 lights(scene,dots)
 const wheel=model()
 for(const side of [-1,1]){
   for(const sign of [-1,1])lineWheel([sign*14,4,side*5],[0,34,side*1.2],1.37,0xeb9995,1.15)
 }
 function lineWheel(a,b,w,c,glow){
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
   wheel.box((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,w,Math.hypot(dx,dy,dz),c,glow,Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)))
 }
 for(let k=0;k<42;k++){
   const a=k*TAU/42
   const pos=theta=>[Math.cos(theta)*29,34+Math.sin(theta)*29,0]
   const pt=pos(a)
   lineWheel(pt,pos(a+TAU/42),1.19,0xff5c6c,1.69)
   lineWheel([0,34,0],pt,.34,0xfd567d,1.14)
   wheel.box(pt[0],pt[1],pt[2],1.81,1.48,2.2,0xe9edec,1.52)
 }
 batch(scene,wheel.build(),skyFace,[[-1025,0,1498,.31]])
}
function conventionRoof(scene){
 const pts=[],idx=[],uv=[]
 for(let j=0;j<=24;j++){
   const v=j/24
   for(let i=0;i<=40;i++){
     const u=i/20-1
     const z=1594+v*240+Math.abs(u)**1.6*(58-32*v)
     const x=133+u*(82+19*Math.sin(v*Math.PI))+13*v
     const h=41+32*Math.sin((v*.85+.066)*Math.PI)*(1-u*u*.84)-15*Math.abs(u)*Math.sin(v*Math.PI)
     pts.push(x,h,z);uv.push(u,v)
     const k=pts.length/3-1
     if(i&&j)idx.push(k-42,k-41,k,k,k-1,k-42)
   }
 }
 const g=geometry({position:[3,pts],uv:[2,uv]},idx)
 g.computeVertexNormals()
 scene.add(new T.Mesh(g,new T.ShaderMaterial({
   side:T.DoubleSide,
   vertexShader:`varying vec3 v,n;varying vec2 coord;
   void main(){v=position;n=normal;coord=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 v,n;varying vec2 coord;
    ${fogGLSL}
    void main(){
      vec3 c=vec3(.22,.28,.38)+vec3(.44,.41,.36)*abs(n.z);
      c+=vec3(.83,.92,1.)*(1.-smoothstep(.005,.035,coord.y));
      c*=.9+.1*sin(coord.x*180.);
      gl_FragColor=vec4(haze(c,v),1.);
    }`
 })))
}
