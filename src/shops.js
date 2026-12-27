import * as T from 'three'
import {rng,canvas,texture,geometry,fogGLSL} from './lib.js'
import {contains} from './collision.js'
import {model,batch,propMaterial} from './parts.js'
import {roadSpace} from './roadspace.js'

const shopNames=[
 ['龍記茶餐廳','LUNG KEE','#ff543b'],['星河眼鏡','S T A R   O P T I C A L','#90d1e4'],
 ['永安藥房','PHARMACY','#44d5ac'],['麵包工房','B A K E R Y','#ffad72'],
 ['廣東美食','CANTON KITCHEN','#ffc55c'],['瑞和珠寶','JEWELLERY','#f2d9a1'],
 ['盛記燒味','SIU MEI','#eb5570'],['深夜書店','NIGHT BOOKS','#dbbdaa'],
 ['旅行社','TRAVEL','#8ed8ff'],['時光鐘錶','W A T C H E S','#d2e3dc'],
 ['蘭香茶莊','TEA HOUSE','#bfbe84'],['便利店','EXPRESS','#ce5151'],
 ['蓮花百貨','LOTUS','#73a5e3'],['相機專門店','CAMERA CENTRE','#e9944e'],
 ['鮮果市場','FRUIT MARKET','#afd836'],['咖啡室','KOWLOON COFFEE','#ecd7c3']
]
function storeAtlas(){
 const g=canvas(2048,1024),r=rng(609)
 const fill=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 for(let i=0;i<16;i++){
   const [ch,en,accent]=shopNames[i]
   g.save();g.translate(i%4*512,Math.floor(i/4)*256)
   g.beginPath();g.rect(0,0,512,256);g.clip()
   fill('#10131c',0,0,512,256)
   const gradient=g.createLinearGradient(0,64,0,255)
   gradient.addColorStop(0,accent+'b8');gradient.addColorStop(.25,'#826955')
   gradient.addColorStop(.65,'#2b2427');gradient.addColorStop(.72,'#87796c');gradient.addColorStop(1,'#433d3d')
   fill(gradient,8,70,496,172)
   for(let row=0;row<4;row++){
     for(let x=16;x<485;x+=11+r()*9){
       const h=9+22*r()
       fill('hsl('+~~(r()*354)+',34%,'+(14+r()*41)+'%)',x,117+32*row-h,7+r()*9,h)
       fill('#ecd6bd82',x,108+32*row,5,3)
     }
     fill('#241d20',15,117+row*32,480,4)
     fill('#d3bfa5',15,121+row*32,480,1)
   }
   for(let x=17;x<458;x+=81){
     fill('#dfc49b',x,80,68,3);fill('#eee3c8',x+4,84,61,2)
     fill('#312a2f',x+57,108,7,97)
     fill('#d1bdaa',x+62,108,1,97)
   }
   fill('#312629',180,79,137,157)
   fill('#a5917f',195,91,109,98);fill('#59534e',201,122,109,84)
   for(let z=0;z<8;z++)fill('#2e272a',192,120+z*10,121,2)
   fill('#bb9278',201,197,114,6)
   for(let x=0;x<4;x++){
      fill('#14192478',x*121+18,85,119,152)
      fill('#1c1c24',x*121+15,74,5,170);fill('#d9c3a4',x*121+15,75,1,169)
      fill('#cbbcaa',x*121+9,160,3,22)
   }
   for(let x=58;x<502;x+=145){
      g.save();g.transform(1,0,-.38,1,0,0)
      fill('#89b7cf24',x+50,75,21,155);fill('#8dc1d625',x+78,75,6,155)
      g.restore()
   }
   fill('#111621',0,0,512,69)
   fill(accent+'27',6,5,500,54)
   fill(accent,8,59,496,3)
   fill('#cabbb2',7,69,498,1)
   g.fillStyle=accent;g.font='600 39px "PingFang HK",sans-serif'
   g.textBaseline='middle';g.shadowBlur=6;g.shadowColor=accent;g.fillText(ch,22,32)
   g.textAlign='right';g.font='600 21px system-ui';g.fillStyle='#eedac2';g.fillText(en,483,33)
   g.shadowBlur=0
   for(let k=0;k<6;k++)fill('#e4d4aa',k*83+31,65,18,2)
   fill('#6e6765',10,237,492,6);fill('#24252e',5,245,505,10)
   g.restore()
 }
 const t=texture(g,8)
 t.flipY=false
 return t
}
export function shops(scene,streets,rows,world,time,surveyed=[]){
 const p=[],idx=[],uv=[],intensity=[],awnings=[]
 const r=rng(735),clear=roadSpace(streets)
 const available=(x,z)=>!world.grid.lookup(x,z).some(o=>o.lo<7.4&&o.hi>4&&contains(o.paths,x,z))
 function add(cx,cz,floor,nx,nz,span){
   const a=nz*(span*.5-.11),o=-nx*(span*.5-.11)
   const first=p.length/3
   p.push(cx-a,floor+4.2,cz-o,cx+a,floor+4.2,cz+o,cx+a,floor-.22,cz+o,cx-a,floor-.22,cz-o)
   const q=~~(r()*16),s=(q%4)*.25,t=~~(q*.25)*.25
   uv.push(s+.002,t+.002,s+.248,t+.002,s+.248,t+.248,s+.002,t+.248)
   const light=.7+r()*.54
   for(let k=0;k<4;k++)intensity.push(light)
   idx.push(first,first+1,first+2,first,first+2,first+3)
   awnings.push([cx,floor+4.25,cz,Math.atan2(nx,nz),span-.04,1,1])
 }
 for(const [paths,b,h,k,name] of rows){
   if(b>8||h<9||/Museum|Hotel|Centre|Center|Terminal|Chapel|School|Pier|Church|Park|Library|Gallery|Auditoria|Tower/.test(name))continue
   const path=paths[0]
   for(let j=0;j<path.length;j+=2){
      const x=path[j],z=path[j+1],dx=path[(j+2)%path.length]-x,dz=path[(j+3)%path.length]-z
      const w=Math.hypot(dx,dz)
      if(w<5||r()<.13)continue
      const front=contains(paths,x+dx*.5+dz*.1/w,z+dz*.5-dx*.1/w)?-1:1
      const nx=dz*front/w,nz=-dx*front/w
      const n=Math.max(1,Math.round(w/9)),span=w/n
      for(let i=0;i<n;i++){
        const u=x+dx*(i+.5)/n,v=z+dz*(i+.5)/n
        const floor=world.level(u,v)
        if(h<floor+5||!available(u+nx,v+nz)||!available(u+nx*3.4,v+nz*3.4))continue
        if(clear(u+nx*5,v+nz*5)&&clear(u+nx*11,v+nz*11)&&clear(u+nx*17,v+nz*17))continue
        const cx=u+nx*.21,cz=v+nz*.21
        add(cx,cz,floor,nx,nz,span)
      }
   }
 }
 for(const [cx,floor,cz,nx,nz,width] of surveyed)add(cx,cz,floor,nx,nz,width+.22)
 const g=geometry({position:[3,p],uv:[2,uv],brightness:[1,intensity]},idx)
 scene.add(new T.Mesh(g,new T.ShaderMaterial({
   uniforms:{atlas:{value:storeAtlas()}},side:T.DoubleSide,
   vertexShader:`varying vec3 v;varying vec2 st;varying float power;
    attribute float brightness;
    void main(){v=position;st=uv;power=brightness;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 v;varying vec2 st;varying float power;uniform sampler2D atlas;
    ${fogGLSL}
    void main(){
      vec3 c=texture2D(atlas,st).rgb;
      c*=vec3(.79,.84,.95)*power;
      c+=vec3(.06,.08,.11)*(1.-smoothstep(5.,6.7,v.y));
      gl_FragColor=vec4(haze(c,v),1.);
    }`
 })))
 const awning=model()
 awning.box(0,0,.4,1,.2,1.19,0x383845)
 awning.box(0,-.108,.888,.968,.038,.061,0xffcb93,.95)
 batch(scene,awning.build(),propMaterial(time),awnings,520)
 return awnings.length
}
