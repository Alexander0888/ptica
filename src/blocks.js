import * as T from 'three'
import {canvas,texture,geometry,triangulate,rng,fogGLSL} from './lib.js'

// Each wall has window bays in metres. The atlas keeps blinds, mullions and
// interior lighting legible close up and filtered to district scale at altitude.
function facadeMap() {
  const g=canvas(2048,2048),r=rng(3161)
  const fill=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  const tint=(v,f)=>'rgb('+v.map(n=>Math.round(n*f)).join(',')+')'
  const walls=[[40,47,58],[26,37,51],[20,32,44],[60,56,58],[21,32,46],[36,47,59],[52,55,63],[23,30,42]]
  const glows=[[255,202,143],[255,225,178],[179,216,237],[221,236,243],[255,238,212],[117,198,215],[255,174,96],[236,213,195]]
  for(let a=0;a<8;a++)for(let j=0;j<8;j++){
    const type=a,office=[1,2,4,7].includes(type),xgap=office?1:5+type%3,ygap=office?4:9
    const floor=(a*8+j)*32
    let temp=~~(r()*5),power=r()*.32+.19
    if(r()<.15)power=.07
    for(let i=0;i<64;i++){
      const x=i*32,y=floor,w=32-2*xgap,h=32-ygap-3
      const wall=walls[a],mult=.72+r()*.49
      fill(tint(wall,mult),x,y,32,32)
      fill(tint(wall,.59),x,y,32,2)
      fill(tint(wall,1.25),x,y+2,32,1)
      fill('#111925',x+xgap-1,y+ygap-1,w+2,h+2)
      const on=r()<(office?power:.27),v=on?(office?glows[temp]:glows[~~(r()*8)]):[20,33,47]
      const lum=on?(.33+r()**1.7*.77):(.50+r()*.89)
      fill(tint(v,lum),x+xgap,y+ygap,w,h)
      if(on){
        fill(tint(v,lum*1.3),x+xgap,y+ygap,w,2)
        if(r()<.54)fill(tint(v,lum*.58),x+xgap,y+ygap+2,~~(r()*w*.75),h-2)
        if(r()<.33)for(let k=0;k<h;k+=3)fill('rgba(10,15,24,.27)',x+xgap,y+ygap+k,w,1)
        for(let k=0;k<3;k++){
          let q=~~(r()*h*.5)
          fill('rgba(8,13,24,.44)',x+xgap+~~(r()*(w-6)),y+ygap+h-q,3+~~(r()*4),q)
        }
      }
      fill('rgba(12,19,26,.64)',x+15,y+ygap,1,h)
      if(!office){
        fill('rgba(16,22,32,.5)',x+xgap,y+ygap+6,w,1)
        if(r()<.4){fill('#131c29',x+20,y+26,10,6);fill('#535962',x+20,y+25,9,5);fill('#252d39',x+21,y+26,5,3)}
      }
    }
  }
  return texture(g)
}
function roofMap() {
  const g=canvas(512),r=rng(232)
  g.fillStyle='#333847';g.fillRect(0,0,512,512)
  for(let i=0;i<15000;i++){
    g.fillStyle='rgba(4,8,17,'+r()*.26+')'
    g.fillRect(r()*512,r()*512,1+r()**6*36,1+r()**6*36)
  }
  for(let i=0;i<16;i++){
    g.fillStyle='rgba(4,8,17,.25)'
    g.fillRect(i*32,0,1,512);g.fillRect(0,i*32,512,1)
  }
  return texture(g)
}

export function blockMaterial() {
 return new T.ShaderMaterial({
  uniforms:{facade:{value:facadeMap()},roof:{value:roofMap()}},
  side:T.DoubleSide,
  vertexShader:`
  attribute vec4 params;
  varying vec4 vP;
  varying vec3 vW;
  varying vec2 vU;
  void main(){
    vW=position;vP=params;vU=uv;
    gl_Position=params.y<0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`
  uniform sampler2D facade,roof;
  varying vec4 vP;
  varying vec3 vW;
  varying vec2 vU;
  ${fogGLSL}
  void main(){
    float seed=vP.y;
    vec3 c;
    if(vP.x<0.){
      c=texture2D(roof,vW.xz*.032+seed).rgb*(.52+seed*.47);
    }else{
      vec2 dx=dFdx(vU)/64.,dy=dFdy(vU)/64.;
      // Offset every bank of eight floors to avoid repeating the same apartments.
      float stack=floor((vU.y+floor(seed*6.))*.125);
      vec2 p=vec2(vU.x+floor(seed*63.)+floor(stack*14.73),mod(vU.y+floor(seed*6.),8.)+vP.x*8.);
      vec3 glass=textureGrad(facade,p/64.,dx,dy).rgb;
      vec3 normal=normalize(cross(dFdx(vW),dFdy(vW)));
      float shade=.84+.18*normal.x-.18*normal.z;
      vec3 reflected=reflect(normalize(vW-cameraPosition),normal);
      float fr=pow(1.-abs(dot(normal,normalize(vW-cameraPosition))),3.);
      float height=vW.y-vP.z;
      float top=vP.w-vW.y;
      float gap=fract(sin((floor(vU.y)+seed*52.)*.513)*14.54);
      float floorLight=mix(1.,.32,step(.86,gap)*smoothstep(.13,.38,glass.r));
      c=glass*shade*(.88+seed*.36)*floorLight;
      c+=max(glass-.4,0.)*.25*floorLight;
      if(vW.y<vP.z-2.&&vP.z>90.)c*=.25;
      c+=vec3(.026,.06,.10)*smoothstep(-.28,.25,reflected.y)*(.3+fr);
      c+=vec3(.2,.093,.038)*exp(-max(0.,height)*.11)*(.22+.78*seed);
      if(vP.w-vP.z>70.&&seed>.66){
        vec3 led=seed>.93?vec3(1.4,.22,.29):(seed>.8?vec3(.15,.77,1.3):vec3(1.28,.94,.6));
        c+=led*(1.-smoothstep(.25,1.45,abs(top-1.6)))*.9;
      }
    }
    gl_FragColor=vec4(haze(c,vW),1.);
  }`
 })
}
export function blocks(rows,mat,scene,local=false){
  const sectors=new Map(),visibility=new Map()
  for(const row of rows){
    const [x,z]=row[0][0]
    if(!local&&row[1]>90&&row[2]-row[1]<27)continue
    const key=(Math.floor(x/480))+','+Math.floor(z/480)
    if(!sectors.has(key))sectors.set(key,[])
    sectors.get(key).push(row)
  }
  for(const list of sectors.values()){
    const pos=[],uv=[],params=[],indices=[],spans=[]
    for(const [paths,b,h,kind,name,storeys,id] of list){
      const first=params.length
      const seed=rng(id*137)(),base=!local&&b>98?Math.max(2,b-82):(kind==='Podium'||!local||b<17)?Math.min(b,1):b-.15
      const style=/Gateway|Commerce|Finance|Atelier|One Peking|Bank|Centre|Center|Tower|Plaza|Office/.test(name)?[1,2,4,7][id%4]:/Peninsula|Hotel/.test(name)?3:id%8
      const floors=storeys&&((h-b)/storeys>2.8&&(h-b)/storeys<5)?storeys:Math.max(1,Math.round((h-b)/(style===1||style===4?3.8:3.26)))
      for(const p of paths)for(let i=0;i<p.length;i+=2){
        const x=p[i],z=p[i+1],u=p[(i+2)%p.length],v=p[(i+3)%p.length]
        const width=Math.hypot(u-x,v-z),n=pos.length/3
        if(width<.02)continue
        const bays=Math.max(.2,Math.round(width/(style===1||style===4?2.35:3.02)))
        pos.push(x,base,z,u,base,v,u,h,v,x,h,z)
        uv.push(0,0,bays,0,bays,floors,0,floors)
        for(let j=0;j<4;j++)params.push(style,seed,b,h)
        indices.push(n,n+1,n+2,n,n+2,n+3)
      }
      const start=pos.length/3
      for(const p of paths)for(let i=0;i<p.length;i+=2){
        pos.push(p[i],h,p[i+1]);uv.push(0,0);params.push(-1,seed,b,h)
      }
      for(const tri of triangulate(paths))indices.push(...tri.map(i=>start+i))
      if(local)spans.push([id,first,params.length,seed])
    }
    const geo=geometry({position:[3,pos],uv:[2,uv],params:[4,params]},indices)
    scene.add(new T.Mesh(geo,mat))
    const attr=geo.attributes.params
    for(const [id,first,end,seed] of spans){
      if(!visibility.has(id))visibility.set(id,[])
      visibility.get(id).push(enabled=>{
        for(let j=first+1;j<end;j+=4)attr.array[j]=enabled?seed:-1
        attr.addUpdateRange(first,end-first)
        attr.needsUpdate=true
      })
    }
  }
  return (id,enabled)=>visibility.get(id)?.forEach(fn=>fn(enabled))
}
