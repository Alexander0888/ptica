import * as T from 'three'
import {canvas,rng,texture} from './lib.js'
export function makeNoise() {
  const c=canvas(512),a=c.createImageData(512,512),r=rng(30)
  for(let i=0;i<a.data.length;i+=4){a.data[i]=r()*255;a.data[i+1]=r()*255;a.data[i+2]=r()*255;a.data[i+3]=255}
  c.putImageData(a,0,0)
  return texture(c,1)
}
export function sky(scene,noise,time) {
  const sky=new T.Mesh(new T.SphereGeometry(13000,40,28),new T.ShaderMaterial({
    uniforms:{noise:{value:noise},time},side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;
    void main(){ v=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,
    fragmentShader:`varying vec3 v;
    uniform sampler2D noise;
    uniform float time;
    float n(vec2 p){return texture2D(noise,p/512.).r;}
    void main(){
      vec3 d=normalize(v);
      float h=max(d.y,0.);
      vec3 c=mix(vec3(.020,.038,.102),vec3(.095,.164,.28),exp(-h*4.));
      c+=vec3(.203,.126,.123)*exp(-h*15.)*(1.+.36*d.z);
      vec2 p=d.xz/(.14+h)*vec2(2.8,4.)+time*.002;
      float f=n(p)*.46+n(p*2.4)*.28+n(p*5.)*.14+n(p*10.)*.08+n(p*20.)*.04;
      c+=vec3(.086,.063,.091)*smoothstep(.29,.81,f)*exp(-h*2.)*smoothstep(.0,.09,h);
      c+=smoothstep(.995,1.,texture2D(noise,d.xz/(1.+h)).g)*.22*smoothstep(.09,.45,h);
      vec3 moonDir=normalize(vec3(-.934,.235,.36));
      float dist=distance(d,moonDir);
      float clear=1.-.67*smoothstep(.33,.76,f);
      vec3 halo=vec3(.49,.59,.80);
      c+=clear*halo*(.13*exp(-dist*5.)+.42*exp(-dist*39.));
      float edge=1.-smoothstep(.0051,.0065,dist);
      c+=edge*clear*vec3(1.1,1.18,1.31)*(.84+.3*n(d.xy*520.));
      c+=vec3(.13,.086,.046)*smoothstep(.47,.89,f)*exp(-h*3.3)*(.57+.43*d.z);
      gl_FragColor=vec4(c,1.);
    }`
  }))
  sky.frustumCulled=false;sky.renderOrder=-100
  scene.add(sky)
}

export function relief(scene,a,noise) {
 const geo=new T.PlaneGeometry(198*70,208*70,198,208)
 geo.rotateX(-Math.PI*.5)
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i)
   const factor=T.MathUtils.smoothstep(Math.hypot(x,z),2350,3260)
   // Reject spikes on the outer edge of the DEM and blend into the bay.
   const raw=Math.min(599,(a[i]*3+(a[i-1]??0)+(a[i+1]??0)+(a[i+199]??0)+(a[i-199]??0))/7)
   p.setY(i,Math.max(-9,raw-36)*factor-6)
 }
 geo.computeVertexNormals()
 scene.add(new T.Mesh(geo,new T.ShaderMaterial({
   uniforms:{noise:{value:noise}},
   vertexShader:`
    varying vec3 n,v;
    void main(){n=normal;v=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`
    uniform sampler2D noise;
    varying vec3 n,v;
    void main(){
      float r=texture2D(noise,v.xz*.00028).r;
      float lum=.8+.3*n.x+.19*n.z+r*.35;
      vec3 c=vec3(.067,.105,.159)*lum;
      float clusters=smoothstep(.33,.72,texture2D(noise,v.xz*.000018).g);
      float houses=smoothstep(.87,.996,texture2D(noise,v.xz*.00029).b);
      c+=clusters*houses*vec3(.43,.324,.22)*exp(-.007*v.y);
      c+=vec3(.09,.07,.053)*exp(-v.y*.005);
      gl_FragColor=vec4(mix(c,vec3(.235,.251,.336),smoothstep(2200.,8800.,distance(v,cameraPosition))*.70),1.);
    }`
 })))
}
