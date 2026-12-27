import * as T from 'three'
import {batch,model,propMaterial} from './parts.js'
import {canvas,texture,geometry,fogGLSL} from './lib.js'

// Directions are in the same local frame as the traffic. A stop is on the
// left pavement. Names are stored in the regional OpenStreetMap extract.
export function layOutStops(s,level,clear,lamps,trees){
 const poles=[],shelters=[],dots=[]
 const furniture=lamps.concat(trees)
 for(const [x,z,a,cn,en,id] of s.roadmarks.stops){
    const u=Math.sin(a),v=Math.cos(a)
    const at=(side,along)=>[x+v*side+u*along,z-u*side+v*along]
    const vacant=(X,Z,d)=>clear(X,Z)&&!furniture.some(([p,,q])=>(p-X)**2+(q-Z)**2<d*d)
    let found
    for(const t of [0,.63,-.63,1.18,-1.18]){
       const q=at(0,t)
       if(vacant(...q,.75)&&[.55,-.55].every(r=>clear(...at(r,t)))){found=[...q,t];break}
    }
    if(!found)continue
    const [X,Z,t]=found,y=level(X,Z)
    poles.push([X,y,Z,a,cn,en,id])
    furniture.push([X,y,Z])
    const side=.83,along=t+2.92
    const [sx,sz]=at(side,along),h=level(sx,sz)
    const points=[]
    for(const length of [along-2.1,along-1,along,along+1,along+2.1]){
       for(const depth of [-.03,.92,1.88])points.push(at(depth,length))
    }
    if(points.some(([p,q])=>!vacant(p,q,.66)||Math.abs(level(p,q)-h)>.17))continue
    if(s.roadmarks.crossings.some(([p,q,,w])=>Math.hypot(p-sx,q-sz)<w*.5+2.8))continue
    if(s.roadmarks.stops.some(([p,q])=>Math.hypot(p-sx,q-sz)<2.6))continue
    for(const [p,q] of points)furniture.push([p,h,q])
    shelters.push([sx,h,sz,a])
    dots.push([sx,h+2.439,sz,.52,.75,.84,.23])
 }
 return {poles,shelters,dots}
}

function shelter(){
 const m=model(),beam=0x515761,pale=0xbab4ad
 m.box(0,2.573,0,1.93,.133,4.44,beam)
 m.box(0,2.653,0,1.84,.042,4.25,0x979e9e)
 m.box(-.945,2.574,0,.065,.115,4.42,0xa03224,.43)
 for(const side of [-1,1]){
    m.box(.774,1.15,side*1.91,.124,2.76,.136,beam)
    m.box(.774,.119,side*1.91,.19,.575,.21,0x3b444c)
    m.box(.77,1.391,side*1.91,.126,.126,.142,0xc02f29,.42)
    m.box(.015,2.424,side*1.91,1.713,.16,.098,beam)
    m.box(.48,.242,side*1.02,.149,.67,.075,beam)
    m.box(-.214,2.487,side*1.009,.192,.047,1.74,0xbce2ff,1.26)
 }
 m.box(.68,1.063,0,.087,.057,3.82,pale)
 m.box(.68,.756,0,.081,.225,3.82,beam)
 for(let j=-2;j<=2;j++){
    m.box(.399,.468,j*.638,.422,.064,.585,pale)
    m.box(.404,.424,j*.638,.375,.043,.57,0x923a2e)
 }
 for(let j=0;j<4;j++)m.box(.343,.52+j*.061,-.320,.077,.04,.047,beam)
 return m.build()
}
function flag(){
 const m=model()
 m.pole(0,1.408,0,.071,3.392,.071,0x8c8681)
 m.pole(0,.172,0,.139,.582,.139,0x40434b)
 m.pole(0,.692,0,.074,.63,.074,0xc93b31,.37)
 m.box(0,2.649,0,1.088,.764,.119,0x782d2d)
 m.box(0,3.029,0,1.082,.023,.125,0xf5dfc5,.51)
 m.box(0,1.533,0,.429,.92,.109,0x393d45)
 for(const sign of [-1,1]){
    m.box(0,1.539,sign*.062,.389,.852,.02,0xe1dcd1,.19)
    m.box(0,1.899,sign*.078,.39,.108,.016,0xbc2421,.3)
    for(let j=0;j<8;j++){
       m.box(-.132,1.174+j*.078,sign*.077,.057,.042,.01,j%2===0?0x286b74:0xad4d28,.13)
       m.box(.042,1.174+j*.078,sign*.077,.228,.016,.01,0x434347,.086)
    }
 }
 return m.build()
}
function panels(scene,rows){
 const cols=8,numRows=Math.ceil(rows.length/cols)
 if(!rows.length)return
 const g=canvas(cols*256,numRows*176),pos=[],idx=[],uv=[]
 for(const [i,[x,y,z,a,cn,en]] of rows.entries()){
    const column=i%cols,row=Math.floor(i/cols)
    g.save();g.translate(column*256,row*176)
    g.fillStyle='#b12524';g.fillRect(0,0,256,176)
    g.fillStyle='#dad7cc';g.fillRect(5,55,246,116)
    g.textAlign='center';g.textBaseline='middle'
    g.fillStyle='#fff4e2';g.font='700 27px "PingFang HK",sans-serif'
    g.fillText('巴 士  BUS',141,29)
    g.fillRect(34,10,28,31);g.fillStyle='#931522'
    g.fillRect(37,14,22,7);g.fillRect(37,24,22,8)
    g.fillStyle='#f8e2c9';g.fillRect(37,39,4,5);g.fillRect(55,39,4,5)
    g.fillStyle='#191c29';g.font='700 36px "PingFang HK",sans-serif'
    g.fillText(cn,128,94,227)
    g.font='bold 21px Arial,sans-serif';g.fillText(en,128,141,230)
    g.restore()
    for(const side of [-1,1]){
       const start=pos.length/3
       for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          const dx=(u-.5)*1.059*side,dz=.065*side
          pos.push(x+Math.cos(a)*dx+Math.sin(a)*dz,y+3.013-v*.722,z-Math.sin(a)*dx+Math.cos(a)*dz)
          uv.push((column+.009+.982*u)/cols,(row+.009+.982*v)/numRows)
       }
       idx.push(start,start+1,start+2,start+2,start+3,start)
    }
 }
 const atlas=texture(g,8);atlas.flipY=false
 scene.add(new T.Mesh(geometry({position:[3,pos],uv:[2,uv]},idx),new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{atlas:{value:atlas}},
    vertexShader:`varying vec2 q;varying vec3 p;
      void main(){q=uv;p=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 q;varying vec3 p;uniform sampler2D atlas;
      ${fogGLSL}
      void main(){vec3 c=texture2D(atlas,q).rgb;
        gl_FragColor=vec4(haze(c*(.73+.095*fract(q.y*12.)),p),1.);
      }`
 })))
}
export function busStops(scene,s,time,level,clear,lamps,trees,points,shadows){
 const {poles,shelters,dots}=layOutStops(s,level,clear,lamps,trees)
 const mat=propMaterial(time)
 batch(scene,shelter(),mat,shelters,420)
 batch(scene,flag(),mat,poles.map(r=>r.slice(0,4)),420)
 panels(scene,poles)
 points.push(...dots)
 for(const [x,y,z,a] of poles)shadows.push([x,y,z,a,.172])
 for(const [x,y,z,a] of shelters)for(const r of [-1.23,0,1.23]){
    shadows.push([x+Math.sin(a)*r,y,z+Math.cos(a)*r,a,.588])
 }
 return {stops:poles.length,shelters:shelters.length}
}
