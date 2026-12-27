import * as T from 'three'
import {model,instances,pose} from './parts.js'
import {geometry} from './lib.js'

function shell(rows){
 const p=[],idx=[]
 for(const [y,w,back,front,bevel] of rows){
   p.push(-w+bevel,y,front,w-bevel,y,front,w,y,front-bevel,w,y,back+bevel,w-bevel,y,back,-w+bevel,y,back,-w,y,back+bevel,-w,y,front-bevel)
   const first=p.length/3-8
   if(!first)continue
   for(let i=0;i<8;i++){
     const a=first+i,b=first+(i+1)%8
     idx.push(a-8,b-8,b,b,a,a-8)
   }
 }
 const last=p.length/3-8
 for(let i=1;i<7;i++)idx.push(last,last+i,last+i+1)
 const geo=geometry({position:[3,p]},idx)
 geo.computeVertexNormals()
 return geo
}
export function car(col){
 const b=model(),taxi=col===0xe11324
 const paint=(shape,c,g)=>b.part(shell(shape),0,0,0,1,1,1,c,g)
 b.box(0,.015,0,1.945,.008,4.73,0x181820)
 b.box(0,.245,0,1.49,.225,4.29,0x0c1018)
 paint([[.25,.81,-2.267,2.18,.215],[.425,.902,-2.36,2.29,.182],[.76,.91,-2.32,2.244,.127],[.876,.852,-2.15,2.183,.12],[.976,.833,-1.64,1.36,.095]],col,.14)
 paint([[.939,.841,-1.749,1.42,.135],[1.32,.769,-1.2,.879,.084],[1.49,.688,-.984,.627,.071]],0x192b3d,.12)
 paint([[1.464,.706,-1.047,.69,.107],[1.545,.645,-.922,.58,.091]],taxi?0xa9b6bb:col,.19)
 for(const side of [-1,1]){
    b.box(.773*side,1.22,-.181,.092,.636,.12,0x171b22,0,0,0,.21*side)
    b.box(.795*side,1.19,-1.329,.078,.75,.132,col,.22,0,.91,.21*side)
    b.box(.799*side,1.202,1.023,.053,.87,.069,0x5c6c78,.25,0,-.934,.204*side)
    b.box(side*.876,.874,-.158,.035,.032,3.43,0xc7cbcc,.26)
    b.box(side*.899,.478,-.16,.044,.081,2.08,0x252c36)
    b.box(side*.93,1.02,.829,.246,.114,.184,col,.2)
    for(const offset of [-1.085,-.051]){
      b.box(side*.897,.798,offset,.037,.048,.19,0xb0b0b0,.30)
      b.box(side*.907,.655,offset-.145,.023,.433,.012,0x212327)
    }
    for(const end of [-1,1]){
      const z=end*1.416-.036
      b.pole(side*.867,.318,z,.654,.213,.654,0x0c1018,0,0,0,Math.PI/2)
      b.pole(side*.977,.318,z,.413,.025,.413,0x999fab,.19,0,0,Math.PI/2)
      b.pole(side*.993,.318,z,.271,.015,.271,0x484c51,.06,0,0,Math.PI/2)
    }
    b.box(side*.617,.641,2.263,.416,.163,.09,0xfff0c9,1.45,side*.18)
    b.box(side*.773,.64,2.231,.098,.168,.111,0xff8d34,1.04,side*.24)
    b.box(side*.653,.708,-2.321,.449,.182,.089,0xf01919,1.89,-side*.193)
    b.box(side*.644,.614,-2.329,.337,.041,.073,0xff9976,1.26,-side*.19)
 }
 b.box(0,.63,2.295,.772,.23,.068,0x111821)
 for(let i=0;i<3;i++)b.box(0,.562+i*.062,2.336,.767,.024,.024,0xb4b7c4,.24)
 b.box(0,.41,2.333,.506,.131,.035,0xdbdcdf,.43)
 b.box(0,.498,-2.367,.51,.153,.041,0xeeb244,.71)
 b.box(0,.38,-2.363,1.43,.045,.039,0x25242a)
 if(taxi){
   b.box(0,1.572,-.12,.59,.078,.218,0x171b20)
   b.box(0,1.672,-.12,.525,.158,.154,0xfff1e1,1.15)
   for(let i=-1;i<=1;i++)b.box(i*.117,1.681,-.202,.068,.069,.019,0xd32124)
 }
 return b.build()
}

export function lightPools(scene,max){
 const g=new T.PlaneGeometry(6.3,16).rotateX(-Math.PI/2)
 const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`varying vec2 vU;
     void main(){vU=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 vU;
     void main(){
       float s=vU.y;
       float x=abs(vU.x-.5);
       float head=exp(-abs(x-.14)*9.)*s*s*(1.-smoothstep(.72,.78,s))*.49;
       float rear=exp(-abs(x-.108)*29.)*smoothstep(.8,1.,s)*.56;
       gl_FragColor=vec4(vec3(.87,.92,1.)*head+vec3(.66,.051,.01)*rear,1.);
     }`
 })
 const mesh=instances(scene,g,material,max,true)
 let index=0
 return {
   put(x,y,z,a,bus,pitch=0){
     const d=bus?3.93:4.19
     pose(mesh,index++,x+Math.sin(a)*d,y+.012-Math.sin(pitch)*d,z+Math.cos(a)*d,a,bus?1.3:1,1,bus?1.42:1,pitch)
   },
   commit(){mesh.count=index;index=0;mesh.instanceMatrix.needsUpdate=true}
 }
}
