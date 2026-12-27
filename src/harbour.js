import * as T from 'three'
import {rng,TAU,geometry,fogGLSL} from './lib.js'
import {instances,propMaterial,model,pose} from './parts.js'

// Double-ended green and cream ferries, with lights along both promenades.
function ferry(){
 const m=model(),green=0x17604f,cream=0xe4d8bd,white=0xfffcda,iron=0x192429
 function shell(y,width,depth,length,colour,glow){
   m.box(0,y,0,width,depth,length-width,colour,glow)
   for(const sign of [-1,1])m.pole(0,y,sign*(length-width)/2,width,depth,width,colour,glow)
 }
 shell(.64,9.2,2.65,32.4,0x122b29)
 shell(1.6,9.61,1.70,33,green,.16)
 shell(1.54,9.76,.23,33.1,iron)
 shell(2.32,9.85,.27,33.4,cream,.18)
 shell(4.72,9.77,.26,32,cream,.16)
 shell(4.37,9.43,.59,31.7,green,.18)
 shell(7.24,9.5,.34,30,cream,.21)
 shell(7.53,9.37,.16,29.9,0x64746b,.24)
 m.box(0,3.21,0,7.86,1.73,25.7,0xb69b78,.58)
 m.box(0,5.9,0,7.89,2.23,22.9,0xe7c08d,.58)
 for(const s of [-1,1]){
   m.box(4.56*s,3.29,0,.14,1.72,22.1,0x1c3738)
   m.box(4.55*s,5.89,0,.15,2.24,20.48,0x273637)
   for(let i=-7;i<=7;i++){
     const z=i*1.42
     for(const y of [3.44,6.11]){
       m.box(s*4.667,y,z,.16,1.38,1.19,0xffdd9f,.54+Math.cos(i*15+y)*.2)
       m.box(s*4.762,y+.56,z,.13,.11,1.18,0xffeaca,1.35)
       m.box(s*4.78,y-.19,z+.095,.075,.58,.25,0x3b322b)
       m.part('leaf',s*4.77,y+.19,z+.105,.16,.26,.27,0x6c503e)
       m.box(s*4.78,y-.3,z,.09,.069,1.45,0x714534)
     }
     m.box(s*4.85,5.23,z,.15,.571,1.425,cream,.29)
     m.box(s*4.82,4.77,z,.12,.063,1.44,0xffde9c,1.58)
     m.pole(s*4.73,6.04,z-.629,.125,2.12,.125,cream,.45)
     if(i%3===0)m.pole(s*4.99,1.41,z,.93,.29,.93,0x141619,0,0,0,1.57)
   }
   for(const x of [-3.54,3.54]){
     m.pole(x,4.90,s*11.67,.187,5.06,.187,cream,.33)
     m.box(x,3.37,s*13.21,.14,1.21,2.95,0x33785a)
     m.box(x,4.01,s*13.21,.14,.10,2.95,0xffdeaf,.61)
   }
   m.box(0,8.33,s*7.42,5.64,1.65,4.26,cream,.16)
   m.box(0,8.58,s*7.42,5.76,.75,4.33,0x385060)
   m.box(0,9.2,s*7.42,6,.26,4.66,cream,.64)
   for(let i=-2;i<=2;i++){
     m.box(i*1.06,8.55,s*9.62,.91,.6,.1,0xfbd797,.62)
   }
   m.pole(0,10.32,s*6.03,.087,4.78,.087,cream)
   m.pole(0,12.83,s*6.03,.26,.38,.26,s<0?0xf33517:white,2)
   m.pole(s*3.39,8.02,0,.23,.54,.23,s>0?0x20f786:0xff3b1b,2)
 }
 m.pole(0,9,0,2.36,3.45,2.36,0xe9b464,.28)
 m.pole(0,10.68,0,2.42,.8,2.42,iron)
 return m.build()
}
function launch(){
 const m=model()
 m.part('ball',0,1.04,0,6.6,3.8,20,0xe5e4dc,.28)
 m.box(0,2.33,-1,5.51,1.77,11.5,0xb3c4bf,.37)
 m.box(0,3.63,-2.22,4.4,1.38,7.62,0x162d3e)
 m.box(0,4.4,-2.22,4.66,.17,7.9,0xdddfd9,.48)
 m.pole(0,5.44,-2,.1,2.1,.1,0xb4bfbc)
 for(const sign of [-1,1]){
   m.box(sign*2.29,3.77,-2.32,.1,.65,5,0xffe3ac,.74)
   m.box(sign*2.41,2.09,-2.35,.8,.16,9,0x62beff,1.66)
   m.box(sign*2.1,2.74,4.41,.41,.18,.46,0xe6ecff,2)
 }
 return m.build()
}
function wakeMaterial(time,noise){
 return new T.ShaderMaterial({uniforms:{noise:{value:noise},time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
   vertexShader:`varying vec2 st;
   void main(){
     st=uv;
     gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
   }`,
   fragmentShader:`uniform float time;uniform sampler2D noise;
   varying vec2 st;void main(){
     float h=st.y;
     float dx=abs(st.x-.5);
     float n=texture2D(noise,st*vec2(.08,.29)-vec2(.0,time*.016)).r;
     float track=abs(dx-.095-h*.33-n*.02);
     float foam=(1.-smoothstep(.0,.6,dx))*exp(-dx*15.)*smoothstep(.08,.25,h);
     float waves=exp(-track*(43.-h*21.))*(.42+.58*cos(38.*h+dx*53.+time*3.9));
     float strength=(waves+foam)*pow(1.-h,1.28)*smoothstep(0.,.08,h)*(.22+n*1.4);
     gl_FragColor=vec4(vec3(.35,.62,.72),strength*.7);
   }`})
}
// Curves lie in the harbour. A double-ended ferry reverses naturally at
// a pier, while the smaller craft follow closed routes.
export function ships(scene,time,noise){
 const green=ferry(),speedboat=launch(),material=propMaterial(time)
 const paths=[
   // One full harbour schedule lasts 1,152 seconds. Offset the launches
   // so that crossing the ferry channels always leaves room for both hulls.
   [0,[[ -352,697],[-418,863],[-525,1068],[-701,1310],[-900,1450]],.084,144],
   [0,[[-242,693],[-149,830],[38,1045],[136,1245],[168,1387]],.462,144],
   [0,[[-845,12],[-823,319],[-935,638],[-1340,992],[-1564,1086]],.201,192],
   [0,[[550,670],[896,814],[1254,973],[1646,1176]],.26,144],
   [1,[[-744,704],[-455,764],[-106,794],[319,706],[626,834],[370,978],[-235,995],[-718,1052],[-973,858]],.9593333,192],
   [1,[[-768,-56],[-771,129],[-813,325],[-988,472],[-1089,83],[-922,-73]],.3565625,128],
   [1,[[-876,1092],[-237,1177],[446,1059],[1030,900],[754,1311],[-305,1255]],.156875,192],
   [1,[[224,782],[511,583],[940,383],[1124,626],[872,785],[479,762]],.0534167,192]
 ]
 const group=[instances(scene,green,material,4,true),instances(scene,speedboat,material,4,true)]
 const tracks=instances(scene,new T.PlaneGeometry(50,86).rotateX(-Math.PI/2),wakeMaterial(time,noise),paths.length,true)
 const jobs=paths.map(([type,coords,offset,period],i)=>{
   const curve=new T.CatmullRomCurve3(coords.map(([x,z])=>new T.Vector3(x,0,z)),type===1)
   return {type,curve,offset,period,i,position:new T.Vector3(),tangent:new T.Vector3()}
 })
 function update(t){
   for(const {type,curve,offset,period,i,position,tangent} of jobs){
     const v=(offset+t/period)%1
     const u=type===1?v:(1-Math.cos(v*Math.PI))*.5
     const rev=type===0&&Math.floor(offset+t/period)%2===1
     curve.getPointAt(rev?1-u:u,position);curve.getTangentAt(rev?1-u:u,tangent)
     jobs[i].speed=curve.getLength()/period*(type===1?1:(rev?-1:1)*Math.sin(v*Math.PI)*Math.PI*.5)
     const a=Math.atan2(tangent.x,tangent.z)+(rev?Math.PI:0)
     const {x,z}=position
     pose(group[type],i%4,x,.109*Math.sin(t*1.8+i),z,a,1,1,1,.012*Math.sin(t+i),.025*Math.cos(t*1.3-i))
     const amp=type===1?.64:Math.min(1.1,Math.sin(v*Math.PI)*2.69+.12)
     const d=amp*43+(type?2:5)
     pose(tracks,i,x-d*Math.sin(a),.078,z-d*Math.cos(a),a,amp,1,amp)
   }
   tracks.instanceMatrix.needsUpdate=true
   for(const g of group)g.instanceMatrix.needsUpdate=true
 }
 update(0);return {update,jobs}
}
export function gulls(scene,time){
 const r=rng(843),positions=[],colors=[],normals=[]
 const vertex=(x,y,z,c=1)=>{positions.push(x,y,z);colors.push(.82*c,.86*c,.89*c,.46);normals.push(0,1,0)}
 for(const s of [-1,1]){
   const triangles=[
    [[0,0,.39],[0,.08,-.24],[s*.12,0,-.1]],
    [[0,.08,-.19],[s*.183,0,-.47],[0,.011,-.39]],
    [[0,.06,.12],[s*.42,.17,.061],[s*.356,.146,-.18]],
    [[0,.06,.12],[s*.356,.146,-.18],[0,.071,-.179]],
    [[s*.42,.17,.061],[s*.807,.02,-.233],[s*.356,.146,-.18]]
   ]
   for(const face of triangles)for(const p of face)vertex(...p,Math.abs(p[0])>.7?.17:1)
 }
 const g=geometry({position:[3,positions],normal:[3,normals],paint:[4,colors]})
 const mat=propMaterial(time,`
   float clock=time+float(gl_InstanceID)*.54;
   float flap=sin(clock*8.8)*smoothstep(-.2,.8,cos(clock*.98));
   p.y+=abs(p.x)*flap*.53;
   p.x*=1.-abs(flap)*.12;`)
 const seeds=[[-189,39,730],[-581,29,370],[223,93,509],[-153,84,-84],[48,181,133],[-328,315,240],[-18,251,423]]
 const birds=seeds.flatMap(o=>Array.from({length:14},()=>[...o,72+r()*55,r()*TAU,.078+r()*.035,r()*19]))
 const mesh=instances(scene,g,mat,birds.length,true)
 return t=>{
   for(const [i,[x,y,z,radius,shift,speed,alt]] of birds.entries()){
     const a=t*speed+shift
     pose(mesh,i,x+radius*Math.cos(a),y+alt+Math.sin(t*.5+shift)*3.5,z+radius*Math.sin(a),-a,1.04,1.04,1.04,.13*Math.cos(shift+t*.5),.2)
   }
   mesh.instanceMatrix.needsUpdate=true
 }
}
