import * as T from 'three'
// Thresholded light pyramid. Blur only the light, keeping the flight view sharp.
export function lens(renderer){
 const quad=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const plane=new T.Mesh(new T.PlaneGeometry(2,2))
 plane.frustumCulled=false
 quad.add(plane)
 const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{depthBuffer,samples:depthBuffer?2:0})
 const sceneTex=target(true)
 const chain=Array.from({length:5},()=>target())
 const mat=(uniforms,fragmentShader)=>new T.ShaderMaterial({
   uniforms,vertexShader:'varying vec2 coord; void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'varying vec2 coord;\n'+fragmentShader,
   depthTest:false,depthWrite:false
 })
 const blur=mat({image:{value:null},stepSize:{value:new T.Vector2()},threshold:{value:0}},`
   uniform sampler2D image;
   uniform vec2 stepSize;uniform float threshold;
   vec3 readLight(vec2 xy){
     vec3 a=texture2D(image,coord+xy*stepSize).rgb;
     return max(vec3(0.),a-threshold);
   }
   void main(){
     vec3 a=readLight(vec2(0.))*4.;
     a+=readLight(vec2(1,1))+readLight(vec2(-1,-1))+readLight(vec2(1,-1))+readLight(vec2(-1,1));
     gl_FragColor=vec4(a*.125,1.);
   }
 `)
 const compose=mat({image:{value:sceneTex.texture}, ...Object.fromEntries(chain.map((rt,i)=>['light'+i,{value:rt.texture}]))},`
   uniform sampler2D image, light0,light1,light2,light3,light4;
   void main(){
     vec3 a=texture2D(image,coord).rgb;
     vec3 glow=texture2D(light0,coord).rgb*.28+texture2D(light1,coord).rgb*.55+
       texture2D(light2,coord).rgb*.91+texture2D(light3,coord).rgb*1.1+texture2D(light4,coord).rgb*1.36;
     a=a+glow*.87;
     a=mix(vec3(dot(a,vec3(.213,.715,.072))),a,1.13);
     a=(a-.10)*1.09+.097;
     a*=1.02-.37*dot(coord-.5,coord-.5);
     a+=.003*(fract(sin(dot(gl_FragCoord.xy,vec2(44.13,94.81)))*138.83)-.5);
     gl_FragColor=vec4(a,1.);
   }
 `)
 return (world,camera)=>{
   const w=renderer.domElement.width,h=renderer.domElement.height
   sceneTex.setSize(w,h)
   renderer.setRenderTarget(sceneTex)
   renderer.render(world,camera)
   const stats={...renderer.info.render}
   let prev=sceneTex
   plane.material=blur
   for(const [i,rt] of chain.entries()){
     rt.setSize(Math.max(2,w>>(i+1)),Math.max(2,h>>(i+1)))
     blur.uniforms.image.value=prev.texture
     blur.uniforms.stepSize.value.set(.98/prev.width,.98/prev.height)
     blur.uniforms.threshold.value=i===0?.445:0
     renderer.setRenderTarget(rt)
     renderer.render(quad,ortho)
     prev=rt
   }
   plane.material=compose
   renderer.setRenderTarget(null)
   renderer.render(quad,ortho)
   return stats
 }
}
