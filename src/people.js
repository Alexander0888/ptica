import {model} from './parts.js'

export function walker(col,id){
  const b=model(),dark=0x191b25,shoes=id%2===1?0x403c3a:0xc1bbb2
  const trousers=[0x3d454c,0x292a38,0x303644,0x484352][id]
  const skin=[0xba8a6a,0xc7957b,0xdda384,0xae7159][id]
  const hair=[0x292127,0x161521,0x1b1720,0x2e2023][id]
  const oval=(...args)=>b.part('leaf',...args)
  const limb=(...args)=>b.pole(...args)
  oval(0,1.638,.026,.229,.29,.241,skin,.29)
  oval(0,1.716,-.003,.249,.202,.271,hair,.15)
  oval(0,1.643,-.056,.231,.235,.165,hair,.15)
  if(id===1||id===3)oval(0,1.493,-.089,.252,.31,.163,hair,.16)
  if(id===0)oval(0,1.715,.077,.3,.057,.24,dark)
  limb(0,1.487,0,.122,.138,.134,skin,.28)
  oval(0,1.302,0,.48,.464,.286,col,.243)
  limb(0,1.135,0,.397,.442,.261,col,.243)
  oval(0,.924,0,.449,.309,.266,trousers,.2)
  if(id===0||id===2){
    oval(0,1.198,-.18,.384,.495,.167,dark,.22)
    oval(0,1.149,-.228,.279,.228,.094,0x373f4f,.21)
  }
  const skeleton=[]
  for(const sign of [-1,1]){
    if(id===0||id===2)limb(.153*sign,1.313,.098,.033,.352,.066,dark,.27,0,.09)
    const leg=b.vertexCount()
    oval(.099*sign,.683,0,.199,.545,.22,trousers,.19)
    limb(.101*sign,.331,-.005,.14,.461,.15,trousers,.2)
    oval(.097*sign,.104,.061,.16,.145,.293,shoes,.27)
    const arm=b.vertexCount()
    oval(.226*sign,1.275,-.012,.148,.389,.18,col,.243)
    limb(.25*sign,.985,.034,.093,.289,.116,id%2?skin:col,id%2?.24:.243,0,.32)
    oval(.25*sign,.826,.085,.104,.166,.107,skin,.22)
    if(id===3&&sign===1)b.box(.277,.649,.114,.099,.26,.34,0x75513b,.25)
    skeleton.push([leg,arm,sign],[arm,b.vertexCount(),2*sign])
  }
  return rig(b,skeleton)
}
export function rig(b,skeleton){
  const g=b.build()
  // Each limb has a stable joint ID, independent of screen culling.
  const p=g.attributes.position,code=new Float32Array(p.count)
  for(const [first,end,kind] of skeleton)code.fill(kind,first,end)
  g.setAttribute('bone',new p.constructor(code,1))
  return g
}
// The stance phase moves the planted ankle backwards at the exact speed
// of the root. The swing foot lifts and comes forward. Calculate knee
// flexion from the hip and ankle once per walker for both detail levels.
export function stride(out,i,t,scale,speed){
  const pace=speed/scale,rate=.753+.21*pace,period=1/rate
  const f=(t*rate+scale*193.77)%1,angle=2*Math.PI*f
  const wave=Math.cos(angle)
  const hip=.914-.015-.073*wave*wave
  const j=i*12
  out[j]=wave
  out[j+1]=.017*Math.sin(angle)
  out[j+2]=hip-.914
  out[j+3]=scale
  for(let sign=0;sign<2;sign++){
    const u=(f+.5*sign)%1,step=pace*period*.25
    const v=Math.max(0,(u-.5)*2)
    const z=step*(1-4*u+4*v*v*(3-2*v))
    const lift=.141*Math.sin(v*Math.PI)**2
    const down=hip-.10-lift,d=Math.hypot(down,z)
    const bend=Math.sqrt(Math.max(0,.414**2-d*d*.25))/d
    const p=j+4+sign*4
    out[p]=z
    out[p+1]=lift
    out[p+2]=z*.5+down*bend
    out[p+3]=hip-down*.5+z*bend-.51
  }
}
export const gait=`
 float size=bodyStep.w;
 float wave=bodyStep.x;
 float side=sign(bone);
 if(abs(bone)==1.){
   vec4 joints=bone>0.?rightStep:leftStep;
   vec2 q=mix(joints.xy,joints.zw,clamp((p.y-.114)/.396,0.,1.));
   p.zy+=mix(q,vec2(0.,bodyStep.z),clamp((p.y-.51)/.404,0.,1.));
 }else{
   if(abs(bone)==2.){
      float a=-.271*side*wave;
      p.z+=sin(a)*(1.416-p.y);
      p.y+=(1.-cos(a))*(1.416-p.y);
   }
   p.y+=bodyStep.z;
 }
 float torso=smoothstep(.86,1.43,position.y);
 p.x+=bodyStep.y*smoothstep(.23,1.1,position.y);
 p.z-=.145*p.x*wave*torso;
`
