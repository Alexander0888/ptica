import {terminalEdge} from './terminal.js'
import {quayFittings} from './promenade.js'
import {renderSurface,elevation} from './surface.js'
import * as T from 'three'
import {canvas,texture,geometry,triangulate,rng,fogGLSL} from './lib.js'

function paving(s){
  // Keep a separate material index. A lit sidewalk remains pavement when
  // its colour changes, and bridge lanes don't get printed onto the park.
  const g=canvas(3072)
  g.scale(3072/2400,3072/2400);g.translate(1200,1200)
  g.fillStyle='#000';g.fillRect(-1200,-1200,2400,2400)
  const trace=p=>{
    g.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  }
  g.fillStyle='#0f0'
  for(const q of s.greens){
    g.beginPath()
    for(const p of q){trace(p);g.closePath()}
    g.fill('evenodd')
  }
  g.lineJoin='round';g.lineCap='round'
  for(const walk of [true,false])for(const [p,w,l,k] of s.roads){
    if(l>0||Math.abs(p[0])>1500||Math.abs(p[1])>1500)continue
    if(!walk&&(w<3.39||k==='pedestrian'))continue
    g.beginPath();trace(p)
    g.lineWidth=walk?w+(w>3.5?6:1.25):w
    g.strokeStyle=walk?'#00f':'#f00'
    g.stroke()
  }
  g.fillStyle='#000'
  for(const q of s.ponds){
    g.beginPath()
    for(const p of q){trace(p);g.closePath()}
    g.fill('evenodd')
  }
  for(const {paths} of s.surface?.pools||[]){
    g.beginPath();trace(paths[0]);g.closePath()
    g.fillStyle=g.strokeStyle='#00f';g.lineWidth=6;g.fill();g.stroke()
  }
  const tex=texture(g,2)
  tex.flipY=false
  return tex
}
function drawMap(s,rows,extent,res,pathways,trees) {
  const g=canvas(res),local=extent<2000
  g.scale(res/(2*extent),res/(2*extent));g.translate(extent,extent)
  g.fillStyle='#242432';g.fillRect(-extent,-extent,extent*2,extent*2)
  const relevant=p=>!local||Math.abs(p[0])<1600&&Math.abs(p[1])<1600
  const trace=p=>{
    g.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  }
  const fill=(paths,color)=>{
    if(!relevant(paths[0]))return
    g.beginPath()
    for(const p of paths){trace(p);g.closePath()}
    g.fillStyle=color;g.fill('evenodd')
  }
  for(const q of s.greens)fill(q,'#122321')
  for(const q of s.ponds)fill(q,'#0a1a28')
  g.lineCap='round';g.lineJoin='round'
  for(const widen of [3.5,0])for(const [p,w,layer] of s.roads){
    if(layer>0||!relevant(p))continue
    g.beginPath();trace(p)
    g.strokeStyle=widen?'#3d383b':w<3?'#494341':'#25252d'
    g.lineWidth=w+(w<3?widen*.45:widen)
    g.stroke()
  }
  for(const {paths} of s.surface?.pools||[]){
    fill([paths[0]],'#565863')
    g.lineWidth=6;g.strokeStyle='#4e5962';g.stroke()
    g.lineWidth=.35;g.strokeStyle='#a4aba8';g.stroke()
  }
  if(local){
    for(const [paths,b,h] of rows){
      g.save();g.translate(-Math.min(h*.13,12),Math.min(h*.09,9));fill(paths,'rgba(4,7,14,.50)');g.restore()
      g.beginPath();trace(paths[0]);g.closePath();g.lineWidth=5;g.strokeStyle='rgba(5,9,15,.27)';g.stroke()
    }
  }
  g.globalCompositeOperation='lighter';g.globalAlpha=.19
  const spot=canvas(64)
  const fade=spot.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0,'#ad8251');fade.addColorStop(.35,'#534136');fade.addColorStop(1,'rgba(0,0,0,0)')
  spot.fillStyle=fade;spot.fillRect(0,0,64,64)
  for(const [p,w] of s.roads){
    if(!relevant(p)||w<4)continue
    along(p,24,(x,z)=>g.drawImage(spot.canvas,x-23,z-23,46,46))
  }
  if(local)for(const x of [-218,-210,-203]){
     const z=94.7-(x+197.1)*.0607
     g.drawImage(spot.canvas,x-7,z-7,14,14)
  }
  g.globalAlpha=.49
  for(const [x,z] of pathways)g.drawImage(spot.canvas,x-9,z-9,18,18)
  if(local){
    const shadow=canvas(64)
    const soil=shadow.createRadialGradient(32,32,0,32,32,32)
    soil.addColorStop(0,'rgba(3,3,8,.94)')
    soil.addColorStop(.13,'rgba(2,3,8,.68)')
    soil.addColorStop(.48,'rgba(4,5,14,.33)')
    soil.addColorStop(1,'rgba(3,4,11,0)')
    shadow.fillStyle=soil;shadow.fillRect(0,0,64,64)
    g.globalCompositeOperation='source-over';g.globalAlpha=1
    for(const [x,,z,,k] of trees){
      const w=4.82*k
      g.drawImage(shadow.canvas,x-w,z-w,w*2,w*2)
    }
  }
  const tex=texture(g,4)
  tex.flipY=false
  return tex
}
export function along(p,spacing,cb,offset=spacing*.35){
  let t=offset
  for(let i=2;i<p.length;i+=2){
    const a=p[i-2],b=p[i-1],dx=p[i]-a,dz=p[i+1]-b,d=Math.hypot(dx,dz)
    while(t<d){
      cb(a+dx*t/d,b+dz*t/d,dx/d,dz/d)
      t+=spacing
    }
    t-=d
  }
}
export function lights(scene,pts){
  const xyz=[],rgb=[]
  for(const [x,y,z,r,g,b,w] of pts){xyz.push(x,y,z);rgb.push(r,g,b,w)}
  const m=new T.Points(geometry({position:[3,xyz],tint:[4,rgb]}),new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec4 tint;varying vec3 color;
      void main(){
        vec4 v=viewMatrix*vec4(position,1.);
        float d=length(v.xyz);
        color=tint.rgb*exp(-d*.000405)*(1.+smoothstep(450.,1900.,d)*.48);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(4.5+2900.*tint.a/max(1.,-v.z),2.,94.);
      }`,
    fragmentShader:`varying vec3 color;
    void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(color*(exp(-d*9.)*.56+exp(-d*d*620.)*2.),1.);
    }`
  }))
  scene.add(m)
  return m
}
export function ground(s,rows,scene,noise,pathways=[],trees=[]) {
  const pos=[],idx=[],points=[],r=rng(260)
  const posts=[],railings=[]
  renderSurface(s,pos,idx)
  for(const paths of [...s.land,...s.piers]){
    let start=pos.length/3
    for(const p of paths)for(let i=0;i<p.length;i+=2)pos.push(p[i],3.1,p[i+1])
    for(const t of triangulate(paths))idx.push(...t.map(j=>start+j))
    for(const p of paths){
      const side=Math.sign(p.reduce((v,x,i)=>i%2?v:v+x*p[(i+3)%p.length]-p[i+1]*p[(i+2)%p.length],0))
      for(let i=0;i<p.length;i+=2){
        const x=p[i],z=p[i+1],u=p[(i+2)%p.length],v=p[(i+3)%p.length]
        let a=pos.length/3
        pos.push(x,-1,z,u,-1,v,u,3.1,v,x,3.1,z)
        idx.push(a,a+1,a+2,a,a+2,a+3)
        const len=Math.hypot(u-x,v-z)
        if(x>-248&&u<335&&z>558&&v>558&&len>4.1){
          const n=Math.ceil(len/2.75),dx=(u-x)/len,dz=(v-z)/len
          for(let j=0;j<n;j++){
             const t=(j+.5)/n
             railings.push([x+(u-x)*t-dz*side*.18,3.1,z+(v-z)*t+dx*side*.18,Math.atan2(-dz,dx),len/n+.01,1,1])
          }
        }
      }
      along([...p,...p.slice(0,2)],18,(x,z,dx,dz)=>{
        if(terminalEdge(x,z))return
        if(Math.abs(x)<1050&&Math.abs(z)<1050){
          x-=dz*side*.42;z+=dx*side*.42
          posts.push([x,3.1,z,0])
        }
        points.push([x,6.5,z,.98,.72,.42,.62])
      })
    }
  }
  for(const [p,w,layer] of s.roads){
    if(w<3.6||(Math.abs(p[0])<=920&&Math.abs(p[1])<=980&&!layer))continue
    along(p,w>=7?23:33,(x,z,dx,dz)=>{
      const f=w*.45*(r()<.5?-1:1),white=r()<.29
      points.push([x+f*dz,elevation(s,x,z)+5.9+layer*6,z-f*dx,white?.64:1,white?.79:.55,white?.88:.23,.89])
    })
  }
  quayFittings(scene,posts,railings)
  lights(scene,points)
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{noise:{value:noise},pave:{value:paving(s)},detail:{value:drawMap(s,rows,1200,4096,pathways,trees)},city:{value:drawMap(s,rows,5500,2048,pathways,trees)}},
    vertexShader:`varying vec3 vW;
      void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 vW;
      uniform sampler2D detail,city,noise,pave;
      ${fogGLSL}
      void main(){
        vec3 farTex=texture2D(city,vW.xz/11000.+.5).rgb;
        vec3 localTex=texture2D(detail,vW.xz/2400.+.5).rgb;
        vec3 c=mix(localTex,farTex,smoothstep(1090.,1199.,max(abs(vW.x),abs(vW.z))));
        float rough=texture2D(noise,vW.xz*.13).r;
        float cracks=texture2D(noise,vW.xz*.0021).g;
        float longwave=texture2D(noise,vW.xz*.00026).g;
        vec3 d=normalize(cameraPosition-vW);
        vec3 cover=texture2D(pave,vW.xz/2400.+.5).rgb;
        cover*=1.-smoothstep(1090.,1199.,max(abs(vW.x),abs(vW.z)));
        float slope=1.-abs(normalize(cross(dFdx(vW),dFdy(vW))).y);
        float close=1.-smoothstep(25.,88.,distance(vW,cameraPosition));
        vec2 blocks=vW.xz/vec2(.65,.336);
        vec2 aa=clamp(fwidth(blocks),vec2(.002),vec2(.65));
        blocks.x+=mod(floor(blocks.y),2.)*.5;
        vec2 edge=abs(fract(blocks)-.5);
        vec2 grout=smoothstep(vec2(.485)-aa,vec2(.485)+aa,edge);
        float gaps=max(grout.x,grout.y);
        float shale=texture2D(noise,(floor(blocks)+.5)/256.).r;
        float sidewalk=cover.b*close;
        c*=1.+sidewalk*(.16*(shale-.5)-.38*gaps*(1.-smoothstep(.085,.34,max(aa.x,aa.y))));
        c+=vec3(.025,.024,.021)*cover.b*(1.-cover.r);
        c*=1.-.25*cover.r;
        c*=1.-.41*smoothstep(.12,.66,slope);
        float grass=cover.g*(.68+rough*.32);
        c=mix(c,c*vec3(.61,.83,.66)+vec3(.003,.023,.013),grass);
        c*=.80+.34*rough+.18*(cracks-.5);
        c+=vec3(.038,.055,.093)*pow(1.-abs(d.y),4.)*(.05+longwave+rough*.65)*(1.-.67*grass);
        c+=max(c-.115,0.)*pow(1.-abs(d.y),5.)*.51*cracks;
        c-=max(c-.42,0.)*.58;
        gl_FragColor=vec4(haze(c*(.78+.09*min(3.1,vW.y)),vW),1.);
      }`
  })
  const land=new T.Mesh(geometry({position:[3,pos]},idx),material)
  scene.add(land)
}
