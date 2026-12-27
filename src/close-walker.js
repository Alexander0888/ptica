import * as T from 'three'
import {model} from './parts.js'
import {rig} from './people.js'
import {TAU} from './lib.js'

// Rings run from bottom to top. A profile gives us a jaw, collar, shoulder,
// waist and cuffs without sending the close-up mesh to the entire district.
function profile(rings,n=12){
 const xyz=[],idx=[]
 for(let j=0;j<rings.length;j++){
   const [y,w,d,z=0,x=0]=rings[j]
   for(let i=0;i<n;i++){
     const a=TAU*i/n
     xyz.push(x+w*Math.sin(a),y,z+d*Math.cos(a))
     if(!j)continue
     const u=j*n+i,v=j*n+(i+1)%n
     idx.push(u-n,v-n,u,v-n,v,u)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setIndex(idx)
 g.computeVertexNormals()
 return g
}
const sphere=new T.SphereGeometry(.5,10,7)
const small=new T.SphereGeometry(.5,7,5)
const glasses=new T.TorusGeometry(.023,.0028,4,14)
const face=profile([
  [1.508,.011,.012,.063],[1.526,.056,.061,.042],[1.556,.082,.08,.03],
  [1.602,.097,.103,.014],[1.643,.098,.107,.009],[1.684,.097,.106,.005],
  [1.729,.083,.087],[1.756,.045,.055],[1.763,.001,.001]
],18)

export function closeWalker(col,id){
 const b=model(),skeleton=[]
 const skin=[0xb07d62,0xc28b6c,0xd79f79,0xb58065][id]
 const hair=[0x231e22,0x201b1e,0x312522,0x211c1c][id]
 const jeans=[0x394451,0x292b39,0x28334a,0x45434b][id]
 const jacket=id===0||id===2
 const dark=0x161923,laces=id===1||id===3?0x484242:0xc7bbb4
 const blob=(...v)=>b.part(small,...v)
 const joint=(...v)=>b.part(sphere,...v)
 const section=(shape,x,color,g=.25)=>b.part(shape,x,0,0,1,1,1,color,g)
 const neck=profile([[1.374,.066,.054],[1.464,.059,.057,.003],[1.58,.057,.06,.013]])
 section(neck,0,skin)
 section(face,0,skin,.4)
 joint(0,1.699,-.016,.222,.176,.242,hair,.15)
 joint(0,1.638,-.062,.204,.201,.158,hair,.15)
 if(!jacket){
    joint(0,1.506,-.098,.233,.318,.144,hair,.16)
    if(id===1)joint(0,1.736,-.127,.123,.124,.116,hair,.16)
 }else if(id===0){
    joint(0,1.738,-.005,.231,.132,.265,0x182333,.19)
    joint(0,1.703,.116,.213,.02,.146,0x1f2c48,.17,0,.12)
 }else joint(-.029,1.712,.064,.141,.079,.101,hair,.19,0,0,.24)
 for(const s of [-1,1]){
    blob(.099*s,1.60,.001,.028,.056,.033,skin,.32)
    blob(.089*s,1.657,.012,.047,.122,.127,hair,.16)
    if(!jacket)joint(s*.086,1.544,-.033,.055,.259,.122,hair,.17,0,-.12,s*.093)
    blob(.039*s,1.626,.107,.032,.008,.011,0x3d302f,.28)
    blob(.037*s,1.648,.108,.039,.006,.009,hair,.21,0,0,-s*.089)
    if(id===2){
       b.part(glasses,.036*s,1.625,.123,1.24,.83,1,0x252329,.31)
       b.box(.083*s,1.629,.059,.004,.005,.129,dark,.24,-s*.235)
    }
 }
 if(id===2)b.box(0,1.629,.122,.018,.004,.006,dark,.29)
 blob(0,1.599,.115,.029,.054,.024,skin,.34,0,-.18)
 blob(0,1.566,.109,.048,.007,.007,0x763f38,.26)
 const waist=jacket?.208:.187
 const coat=profile([
   [.856,.175,.105],[.861,waist,.154],[.93,waist+.008,.148],[1.00,waist,.126],
   [1.13,waist-.019,.107],[1.28,.20,.134,.012],[1.38,.224,.12],
   [1.418,.18,.10],[1.457,.083,.073],[1.468,.059,.064]
 ])
 section(coat,0,col,.243)
 joint(0,.897,0,.378,.22,.263,jeans,.17)
 if(id===0||id===3){
   b.box(0,1.22,.13,.008,.413,.008,0x716263,.24)
   for(let k=0;k<3;k++)blob(0,1.12+.101*k,.131,.009,.009,.011,0xa99a82,.29)
 }
 if(jacket){
   joint(0,1.208,-.159,.39,.47,.207,dark,.23)
   joint(0,1.118,-.244,.316,.264,.095,0x3a3c45,.24)
   b.box(0,1.146,-.29,.214,.009,.011,0x74757a,.17)
   b.box(.064,1.121,-.294,.012,.044,.014,0x8c8986,.34)
 }
 const leg=profile([
   [.092,.071,.079],[.149,.079,.081],[.28,.075,.073],[.419,.082,.083,.003],
   [.492,.087,.092,.009],[.53,.083,.09,.009],[.69,.096,.112],[.896,.105,.124],[.93,.098,.109]
 ])
 const sleeve=profile([
   [jacket?.903:1.173,.051,.055,jacket?.057:.006],
   [jacket?1.036:1.218,.057,.063,jacket?.024:0],[1.21,.069,.072],
   [1.333,.075,.087],[1.388,.061,.063],[1.401,.045,.052],[1.406,.004,.018]
 ])
 for(const s of [-1,1]){
   if(jacket){
      joint(s*.154,1.304,.078,.055,.332,.081,dark,.20,0,.136,s*.14)
      b.box(.155*s,1.223,.118,.042,.022,.013,0x515561,.22)
   }
   const start=b.vertexCount()
   section(leg,s*.099,jeans,.18)
   joint(.099*s,.075,.038,.149,.117,.267,laces,.24)
   joint(.099*s,.044,.054,.155,.048,.284,0x898787,.2)
   const arm=b.vertexCount()
   section(sleeve,s*.212,col,.243)
   if(!jacket)joint(s*.234,1.044,.029,.10,.342,.102,skin,.31,0,-.18)
   joint(.236*s,.845,.063,.063,.153,.094,skin,.36)
   blob(.217*s,.846,.104,.028,.07,.039,skin,.29,0,-.26)
   if(id===3&&s===1){
      b.box(.26,.623,.077,.104,.264,.31,0x9b6e4d,.24)
      for(const dz of [-.041,.041])b.box(.26,.795,.085+dz,.014,.114,.014,0x664533,.18)
   }
   skeleton.push([start,arm,s],[arm,b.vertexCount(),2*s])
 }
 return rig(b,skeleton)
}
