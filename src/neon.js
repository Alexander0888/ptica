import * as T from 'three'
import {rng,canvas,texture,geometry,fogGLSL} from './lib.js'
import {contains} from './collision.js'
import {lights} from './ground.js'

const boards=[
 ['海港城','HARBOUR  CITY','#59e5fa'],['明月樓','MOONLIGHT   •   KITCHEN','#ff8f6b'],
 ['金龍珠寶','GOLDEN DRAGON','#ffd587'],['尖沙咀','TSIM SHA TSUI','#90daff'],
 ['星光影院','STAR CINEMA','#fc528d'],['維港酒店','VICTORIA HOTEL','#54d5c7'],
 ['深夜茶室','MIDNIGHT TEA','#ffa970'],['九龍冰室','KOWLOON CAFÉ','#91f3d9'],
 ['霓虹','N E O N','#ff3281'],['海洋','O C E A N','#1bdcee'],
 ['夜色','NIGHT • HONG KONG','#dc86ff'],['香港','H O N G   K O N G','#ff5f40'],
 ['彌敦道','NATHAN ROAD','#caa1ff'],['百貨公司','DEPARTMENT STORE','#fff0d2'],
 ['書店','BOOKS • ART','#84deff'],['香江','HONG KONG','#edc092']
]
function signAtlas(){
 const g=canvas(2048,1024)
 for(const [i,[zh,en,c]] of boards.entries()){
   g.save();g.translate(i%4*512,Math.floor(i/4)*256)
   g.fillStyle='#090e18';g.fillRect(0,0,512,256)
   const grad=g.createLinearGradient(0,0,455,220)
   grad.addColorStop(0,c+'54');grad.addColorStop(.6,'#16121c');grad.addColorStop(1,c+'25')
   g.fillStyle=grad;g.fillRect(2,2,508,252)
   g.strokeStyle=c;g.shadowColor=c;g.shadowBlur=9;g.lineWidth=3
   if(i>=8&&i<12){
     for(let j=0;j<17;j++){
       g.beginPath();g.ellipse(258+j*3,118+j*1.8,177-j*6,85-j*2,j*.2,0,Math.PI*2)
       g.globalAlpha=.34;g.stroke()
     }
     g.globalAlpha=1
   }else{
      g.strokeRect(8,9,496,238)
      g.strokeRect(15,16,482,224)
   }
   g.textAlign='center';g.textBaseline='middle';g.fillStyle=c
   g.font='700 '+(zh.length>3?96:116)+'px "PingFang HK","Arial Unicode MS",sans-serif'
   g.fillText(zh,256,105)
   g.shadowBlur=4
   g.font='600 28px sans-serif';g.fillStyle='#ffefd8'
   g.fillText(en,256,203)
   g.restore()
 }
 const tex=texture(g,8);tex.flipY=false;return tex
}
export function neon(scene,district,world,time,surveyed=[]) {
 const r=rng(172),pos=[],uv=[],mode=[],idx=[],points=[]
 function add(x,y,z,a,b,w,h,sign,animated){
   const n=pos.length/3,u=a*w/2,v=b*w/2
   pos.push(x-u,y+h/2,z-v,x+u,y+h/2,z+v,x+u,y-h/2,z+v,x-u,y-h/2,z-v)
   uv.push(0,0,1,0,1,1,0,1)
   const seed=r()*22
   for(let k=0;k<4;k++)mode.push(sign,animated?1:0,seed)
   idx.push(n,n+1,n+2,n,n+2,n+3)
 }
 for(const [paths,base,h,kind,name,,id] of district.buildings){
   if(base>13||h<9||/Cultural|Museum|Clock Tower|Star Ferry|Auditoria/.test(name))continue
   const p=paths[0]
   for(let i=0;i<p.length;i+=2){
     const ax=p[i],az=p[i+1],bx=p[(i+2)%p.length],bz=p[(i+3)%p.length]
     const len=Math.hypot(bx-ax,bz-az)
     if(len<6||r()<.25)continue
     const dx=(bx-ax)/len,dz=(bz-az)/len
     const x=(ax+bx)/2,z=(az+bz)/2
     const ground=world.level(x,z)-3.1
     const sign=contains(paths,x+dz*.15,z-dx*.15)?-1:1
     const nx=dz*sign,nz=-dx*sign
     function clear(dist,height){
       const u=x+nx*dist,v=z+nz*dist
       return !world.grid.lookup(u,v).some(o=>height>o.lo&&height<o.hi&&contains(o.paths,u,v))
     }
     if(!clear(2,8)||!clear(5,8))continue
     const animated=len>14&&h>21&&r()<.46
     const w=Math.min(len*.83,animated?27:10.3)
     const height=Math.min(h-6,w*(animated?.55:.35))
     const y=animated?Math.min(h-height*.52-.7,16+ground+6*r()):Math.max(7.14+ground,base+height*.5+.1)
     if(y+height/2>h+.1||!clear(.32,y))continue
     const ix=animated?8+~~(r()*4):[1,2,4,5,6,7,13,14,15][~~(r()*9)]
     add(x+nx*.22,y,z+nz*.22,-dx*sign,-dz*sign,w,height,ix,animated)
     const c=parseInt(boards[ix][2].slice(1),16)
     points.push([x+nx*.4,y,z+nz*.4,(c>>16)/700,(c>>8&255)/700,(c&255)/700,w*.65])
     if(r()<.28&&h>26){
       add(ax+dx*1.25+nx*1.95,15+ground,az+dz*1.25+nz*1.95,nx,nz,4.4,6.2,~~(r()*8),false)
     }
   }
 }
 for(const [x,y,z,nx,nz,w,h,id,animated] of surveyed){
    const hash=rng(id+Math.floor(z*127))
    const ix=animated?8+~~(hash()*4):[1,2,4,6,7,13,14,15][~~(hash()*8)]
    add(x,y,z,nz,-nx,w,h,ix,animated)
    const c=parseInt(boards[ix][2].slice(1),16)
    points.push([x+nx*.19,y,z+nz*.19,(c>>16)/790,(c>>8&255)/790,(c&255)/790,w*.61])
 }
 lights(scene,points)
 const mesh=new T.Mesh(geometry({position:[3,pos],uv:[2,uv],mode:[3,mode]},idx),new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{atlas:{value:signAtlas()},time},
   vertexShader:`
   varying vec2 vU; varying vec3 vW,vM; attribute vec3 mode;
   void main(){vU=uv;vW=position;vM=mode;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`
   varying vec2 vU;varying vec3 vW,vM;
   uniform float time;uniform sampler2D atlas;
   ${fogGLSL}
   void main(){
     vec2 u=vU;
     if(gl_FrontFacing)u.x=1.-u.x;
     float progress=time*.144+vM.z;
     float index=vM.x;
     float light=1.;
     if(vM.y>.5){
       index=8.+mod(index-8.+floor(progress),4.);
       light*=1.-.75*pow(abs(fract(progress)-.5)*2.,26.);
       light+=.46*exp(-pow(abs(fract(progress*2.)*1.6-.35-u.x-u.y*.12)*8.,2.));
     }
     vec2 st=(vec2(mod(index,4.),floor(index*.25))+u*.99+.005)*.25;
     vec3 sampleColor=texture2D(atlas,st).rgb;
     float lines=1.-.08*cos(u.y*440.)*(1.-smoothstep(18.,32.,distance(vW,cameraPosition)));
     gl_FragColor=vec4(haze(sampleColor*light*1.14*lines,vW),1.);
   }`
 }))
 scene.add(mesh)
 return points.length
}
