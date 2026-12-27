import * as T from 'three'
import {rng,TAU,canvas,texture,fogGLSL,geometry} from './lib.js'
import {batch,model,propMaterial} from './parts.js'

// Native leaf silhouettes at the outer edge, with gaps between boughs.
function canopy(){
 const g=canvas(1024),r=rng(1798)
 for(let group=0;group<4;group++){
   g.save()
   g.translate(256+group%2*512,256+Math.floor(group/2)*512)
   const ellipse=(x,y,rx,ry,angle,c)=>{
     g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);g.fill()
   }
   const colour=t=>'rgb('+Math.floor(26+t*56)+','+Math.floor(49+t*77)+','+Math.floor(35+t*43)+')'
   for(let j=0;j<91;j++){
     const a=j*2.396,d=Math.sqrt(r())*(172+20*Math.cos(4.*a+group)+10*Math.sin(7.*a))
     const cx=Math.sin(a)*d,cy=Math.cos(a)*d*.87
     const rad=29+r()*26
     const f=r()*.56-.38*cy/220
     g.strokeStyle='#37332c';g.lineWidth=1.7
     g.beginPath();g.moveTo(cx*.42,cy*.42);g.lineTo(cx,cy);g.stroke()
     ellipse(cx,cy,rad*.61,rad*.43,a,colour(f-.22))
     for(let i=0;i<137;i++){
       const t=r()*TAU,dist=Math.sqrt(r())*rad,y=dist*Math.sin(t)
       const lum=f+r()*.55-y/rad*.36
       ellipse(cx+dist*Math.cos(t),cy+y*.84,2+r()*5,1.28+r()*1.7,t+r()*.87,colour(lum))
     }
   }
   g.restore()
 }
 return texture(g,4)
}

function trunks(scene,trees,time){
 const b=model()
 const taper=new T.CylinderGeometry(.39,.57,1,7,1,true)
 const fork=new T.CylinderGeometry(.22,.56,1,5,1,true)
 function limb(shape,a,p,d,col){
    const dx=p[0]-a[0],dy=p[1]-a[1],dz=p[2]-a[2]
    b.part(shape,a[0]+dx*.5,a[1]+dy*.5,a[2]+dz*.5,d,Math.hypot(dx,dy,dz)+.08,d,col,.04,
      Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy))
 }
 limb(taper,[0,-.32,0],[.095,.91,.083],.62,0x51463c)
 limb(taper,[.095,.86,.083],[-.095,2.53,.038],.43,0x554134)
 limb(taper,[-.095,2.46,.038],[.257,4.26,-.211],.35,0x524238)
 for(let i=0;i<6;i++){
    const a=2.399*i,u=Math.sin(a),v=Math.cos(a),h=i*.27+2.4
    limb(fork,[.027+i*.03,h,-.04],[2.06*u,5.18+i*.28,2.06*v],.24,0x4b3b32)
    if(i%2===0)limb(fork,[0,.59,0],[u*.79,-.017,v*.79],.31,0x51453c)
 }
 const bark=propMaterial(time,'',`
   float lamplight=max(0.,cos(origin.x*.19+origin.z*.07));
   vC*=.78+.24*sin(position.y*5.4+phase+position.x*29.);
   vC+=vec3(.087,.053,.026)*lamplight*(.6+.4*n.z);
 `,`
   vec2 p=vW.xz+vec2(.012*sin(vW.y*3.6+vW.x*4.),.018*sin(vW.y*2.+vW.z*5.));
   float v=sin(89.*p.x+73.*p.y+vW.y*1.67);
   float fissure=smoothstep(.5,.99,v)*smoothstep(-.73,.76,cos(p.x*33.-p.y*22.+vW.y*3.9));
   float mottled=sin(p.x*22.3+vW.y*6.)*cos(p.y*46.4+vW.y*14.);
   float relief=.148*mottled-.39*fissure+.065*sin(p.x*177.+p.y*119.);
   color*=vec3(.94,.98,1.06)*(1.+relief*(1.-smoothstep(14.,33.,distance(cameraPosition,vW))));
 `)
 batch(scene,b.build(),bark,trees,480)
 taper.dispose();fork.dispose()
}

export function foliage(scene,trees,time){
 trunks(scene,trees,time)
 const r=rng(50)
 const xyz=[],indices=[],uv=[],tint=[]
 const add=(x,y,z,a,tilt,sz,light)=>{
   const base=xyz.length/3,c=Math.cos(a),s=Math.sin(a)
   const t=~~(r()*4)
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1],[0,0]]){
     const arch=u===0?.36:0
     xyz.push(x+sz*(u*c+v*s*Math.sin(tilt)+arch*s),y+sz*(v*Math.cos(tilt)+arch*.45),z+sz*(-u*s+v*c*Math.sin(tilt)+arch*c))
     uv.push((t%2+.5+u*.499)*.5,(Math.floor(t/2)+.5+v*.499)*.5)
     tint.push(light+v*.136+arch*.38)
   }
   for(let i=0;i<4;i++)indices.push(base+i,base+(i+1)%4,base+4)
 }
 for(let i=0;i<3;i++)add(0,6.77,0,i*Math.PI*.33,(i===1?-.68:.41),3.95,.54+r()*.15)
 for(let i=0;i<15;i++){
   const a=i*2.399,d=i<10?2.01+r()*.54:.49+r()*.68
   const y=i<10?4.93+r()*2.15:7.83+r()*.89
   add(d*Math.sin(a),y,d*Math.cos(a),a+.48*r()-.24,-.21-.94*r(),2.18+r()*.61,.26+.087*y+r()*.13)
 }
 add(.16,8.66,.17,1.92,-1.31,2.77,1.12)
 const geo=geometry({position:[3,xyz],uv:[2,uv],power:[1,tint]},indices)
 const mat=new T.ShaderMaterial({
   uniforms:{time,leaves:{value:canopy()}},side:T.DoubleSide,alphaToCoverage:true,
   vertexShader:`
    uniform float time;
    attribute float power;
    varying vec2 vU;
    varying vec3 vW,tint;
    void main(){
      vec3 p=position;vec3 center=instanceMatrix[3].xyz;
      float phase=center.x*.65+center.z*.26;
      p.xz*=vec2(.93,.94)+.18*vec2(sin(phase*3.91),cos(phase*.65));
      p.y=(p.y-2.)*(.995+.067*cos(phase*8.16))+2.;
      p.y+=.16*sin(p.z*1.3+phase)+.12*p.x*sin(phase*1.35);
      float bend=sin(time*1.64+phase)+.52*cos(time*2.6+center.x+p.y*.52);
      p.x+=.0022*p.y*p.y*bend;
      p.z+=.017*p.y*sin(phase+time*.8);
      vW=(instanceMatrix*vec4(p,1.)).xyz;vU=uv;
      tint=(.65+.15*sin(phase))*vec3(.77,.89,1.08)*power;
      tint+=vec3(.55,.19,.04)*max(0.,cos(center.x*.19+center.z*.07))*max(0.,1.-p.y*.087);
      gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
    }`,
   fragmentShader:`uniform sampler2D leaves;
    varying vec2 vU;varying vec3 vW,tint;
    ${fogGLSL}
    void main(){
      vec4 texel=texture2D(leaves,vU);
      texel.a*=smoothstep(.25,.91,distance(vW,cameraPosition));
      if(texel.a<.37)discard;
      vec3 c=texel.rgb*tint+vec3(.005,.014,.030);
      gl_FragColor=vec4(haze(c,vW),smoothstep(.37,.66,texel.a));
    }`
 })
 batch(scene,geo,mat,trees,560)
}
