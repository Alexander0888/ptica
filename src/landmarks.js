// Local reconstruction for newer buildings whose tower meshes are absent
// from the survey. Use the actual wall polygons for rendering and contact.
import * as T from 'three'
import {geometry,triangulate,fogGLSL,canvas,texture} from './lib.js'
import {model,propMaterial,batch} from './parts.js'
import {lights} from './ground.js'
const hotel=287713,club=287650,commercial=300274,benito=286215,benitoLobby=286216
export const terracePool=[203.75,337.23,231.8,337.23,233.5,338.6,233.5,343.92,203.75,343.92]
const pavilion=[214.94,300.02,224.56,300.12,224.56,303.69,227.55,303.69,
 227.55,312.1,230.03,312.1,230.03,322.45,229.5,325.23,227.42,327.41,
 224.81,328.27,215.57,328.27,214.25,326.75,214.25,312.45,214.94,311.62]
const plant=[216,301.13,223,301.13,223,304.94,226.21,304.94,226.21,319.74,216,319.74]
export function landmarkPlan(district,models){
 const done=new Set(models.flatMap(q=>q.replace)),ids=new Set(),solids=[]
 for(const [,b,h,k,n,l,id] of district.buildings){
   if(!done.has(id)&&[hotel,club,commercial,benito,benitoLobby].includes(id))ids.add(id)
 }
 if(ids.has(hotel)){
    solids.push([[pavilion],183.5,188.3,'wall'],[[plant],188.3,190.7,'wall'])
    // Canopy over the drop-off. Keep the passage below the slab accessible.
    if(ids.has(club))solids.push([[[207.6,348.22,225.21,348.22,225.21,353.08,207.6,353.08]],10.09,10.44,'wall'])
 }
 return {ids,solids,rows:district.buildings.filter(q=>ids.has(q[6]))}
}
function architectureMaterial(){
 return new T.ShaderMaterial({
   side:T.DoubleSide,vertexShader:`
    attribute vec4 strip;
    varying vec3 w;
    varying vec2 uvw;
    varying vec4 info;
    void main(){
      w=position;uvw=uv;info=strip;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec3 w;varying vec2 uvw;varying vec4 info;
    ${fogGLSL}
    float hash(vec2 st){vec3 p=fract(st.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    void main(){
       vec3 eye=normalize(cameraPosition-w),col;
       float style=info.y;
       vec3 n=normalize(cross(dFdx(w),dFdy(w)));
       float fall=distance(cameraPosition,w);
       float grazing=pow(1.-abs(dot(eye,n)),3.);
       vec2 tile=vec2(w.x,w.z)*vec2(1.53,2.86);
       vec2 grid=abs(fract(tile)-.5);
       float joint=smoothstep(.472,.499,max(grid.x,grid.y))*(1.-smoothstep(6.,45.,fall));
       float styleId=abs(style);
       if(style<0.){
         float stone=hash(floor(tile));
         col=mix(vec3(.19,.17,.152),vec3(.37,.341,.32),stone*.36+.29);
         col*=1.-joint*.58;
         if(styleId<1.5){
            col+=vec3(.028,.144,.215)*exp(-.19*abs(w.z-339.6));
            col+=vec3(.38,.218,.078)*exp(-.32*abs(w.z-328.4));
            vec2 q=vec2(mod(w.x-211.23+1.355,2.71)-1.355,w.z-334.23);
            float seat=length(max(vec2(abs(abs(q.x)-.51),abs(q.y))-vec2(.326,.846),vec2(0.)));
            if(w.x>209.8&&w.x<234.47)col*=1.-.81*exp(-seat*4.4);
            if(w.z<329.)col*=1.-.44*exp(-abs(w.z-328.28)*1.24);
         }
         col+=vec3(.14,.179,.26)*grazing;
       }else{
         vec2 id=floor(uvw)+vec2(info.x*3.1,style*7.);
         vec2 pane=fract(uvw);
         float mode=hash(id),tone=hash(id+89.);
         float commercial=step(3.5,style);
         float club=1.-step(.3,abs(style-2.));
         float lounge=1.-step(.3,abs(style-3.));
         vec3 sky=reflect(-eye,n);
         float glow=exp(-abs(sky.y+.035)*5.);
         vec2 lines=vec2(atan(sky.x,sky.z)*68.,sky.y*58.);
         float height=.18*hash(vec2(floor(lines.x*.16),6.13))-.072;
         float city=(1.-smoothstep(height-.015,height+.013,sky.y))*smoothstep(-.48,.035,sky.y);
         float neon=step(.77,hash(floor(lines)))*.3;
         vec3 ambient=vec3(.018,.097,.149)+vec3(.066,.154,.209)*glow;
         ambient+=vec3(.223,.196,.21)*(city*neon+.095*grazing);
         ambient+=vec3(.083,.12,.195)*max(0.,sky.y);
         vec2 aa=clamp(fwidth(uvw),vec2(.0005),vec2(.3));
         float shade=.7+.28*n.x+.17*n.z;
         vec2 view=vec2(dot(eye.xz,info.zw),eye.y)/max(.38,dot(n,eye));
         vec2 room=clamp(pane-view*.198,-.4,1.4);
         float curtains=smoothstep(.14,.17,room.x)*smoothstep(.05,.09,1.-room.x);
         float edge=.33+.67*curtains;
         float blind=(1.-smoothstep(.01,.042,room.y-(.55+.48*tone)));
         float lamps=exp(-length((room-vec2(.27+mode*.33,.48))*vec2(6.,8.)));
         float wall=.69+.31*(1.-abs(room.x-.5))+.073*cos(room.x*51.)*(1.-curtains);
         float light=smoothstep(.46,.58,mode)*(.37+.39*hash(id+11.32));
         if(lounge>.5)light=.54+.145*mode;
         if(club>.5)light=.28+.27*mode;
         vec3 interior=mix(vec3(.99,.684,.376),vec3(.988,.846,.662),tone);
         if(commercial>.5)interior=mix(vec3(.88,.726,.51),vec3(.552,.764,.935),tone);
         float lintel=1.-smoothstep(.78,.812,pane.y);
         vec3 roomLight=light*interior*(edge*wall*(.42+.42*blind)+lamps*.68)*lintel;
         float bar=1.-smoothstep(.01-aa.x*.55,.017+aa.x*.55,abs(pane.x-.5));
         float rail=1.-smoothstep(.006-aa.y*.55,.009+aa.y*.55,abs(pane.y-.265));
         vec2 fillet=abs(pane-.5);
         vec2 glass=1.-smoothstep(vec2(.48,.422)-aa*.57,vec2(.496,.434)+aa*.57,fillet);
         float border=glass.x*glass.y*(1.-.77*bar)*(1.-.62*rail);
         vec3 mullion=mix(vec3(.153,.22,.285),vec3(.10,.129,.157),commercial)*shade;
         col=mix(mullion,ambient*(.62+grazing)+roomLight*(.72-.48*grazing),border);
         col+=vec3(.051,.084,.099)*smoothstep(.84,.887,pane.y);
         col+=vec3(.166,.193,.205)*exp(-abs(uvw.y-.035)*6.);
         if(club>.5){
            // Bonded red masonry framing the lobby windows.
            vec2 b=vec2(uvw.x*12.,w.y*9.8);
            b.x+=.5*mod(floor(b.y),2.);
            float face=smoothstep(.009,.061,fract(b.x))*smoothstep(.03,.095,fract(b.y));
            float wash=.26+.73*pow(.5+.5*cos(uvw.x*6.283),2.);
            vec3 stone=vec3(.304,.152,.11)*(.74+hash(floor(b))*.44)*(.68+.32*face);
            stone+=vec3(.205,.111,.056)*wash*exp(-abs(w.y-9.)*.26);
            float reveal=smoothstep(.08,.11,pane.x)*(1.-smoothstep(.888,.922,pane.x));
            reveal*=smoothstep(.09,.13,pane.y)*(1.-smoothstep(.76,.79,pane.y));
            col=mix(stone,col,reveal);
         }
         if(commercial>.5)col+=vec3(.164,.112,.069)*exp(-abs(pane.y-.863)*25.);
         if(style>4.5){
           float panel=smoothstep(.32,.35,abs(pane.y-.54));
           col=mix(col,shade*vec3(.38,.341,.302),panel*.8);
           col*=vec3(1.,.89,.84);
         }
         col-=max(col-.49,vec3(0.))*.52;
       }
       gl_FragColor=vec4(haze(col,w),1.);
    }`
 })
}

function hotelSign(scene){
 const g=canvas(1024,152)
 g.fillStyle='#302423';g.fillRect(0,0,1024,152)
 g.font='400 90px Georgia,serif';g.textAlign='center';g.textBaseline='middle'
 g.fillStyle='#ffdd9e';g.shadowColor='#ffbb73';g.shadowBlur=12
 g.fillText('K I M P T O N',512,83)
 const map=texture(g,8)
 const sign=new T.Mesh(new T.PlaneGeometry(7.2,1.069),new T.ShaderMaterial({
    uniforms:{map:{value:map}},
    vertexShader:`varying vec2 st;varying vec3 w;
      void main(){st=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying vec2 st;uniform sampler2D map;varying vec3 w;
      ${fogGLSL}
      void main(){gl_FragColor=vec4(haze(texture2D(map,st).rgb*1.15,w),1.);}`
 }))
 sign.position.set(216.37,11.08,349.59)
 scene.add(sign)
}

export function landmarks(scene,plan,time){
 const pos=[],uv=[],strip=[],idx=[]
 const frame=model(),glass=model(),dots=[]
 let bandId=0
 function shell(paths,base,h,style,floors){
    const large=style===1,office=style===4
    for(const p of paths)for(let j=0;j<p.length;j+=2){
       const x=p[j],z=p[j+1],u=p[(j+2)%p.length],v=p[(j+3)%p.length]
       const dx=u-x,dz=v-z,w=Math.hypot(dx,dz)
       if(w<.02)continue
       const angle=Math.atan2(-dz,dx),n=pos.length/3,a=(x+u)*.5,b=(z+v)*.5
       const panels=Math.max(1,Math.round(w/(office?2.62:3.03)))
       pos.push(x,base,z,u,base,v,u,h,v,x,h,z)
       uv.push(0,0,panels,0,panels,floors,0,floors)
       for(let k=0;k<4;k++)strip.push(bandId,style,dx/w,dz/w)
       idx.push(n,n+1,n+2,n,n+2,n+3);bandId++
       const divider=office?0x48525b:large?0xc8d8e3:style===2?0x835043:0xd2c5a3
       const thick=office?.17:large?.225:.15
       for(let i=0;i<panels;i++){
          const t=i/panels
          frame.box(x+dx*t,(base+h)*.5,z+dz*t,thick,h-base,.307,divider,large?.08:.05,angle)
       }
       const led=style===2?0xffb478:office?0xe2c796:0xc8e5f4
       frame.box(a,h-.388,b,w+.156,.76,.38,divider,.046,angle)
       frame.box(a,h-.716,b,w+.173,.069,.409,led,.89,angle)
       for(let k=1;k<floors;k++){
          const y=base+(h-base)*k/floors
          const recess=large&&(k===8||k===31||k===40)
          frame.box(a,y,b,w+.09,recess?.47:office?.15:.097,recess?.56:.195,recess?0x98a9b5:0x596371,.06,angle)
          if(recess)frame.box(a,y-.183,b,w+.16,.054,.596,0xffd199,.84,angle)
       }
       if(large){
          glass.box(a,h+.681,b,w,1.36,.027,0x79b7d8,.36,angle)
          frame.box(a,h+1.36,b,w+.048,.052,.065,0xb9d4e2,.36,angle)
          if(w>1.2)for(let k=0;k<Math.ceil(w/1.49);k++){
             const t=k/Math.ceil(w/1.49)
             frame.box(x+dx*t,h+.655,z+dz*t,.035,1.31,.049,0x93a4b2,.21,angle)
          }
       }
    }
    const start=pos.length/3
    for(const p of paths)for(let j=0;j<p.length;j+=2){
       pos.push(p[j],h,p[j+1]);uv.push(0,0);strip.push(0,-style,0,0)
    }
    for(const f of triangulate(paths))idx.push(...f.map(i=>start+i))
 }
 for(const [paths,b,h,,name,floors,id] of plan.rows){
    if(id===hotel)shell(paths,1,h,1,floors||44)
    else if(id===club)shell(paths,1,h,2,4)
    else if(id===commercial)shell(paths,1,h,4,18)
    else if(id===benito)shell(paths,b-.15,h,5,19)
    else if(id===benitoLobby)shell(paths,1,h,5,3)
 }
 if(plan.ids.has(hotel)){
   shell([pavilion],183.5,188.3,3,1)
   shell([plant],188.3,190.7,4,1)
   for(let j=0;j<9;j++)frame.box(221.1,188.36+.251*j,319.81,10.3,.112,.144,0x807f7a,.056)
   for(let j=0;j<2;j++){
      frame.box(219.3+j*4.76,191.13,311.34,3.742,.83,8.19,0x314051,.08)
      for(let i=0;i<2;i++)frame.pole(219.3+j*4.76,191.69,309.37+3.92*i,3.22,.58,3.22,0x232a35)
   }
   for(let side of [-1,1]){
      const x=220.6+side*3.31
      frame.pole(x,191.46,302.39,.073,1.74,.073,0x71777d)
      dots.push([x,192.38,302.39,1.92,.091,.043,.72])
   }
   for(let j=0;j<terracePool.length;j+=2){
      const x=terracePool[j],z=terracePool[j+1]
      const u=terracePool[(j+2)%terracePool.length]-x,v=terracePool[(j+3)%terracePool.length]-z
      const a=Math.atan2(-v,u),w=Math.hypot(u,v)
      frame.box(x+.5*u,183.555,z+.5*v,w+.093,.099,.24,0xc1c3b5,.4,a)
      frame.box(x+.5*u,183.611,z+.5*v,w,.023,.052,0x91e5f8,.77,a)
   }
   for(let j=0;j<9;j++){
     const x=211.23+j*2.71
     for(const d of [-1,1]){
       const u=x+.51*d
       frame.box(u,183.68,334.23,.874,.25,2.117,0x724823)
       frame.box(u,183.823,334.4,.846,.174,1.63,0xd5c5ad,.14)
       frame.box(u,184.085,333.4,.846,.173,.79,0xe4cc9e,.2,0,.65)
       for(let i=-2;i<=2;i++)frame.box(u+.164*i,183.914,334.411,.068,.012,1.547,0xb15d3b,.06)
     }
     frame.pole(x,183.771,335.784,.418,.521,.418,0x5d392c)
     frame.pole(x,184.094,335.784,.144,.151,.144,0xffbf7a,1.046)
     if(j%2===0){
       frame.pole(x,184.749,332.53,.062,2.52,.062,0xe3d4be)
       const cone=new T.ConeGeometry(.5,1,12,1,true)
       frame.part(cone,x,186.04,332.53,3.355,.52,3.355,0xe5ccac,.24)
       cone.dispose()
     }
   }
   for(let j=0;j<7;j++){
     frame.pole(215.67+1.927*j,184.29,328.674,.085,1.58,.085,0x8a6039)
     frame.pole(215.67+1.927*j,185.18,328.674,.27,.41,.27,0xffbe74,1.12)
   }
   for(let j=0;j<4;j++)dots.push([216.64+j*3.76,185.2,328.91,1.07,.59,.16,.33])
   if(plan.ids.has(club)){
      frame.box(216.415,10.268,350.65,17.61,.35,4.86,0x59382c,.28)
      frame.box(216.415,10.22,353.088,17.61,.069,.049,0xffc987,.97)
     frame.box(216.3,7.17,349.36,11.96,5.95,.278,0x243344,.124)
     for(let i=0;i<12;i++){
        const x=210.91+i*.979
        frame.box(x,7.45,349.53,.91,4.93,.062,0x3e4144,.15)
        frame.box(x,8.74,349.57,.905,1.78,.042,0x8e7454,.26)
        frame.box(x,7.826,349.603,.952,.068,.064,0xbc9872,.34)
        frame.box(x+.484,7.36,349.604,.076,5.39,.068,0x9d7d54,.26)
        frame.box(x,9.618,349.586,.816,.054,.056,0xffbd76,.864)
        frame.box(x,6.81,349.598,.93,.03,.044,0xb9946a,.32)
        if(i===5||i===6)frame.pole(x+(i===5?.319:-.319),6.735,349.7,.038,1.01,.038,0xc9ac83,.61)
     }
     for(const side of [-1,1]){
        const x=216.32+side*6.29
        frame.box(x,7.1,349.464,.605,6.005,.444,0x42251c,.17)
        for(let i=-2;i<=2;i++)frame.box(x+i*.109,7.1,349.72,.045,6.005,.033,0x9d6c36,.24)
     }
      for(let j=0;j<14;j++){
         frame.box(208.27+j*1.251,10.066,351,.344,.066,3.66,0xffca84,.99)
         if(j%2===0)dots.push([208.27+j*1.251,9.98,351.4,.84,.43,.17,.29])
      }
      hotelSign(scene)
   }
 }
 if(!pos.length)return
 scene.add(new T.Mesh(geometry({position:[3,pos],uv:[2,uv],strip:[4,strip]},idx),architectureMaterial()))
 batch(scene,frame.build(),propMaterial(time),[[0,0,0,0]])
 if(glass.vertexCount()){
    const mat=propMaterial(time)
    mat.transparent=true;mat.depthWrite=false
    mat.fragmentShader=mat.fragmentShader.replace('haze(color,vW),1.', 'haze(color,vW),.184')
    batch(scene,glass.build(),mat,[[0,0,0,0]])
 }
 if(dots.length)lights(scene,dots)
}
