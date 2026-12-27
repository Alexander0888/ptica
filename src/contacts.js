import * as T from 'three'
import {instances,pose} from './parts.js'

// One instanced pass for contact shadows, including the narrow gaps
// between the wheels. The long axis follows the grade under the vehicle.
export function contacts(scene,count){
 const surface=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 const shadow=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
   vertexShader:`varying vec2 coord;varying float person;
     void main(){
       coord=uv*2.-1.;person=1.-step(2.,length(instanceMatrix[0].xyz));
       gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
     }`,
   fragmentShader:`varying vec2 coord;varying float person;
     void main(){
       vec2 q=abs(coord);
       float a=pow(dot(q*q,q*q),.25);
       float contact=(1.-smoothstep(.28,1.,a))*.82;
       float walker=exp(-dot(coord,coord)*4.5)*.70;
       gl_FragColor=vec4(.004,.008,.025,mix(contact,walker,person));
     }`
 })
 const patch=instances(scene,surface,shadow,count,true)
 patch.renderOrder=-2
 let index=0
 return {
   add(x,y,z,a,pitch,bus,foot){
     pose(patch,index++,x,y+.035,z,a,foot?1.33:bus?3.99:3.36,1,foot?1.68:bus?15.5:6.34,pitch)
   },
   finish(){patch.count=index;index=0;patch.instanceMatrix.needsUpdate=true}
 }
}
