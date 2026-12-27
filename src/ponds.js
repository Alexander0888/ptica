import * as T from 'three'
import {geometry,fogGLSL,triangulate} from './lib.js'

// A single extra planar reflection follows the nearest visible park pond.
// The oblique near plane cuts the reflected view at the water's real height.
export function ponds(scene,s,time,noise){
 const buffer=new T.WebGLRenderTarget(512,320,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
 const camera=new T.PerspectiveCamera(),proj=new T.Matrix4()
 const mirrorY={value:-200}
 const mat=new T.ShaderMaterial({
   uniforms:{time,mirrorY,noise:{value:noise},project:{value:proj},reflection:{value:buffer.texture}},
   side:T.DoubleSide,
   vertexShader:`varying vec3 vW;attribute float pool;varying float swimming;
    void main(){vW=position;swimming=pool;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 vW;varying float swimming;
    uniform float time,mirrorY;
    uniform sampler2D noise,reflection;
    uniform mat4 project;
    ${fogGLSL}
    void main(){
      vec2 uv=vW.xz;
      vec2 p=texture2D(noise,uv*.002+vec2(.00014,.00031)*time).rg-.5;
      vec2 r=texture2D(noise,uv*vec2(.0042,.009)-time*.0004+p*.0012).rg-.5;
      vec3 d=normalize(cameraPosition-vW);
      vec3 col=vec3(.033,.137,.151)+p.x*vec3(.02,.042,.072);
      float f=pow(1.-abs(d.y),3.);
      if(abs(mirrorY-vW.y)<.10){
        vec4 q=project*vec4(vW,1.);
        vec2 st=.5+q.xy/q.w*.5;
        st+=(p*.5+r)*vec2(.0065,.023);
        vec3 reflected=texture2D(reflection,st).rgb;
        col=mix(col,reflected*vec3(.80,.98,1.05),.48+.43*f);
      }else col+=vec3(.07,.089,.152)*f;
      if(swimming>.5){
        vec2 tile=fract((uv+.12*p+.23*r)*3.33);
        float grout=smoothstep(.0,.05,min(tile.x,tile.y));
        float caustic=1.-smoothstep(.01,.067,abs(p.x+.62*r.y));
        vec3 basin=vec3(.039,.385,.477)*(.82+.18*grout+p.y*.29);
        basin+=vec3(.075,.223,.251)*caustic;
        col=mix(basin,col,.21+.64*f);
      }
      col+=smoothstep(.34,.49,p.y+r.x*.46)*vec3(.059,.105,.13);
      gl_FragColor=vec4(haze(col,vW),1.);
    }`
 })
 const items=[]
 const waters=Object.entries(s.surface?.lakes||{}).map(([id,y])=>[s.ponds[id],y,+id,0])
 for(const [index,{paths,y}] of (s.surface?.pools||[]).entries())waters.push([paths,y,-index-1,1])
 if(s.roofPool)waters.push([s.roofPool.paths,s.roofPool.y,-10,1])
 for(const [paths,y,id,pool] of waters){
    const pos=[],idx=[]
    for(const p of paths)for(let j=0;j<p.length;j+=2)pos.push(p[j],y+.041,p[j+1])
    for(const tri of triangulate(paths))idx.push(...tri)
    const g=geometry({position:[3,pos],pool:[1,new Float32Array(pos.length/3).fill(pool)]},idx)
    const mesh=new T.Mesh(g,mat)
    items.push({mesh,id:+id,sphere:g.boundingSphere,h:y+.041})
    scene.add(mesh)
 }
 const ahead=new T.Vector3(),frustum=new T.Frustum()
 const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4(),vp=new T.Matrix4()
 function reflect(renderer,eye){
   eye.updateMatrixWorld()
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
   let nearest=132,item=null
   for(const pond of items){
      if(eye.position.y<=pond.h)continue
      const dist=pond.sphere.distanceToPoint(eye.position)
      if(dist<nearest&&frustum.intersectsSphere(pond.sphere)){item=pond;nearest=dist}
   }
   if(!item){mirrorY.value=-200;return}
   const h=item.h
   mirrorY.value=h
   camera.position.copy(eye.position);camera.position.y=2*h-eye.position.y
   ahead.set(0,0,-1).applyQuaternion(eye.quaternion)
   ahead.y*=-1
   camera.up.set(0,1,0).applyQuaternion(eye.quaternion)
   camera.up.y*=-1
   camera.lookAt(ahead.add(camera.position))
   camera.aspect=eye.aspect;camera.near=eye.near;camera.far=eye.far;camera.fov=eye.fov+4
   camera.updateProjectionMatrix();camera.updateMatrixWorld()
   proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   plane.normal.set(0,1,0);plane.constant=-h
   plane.applyMatrix4(camera.matrixWorldInverse)
   clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
   const m=camera.projectionMatrix.elements
   q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14])
   clip.multiplyScalar(2/clip.dot(q))
   m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1-.00002;m[14]=clip.w
   for(const p of items)p.mesh.visible=false
   renderer.setRenderTarget(buffer);renderer.render(scene,camera);renderer.setRenderTarget(null)
   for(const p of items)p.mesh.visible=true
 }
 return {items,reflect}
}
