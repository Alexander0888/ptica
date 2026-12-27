import * as T from 'three'
import {geometry,TAU} from './lib.js'

// A concentric projected grid keeps crests in the foreground well sampled
// without adding millions of triangles to the skyline.
function waterGrid(){
 const xyz=[0,0,0],tris=[]
 const slices=256
 for(let j=0;j<=149;j++){
   const r=j<100?.2*j+.18+.007*j*j:89*Math.exp((j-100)*.109)
   for(let i=0;i<slices;i++){
     const a=TAU*i/slices
     xyz.push(r*Math.cos(a),0,r*Math.sin(a))
     const n=j*slices+i+1,b=j*slices+(i+1)%slices+1
     if(!j)tris.push(0,b,n)
     else tris.push(n,n-slices,b-slices,n,b-slices,b)
   }
 }
 return geometry({position:[3,xyz]},tris)
}

export function sea(scene,noise,time,fixed=false) {
 const mirror=new T.PerspectiveCamera(),proj=new T.Matrix4()
 const buffer=new T.WebGLRenderTarget(768,448,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true})
 const water=new T.Mesh(waterGrid(),new T.ShaderMaterial({
   uniforms:{noise:{value:noise},time,reflection:{value:buffer.texture},reflectVP:{value:proj}},
   vertexShader:`
    varying vec3 vW;
    uniform float time;
    void main(){
      vW=position+vec3(cameraPosition.x,0.,cameraPosition.z);
      vec2 p=vW.xz;
      float h=.043*sin(dot(p,vec2(.41,1.45))-time*3.82)
             +.026*sin(dot(p,vec2(-1.76,1.92))-time*5.1)
             +.037*sin(dot(p,vec2(.58,-.52))-time*2.78)
             +.010*cos(dot(p,vec2(3.13,4.33))-time*7.12);
      vW.y=(h-.018)*(1.-smoothstep(25.,116.,length(cameraPosition-vW)));
      gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
    }`,
   fragmentShader:`
    varying vec3 vW;
    uniform sampler2D noise,reflection;
    uniform mat4 reflectVP;
    uniform float time;
    vec2 wave(vec2 p){return texture2D(noise,p).rg-.5;}
    void main(){
      vec3 view=vW-cameraPosition;
      vec3 d=normalize(view);
      vec2 u=vW.xz*.0009;
      vec2 w=wave(u*vec2(.48,1.)+time*vec2(.00014,.00048));
      vec2 f=wave(u*vec2(1.8,4.3)-time*.001+w*.0019);
      vec2 r=wave(u*vec2(5.,14.)-time*vec2(.0022,-.0025)+w*.003);
      vec2 displacement=(w*.55+f*.78+r*.65);
      vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));
      float detail=1.-smoothstep(23.,134.,length(view));
      vec2 tiny=wave(vW.xz*vec2(.009,.024)+time*vec2(.00012,.0038)+f*.005);
      displacement+=detail*(tiny*.36+n.xz*1.65);
      vec4 clip=reflectVP*vec4(vW,1.);
      vec2 uv=clip.xy/clip.w*.5+.5;
      uv+=displacement*vec2(.018,.098);
      vec3 mirrored=texture2D(reflection,uv,.18).rgb;
      vec2 spread=vec2(displacement.x*.0032,.023+displacement.y*.022);
      vec3 wash=texture2D(reflection,uv-spread,1.).rgb+texture2D(reflection,uv+spread,1.).rgb;
      wash+=texture2D(reflection,uv-spread*2.72,1.4).rgb;
      mirrored+=max(vec3(.0),wash*.333-.19)*.37;
      vec3 colour=vec3(.018,.069,.103)+vec3(.011,.020,.032)*w.x;
      float fresnel=pow(1.-abs(d.y),3.);
      float gloss=.44+.24*fresnel+displacement.y*.22;
      vec3 reflected=pow(mirrored,vec3(1.51))*1.48;
      colour+=gloss*reflected*vec3(.84,.97,.98);
      colour+=.026*displacement.x;
      vec3 moon=normalize(vec3(-.934,.235,.36));
      vec3 glint=reflect(d,normalize(vec3(displacement.x*.13,1.,displacement.y*.23)));
      colour+=vec3(.24,.28,.33)*pow(max(0.,dot(glint,moon)),690.);
      colour+=smoothstep(.038,.112,vW.y)*vec3(.032,.048,.065);
      colour=mix(colour,vec3(.126,.181,.265),smoothstep(1600.,6800.,length(view)));
      gl_FragColor=vec4(colour,1.);
    }`
 }))
 water.frustumCulled=false
 // Opaque ground and buildings fill the depth buffer before the water pass.
 // Query asynchronously and keep rendering the mirror until we know that
 // *all* harbour pixels are occluded. Still draw water to detect re-entry.
 water.renderOrder=9
 let query=null,testing=false,visible=true,age=0,main=null
 const lastEye=new T.Vector3(),lastRotation=new T.Quaternion()
 if(!fixed){
   water.onBeforeRender=(renderer,scene,camera)=>{
     if(camera!==main||query)return
     const gl=renderer.getContext()
     if(!gl.createQuery)return
     query=gl.createQuery()
     if(query){gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,query);testing=true}
   }
   water.onAfterRender=renderer=>{
     if(!testing)return
     const gl=renderer.getContext()
     gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE)
     testing=false
   }
 }
 scene.add(water)
 const ahead=new T.Vector3()
 return (renderer,camera)=>{
   main=camera
   if(query&&!testing){
     const gl=renderer.getContext()
     if(gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
        visible=!!gl.getQueryParameter(query,gl.QUERY_RESULT)
        gl.deleteQuery(query);query=null
     }
   }
   if(!fixed&&!visible&&age++<12&&lastEye.distanceToSquared(camera.position)<36&&
      lastRotation.angleTo(camera.quaternion)<.105)return
   lastEye.copy(camera.position);lastRotation.copy(camera.quaternion);age=0
   camera.updateMatrixWorld()
   mirror.position.copy(camera.position)
   mirror.position.y*=-1
   ahead.set(0,0,-1).applyQuaternion(camera.quaternion)
   ahead.y*=-1
   mirror.up.set(0,1,0).applyQuaternion(camera.quaternion)
   mirror.up.y*=-1
   mirror.lookAt(ahead.add(mirror.position))
   mirror.aspect=camera.aspect
   mirror.near=camera.near;mirror.far=camera.far
   mirror.fov=camera.fov+7
   mirror.updateProjectionMatrix()
   mirror.updateMatrixWorld()
   proj.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   water.visible=false
   renderer.setRenderTarget(buffer)
   renderer.render(scene,mirror)
   renderer.setRenderTarget(null)
   water.visible=true
 }
}
