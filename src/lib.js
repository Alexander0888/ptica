import * as T from 'three'
export const TAU=Math.PI*2
export function rng(seed=123) {
  let s=seed|0
  return ()=>{s=Math.imul(s,1664525)+1013904223|0;return (s>>>0)/4294967296}
}
export function canvas(w,h=w) {
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
export function texture(ctx,aniso=4) {
  const t=new T.CanvasTexture(ctx.canvas)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=aniso
  return t
}
export function geometry(data,index) {
  const g=new T.BufferGeometry()
  for(const [k,[n,values]] of Object.entries(data))g.setAttribute(k,new T.Float32BufferAttribute(values,n))
  if(index)g.setIndex(index)
  g.computeBoundingSphere()
  return g
}
export function triangulate(paths) {
  const rings=paths.map(p=>{
    const r=[]
    for(let i=0;i<p.length;i+=2)r.push(new T.Vector2(p[i],p[i+1]))
    return r
  })
  return T.ShapeUtils.triangulateShape(rings[0],rings.slice(1))
}
export const fogGLSL=`
vec3 haze(vec3 c,vec3 wp) {
  vec3 dir=wp-cameraPosition;
  float d=length(dir);
  float fog=1.-exp(-d*.000196*max(.4,1.-wp.y*.0007));
  vec3 tint=mix(vec3(.133,.203,.315),vec3(.30,.243,.332),smoothstep(-.1,.18,dir.z/d)*.60);
  vec3 aerial=mix(c,tint,fog);
  float bright=smoothstep(.25,.84,max(c.r,max(c.g,c.b)));
  return aerial+max(vec3(0.),c-.145)*bright*fog*.35;
}
`
