import * as T from 'three'
import {geometry,fogGLSL} from './lib.js'

// A prototype is built once, then drawn as one instanced mesh per neighbourhood.
const box=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(.5,1),low=new T.IcosahedronGeometry(.5,0),tube=new T.CylinderGeometry(.5,.5,1,10)
const mat=new T.Matrix4(),normal=new T.Matrix3(),euler=new T.Euler(),quat=new T.Quaternion(),v=new T.Vector3(),size=new T.Vector3()
export function model() {
 const pos=[],norm=[],tints=[],indices=[]
 function part(shape,x,y,z,sx,sy,sz,colour,glow=0,angle=0,rx=0,rz=0){
   const start=pos.length/3
   const g=shape.isBufferGeometry?shape:shape==='ball'?ball:shape==='leaf'?low:shape==='pole'?tube:box
   mat.compose(v.set(x,y,z),quat.setFromEuler(euler.set(rx,angle,rz,'YXZ')),size.set(sx,sy,sz))
   normal.getNormalMatrix(mat)
   const col=[(colour>>16)/255,(colour>>8&255)/255,(colour&255)/255,glow]
   for(let i=0;i<g.attributes.position.count;i++){
     v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(mat)
     pos.push(v.x,v.y,v.z)
     v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normal)
     norm.push(v.x,v.y,v.z);tints.push(...col)
   }
   if(g.index)for(const i of g.index.array)indices.push(i+start)
   else for(let i=0;i<g.attributes.position.count;i++)indices.push(i+start)
 }
 const build=()=>geometry({position:[3,pos],normal:[3,norm],paint:[4,tints]},indices)
 return {part,build,vertexCount:()=>pos.length/3,box:(...a)=>part('box',...a),pole:(...a)=>part('pole',...a)}
}
export function propMaterial(time,motion='',shade='',finish='') {
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time},
 vertexShader:`
   uniform float time;
   attribute vec4 paint;
   varying vec3 vW,vC;
   void main(){
     vec3 p=position;
     vec3 origin=instanceMatrix[3].xyz;
     float phase=origin.x*.72+origin.z*.49;
     ${motion}
     vW=(instanceMatrix*vec4(p,1.)).xyz;
     vec3 n=normalize(mat3(instanceMatrix)*normal);
     float sun=.54+.18*n.x+.24*n.y-.091*n.z;
     vec3 color=paint.rgb;
     #ifdef USE_INSTANCING_COLOR
       color*=instanceColor;
     #endif
     vC=color*mix(vec3(sun)*vec3(.86,.89,1.),vec3(1.),min(1.,paint.a))+color*max(0.,paint.a-1.);
     ${shade}
     gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
   }`,
 fragmentShader:`varying vec3 vW,vC;
   ${fogGLSL}
   void main(){
     vec3 color=vC;
     ${finish}
     gl_FragColor=vec4(haze(color,vW),1.);
   }`
 })
}
export function pose(mesh,i,x,y,z,angle=0,sx=1,sy=sx,sz=sx,rx=0,rz=0){
  mat.compose(v.set(x,y,z),quat.setFromEuler(euler.set(rx,angle,rz,'YXZ')),size.set(sx,sy,sz))
  mesh.setMatrixAt(i,mat)
}
export function instances(scene,geo,material,count,moving=false){
  const mesh=new T.InstancedMesh(geo,material,count)
  if(moving){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
  }
  scene.add(mesh)
  return mesh
}
export function batch(scene,geo,material,items,split=0) {
 const groups=new Map()
 for(const item of items){
   const k=split?Math.floor(item[0]/split)*1000+Math.floor(item[2]/split):0
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(item)
 }
 for(const entries of groups.values()){
   const m=instances(scene,geo,material,entries.length)
   entries.forEach((a,i)=>pose(m,i,...a))
 }
}
