import * as T from 'three'
import {model,instances} from './parts.js'
import {canvas,texture,geometry,fogGLSL} from './lib.js'

export function doubleDecker(col){
 const b=model(),dark=0x101925,glass=0x142435,silver=0x8c8e93
 const end=5.675
 b.box(0,.004,0,2.62,.008,11.42,0x161720)
 b.box(0,.24,0,2.16,.33,10.78,0x1b2023)
 b.box(0,2.24,0,2.4,3.91,11.28,col,.26)
 b.box(0,.58,0,2.463,.65,11.36,col,.24)
 b.box(0,4.22,0,2.33,.16,11.19,col,.28)
 b.box(0,4.36,-1.44,1.76,.18,4.9,silver)
 for(let i=0;i<3;i++)b.pole(0,4.473,-.4-i*1.37,1.03,.05,1.03,0x282c37)
 for(const side of [-1,1]){
   const fx=side*1.217
   b.box(fx,.33,0,.05,.097,11.22,dark)
   b.box(fx,2.38,0,.028,.65,11.24,col,.31)
   b.box(fx,2.103,0,.032,.079,11.25,0xe5d5a8,.38)
   b.box(fx,2.64,0,.032,.032,11.22,0xc3a978,.52)
   b.box(fx,4.118,0,.025,.034,11.22,0xe7c28b,.26)
   for(let j=0;j<2;j++){
     const y=1.53+j*1.856
     b.box(fx,y,0,.011,1.18,11.23,dark)
     for(let i=-4;i<=4;i++){
       const z=i*1.228
       if(!j&&side<0&&(i===4||i===0)){
         b.box(side*1.245,1.163,z,.069,1.95,1.148,dark)
         for(const dx of [-.285,.285]){
            b.box(side*1.286,1.196,z+dx,.023,1.682,.477,0x314655,.24)
            b.box(side*1.302,.845,z+dx,.012,.049,.464,0xdeb563,.72)
         }
         continue
       }
       b.box(side*1.234,y,z,.022,.966,1.133,(i+j)%4===0?0x71808a:0x465863,.28)
       b.box(side*1.246,y+.402,z,.018,.069,1.118,0xffe3b0,1.08)
       b.box(side*1.258,y+.096,z+.251,.016,.584,.029,0xc8c3ad,.46)
       b.box(side*1.258,y-.311,z-.22,.018,.328,.35,0x151d29)
       if((i*3+j)%4){
         b.part('leaf',side*1.268,y-.06,z-.11,.056,.27,.252,0x151924)
         b.box(side*1.269,y-.267,z-.11,.035,.25,.351,0x272634)
       }
       b.box(side*1.281,y+.246,z,.012,.025,1.041,0x252b32)
     }
   }
   b.box(side*1.341,2.4,end+.18,.48,.043,.073,0x17191d)
   b.box(side*1.522,2.147,end+.199,.16,.494,.22,0x272d38)
   b.box(side*1.526,2.154,end+.08,.124,.424,.024,0xa4bdbd,.32)
   for(const z of [-4.18,-2.88,3.26]){
     b.pole(side*1.175,.482,z,.96,.24,.96,0x0d1219,0,0,0,Math.PI*.5)
     b.pole(side*1.289,.482,z,.594,.076,.594,silver,.15,0,0,Math.PI*.5)
     b.pole(side*1.327,.482,z,.391,.039,.391,0x282d33,.14,0,0,Math.PI*.5)
     b.pole(side*1.353,.482,z,.204,.028,.204,0xa19d9b,.24,0,0,Math.PI*.5)
   }
   for(let i=-5;i<6;i+=2)b.box(1.258*side,.41,i,.028,.047,.127,0xff9319,1.33)
   for(const s of [-1,1]){
      b.box(.95*side,4.113,s*(end-.012),.143,.067,.04,s>0?0xffe1b5:0xff2622,1.58)
   }
   b.box(side*1.078,1.064,-end-.02,.163,1.53,.067,dark)
   for(let k=0;k<4;k++)b.box(side*1.078,.561+k*.238,-end-.064,.128,.139,.035,k===2?0xff9618:0xff1913,1.54)
 }
 b.box(0,1.56,end-.01,2.252,1.38,.08,glass,.24)
 b.box(0,3.378,end-.02,2.289,1.365,.081,glass,.28)
 b.box(0,3.86,end+.039,2.026,.087,.03,0xffe6c7,1.06)
 b.box(0,2.453,end+.018,2.324,.453,.078,0x110e16)
 b.box(0,.973,end+.096,2.26,.053,.078,0x111820)
 for(const side of [-1,1]){
   b.box(side*.793,1.625,end+.054,.018,.94,.028,0x303139)
   b.box(side*.758,1.157,end+.13,.797,.026,.04,0x101318,0,0,0,side*.174)
   b.box(side*.871,.648,end+.01,.436,.22,.108,dark)
   b.box(side*.857,.68,end+.074,.325,.091,.032,0xffffdc,1.55)
   b.box(side*1.032,.624,end+.078,.084,.113,.035,0xffc247,1.46)
 }
 b.box(0,.493,end+.048,.578,.183,.034,0xdedecf,.55)
 b.box(0,3.365,-end+.012,2.28,1.22,.058,dark)
 b.box(0,2.414,-end-.024,2.32,.693,.081,0x111520)
 b.box(0,1.44,-end-.014,1.84,.798,.041,0x22242b)
 for(let k=0;k<8;k++)b.box(0,1.091+k*.098,-end-.04,1.83,.036,.037,0x434341)
 b.box(0,.613,-end-.024,.493,.159,.058,0xffb943,.66)
 return b.build()
}

export function destinations(scene,batch,id){
 if(typeof document==='undefined')return null
 const g=canvas(512,768)
 g.fillStyle='#0e0d13';g.fillRect(0,0,512,96)
 g.fillStyle='#ffae44';g.textAlign='center';g.textBaseline='middle'
 g.font='700 78px system-ui';g.fillText(id?'6':'1A',76,46)
 g.font='600 46px "PingFang HK",sans-serif'
 g.fillText(id?'九龍公園':'尖沙咀碼頭',331,31)
 g.font='600 25px system-ui'
 g.fillText(id?'KOWLOON PARK':'STAR FERRY',330,72)
 // Two lit decks behind the windshield, with the driver on the right.
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
 const oval=(x,y,rx,ry,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}
 for(let j=0;j<2;j++){
    g.save();g.translate(0,128+j*320)
    const glass=g.createLinearGradient(0,0,14,312)
    glass.addColorStop(0,'#141b28')
    glass.addColorStop(.27,j?'#716f63':'#374557')
    glass.addColorStop(.74,'#203043');glass.addColorStop(1,'#121927')
    box(0,0,512,310,glass)
    for(let i=0;i<4;i++){
      box(42+i*133,26,3,231,'#9c865a')
      box(279+i*52,160-27*i,30,7,'#889087')
    }
    for(let i=0;i<2;i++){
      box(7,53+i*91,497,4,'#8c8277')
      box(26+272*i,22,188,7,'#dbcda2')
      box(40+272*i,30,158,22,'#d9c5893e')
    }
    const person=(x,y,col)=>{
      oval(x,y+81,44,57,col)
      oval(x,y-4,24,29,'#212329')
      oval(x,y+7,21,25,'#8e6d58')
      oval(x,y-12,24,12,'#272531')
    }
    if(!j){
       person(107,122,'#696968')
       box(10,207,486,76,'#121923')
       box(215,40,3,185,'#363645')
       oval(100,207,41,19,'#050a15')
       oval(100,207,32,13,'#282733')
       box(277,175,143,37,'#555860')
       box(282,176,135,29,'#e3d8b1')
       box(324,184,71,14,'#373131')
    }else{
       for(let k=0;k<5;k++)box(22+k*100,142,62,86,'#353946')
       person(149,138,'#513c33');person(354,131,'#293344')
       box(4,196,504,68,'#1d2535')
       box(21,183,477,6,'#baa472')
    }
    for(let i=0;i<8;i++)box(399+i*13,62,6,94,'#bbccde14')
    box(0,0,512,310,'#10203865')
    g.transform(1,0,-.32,1,0,0)
    box(153,1,61,301,'#729bbe27');box(226,1,17,300,'#729bbe1e')
    box(397,1,37,303,'#93b4df14')
    g.restore()
 }
 const a=texture(g,4);a.flipY=false
 const p=[],uv=[],idx=[]
 for(const [sign,y,z,w,h,u,v] of [[1,2.454,5.749,1.12,.207,0,96],[-1,2.416,-5.749,1.12,.207,0,96],
       [1,1.56,5.792,1.12,.665,128,438],[1,3.378,5.729,1.123,.637,448,758],[-1,3.365,-5.713,1.117,.586,448,758]]){
    const k=p.length/3
    for(const [dx,dy] of [[-1,1],[1,1],[1,-1],[-1,-1]]){
       p.push(dx*sign*w,y+dy*h,z)
       uv.push(.5+.498*dx,(dy===1?u+2:v-2)/768)
    }
    idx.push(k,k+2,k+1,k,k+3,k+2)
 }
 const geo=geometry({position:[3,p],uv:[2,uv]},idx)
 const text=new T.ShaderMaterial({
    uniforms:{dest:{value:a}},side:T.DoubleSide,
    vertexShader:`varying vec2 tc;varying vec3 vW;void main(){tc=uv;vW=(instanceMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader:`varying vec2 tc;varying vec3 vW;uniform sampler2D dest;
    ${fogGLSL}
    void main(){vec3 c=texture2D(dest,tc).rgb;gl_FragColor=vec4(haze(c*1.19,vW),1.);}`
 })
 const m=instances(scene,geo,text,batch.count,true);m.instanceMatrix=batch.instanceMatrix
 return m
}
