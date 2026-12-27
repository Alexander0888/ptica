import {model,propMaterial,batch} from './parts.js'

// Surveyed walkways have an accurate top mesh, a thin vertical fascia
// and no underside. Put the concrete and the flight volume in the same
// local frame, preserving the navigable space between the supports.
const stretches=[
 [121,622.6,134,633.2,3.77,4.27],
 [134,633.2,161,658.5,4.27,4.78],
 [161,658.5,313.9,646.93,4.78,4.78],
 [313.9,646.93,387,561.3,4.78,4.78],
 [306.8,622.3,308.6,646.1,4.78,4.78]
]
export const upperWalks=[
 {id:3809,y:4.81,points:[[164,658.14],[207,654.87],[267,650.32],[313.8,646.75],[320.5,645.82],[373.1,584.22]]},
 {id:9421,y:9.05,points:[[-98,646.74],[-131,649.13],[-144,649.4],[-153,650.13],[-165,651.63],[-209,654.87],[-215.7,653.56],[-219.5,648.45],[-232.78,604.4]]}
]
export function promenadeData(ids){
 const solids=[],slabs=[],columns=[],lamps=[],dots=[]
 if(!ids.has(3809))return {solids,slabs,columns,lamps,dots}
 for(const [line,[x,z,a,b,first,last]] of stretches.entries()){
   const dx=a-x,dz=b-z,d=Math.hypot(dx,dz),ux=dx/d,uz=dz/d
   const angle=Math.atan2(ux,uz)
   const pt=(t,r)=>[x+t*ux-r*uz,z+t*uz+r*ux]
   const rect=(t,h,r,w,lo,hi)=>{
     const outline=[pt(t-h,r-w),pt(t-h,r+w),pt(t+h,r+w),pt(t+h,r-w)]
     solids.push([[outline.flat()],lo,hi,'pier'])
   }
   const span=(t,y,r)=>{const [x,z]=pt(t,r);return [x,y,z,angle]}
   const n=Math.ceil(d/12.9),step=d/n
   for(let i=0;i<n;i++){
     const t=(i+.5)*step,rise=(last-first)/n,y=first+(i+.5)*rise
     const width=line===4?4.38:9.95
     slabs.push([...span(t,y-.55,0),width,1.10,step+.1,-Math.atan2(rise,step)])
     rect(t,step*.5,0,width*.5,y-1.1,y)
     if(line===4&&i===0)continue
     for(const r of [-1,1]){
        const v=r*width*.33
        columns.push([...span(t,y-1.04,v)])
        rect(t,.56,v,.56,-.44,y-.97)
     }
     if(line===2||line===3){
        const [x,z]=pt(t,-4.95)
        lamps.push([x,4.81,z,angle])
        dots.push([x,7.93,z,1,.738,.416,.36])
     }
   }
 }
 return {solids,slabs,columns,lamps,dots}
}

export function promenade(scene,items,time,lights){
 const {slabs,columns,lamps,dots}=items
 if(!slabs.length)return
 const mat=propMaterial(time)
 const slab=model(),pile=model(),lamp=model()
 slab.box(0,0,0,1,1,1,0x585862)
 slab.box(0,-.42,0,1.02,.12,1,0x313341)
 slab.box(0,.25,0,1.03,.11,1,0x968575)
 pile.pole(0,-2.11,0,1.08,4.25,1.08,0x666574)
 pile.pole(0,-.28,0,1.58,.61,1.58,0x7a7477)
 pile.pole(0,-2.91,0,1.12,1.84,1.12,0x323643)
 lamp.pole(0,.20,0,.24,.40,.24,0x5b5f69)
 lamp.pole(0,1.56,0,.10,3.13,.10,0x8b827b,.16)
 lamp.pole(0,3.01,0,.34,.065,.34,0x9a9283)
 lamp.pole(0,3.12,0,.25,.195,.25,0xffca82,1.32)
 lamp.pole(0,3.25,0,.48,.09,.48,0x5a5651)
 batch(scene,slab.build(),mat,slabs)
 batch(scene,pile.build(),mat,columns)
 batch(scene,lamp.build(),mat,lamps)
 lights(scene,dots)
}

export function quayFittings(scene,posts,railings){
 const mat=propMaterial({value:0})
 const light=model(),section=model()
 light.pole(0,.137,0,.32,.32,.32,0x5f5d58)
 light.pole(0,1.71,0,.105,3.39,.105,0x7a7a81)
 light.pole(0,3.216,0,.32,.055,.32,0x44424a)
 light.pole(0,3.396,0,.235,.31,.235,0xffd899,1.28)
 light.pole(0,3.585,0,.49,.084,.49,0x4b4b55)
 light.pole(0,3.64,0,.29,.07,.29,0x44434c)
 section.box(0,.067,0,1,.15,.33,0x797777)
 section.box(0,1.17,0,1,.073,.115,0xa6a19f,.35)
 for(const y of [.31,.52,.73,.94])section.box(0,y,0,1,.026,.035,0x787476,.16)
 section.box(-.49,.61,0,.037,1.16,.076,0x65636a,.23)
 batch(scene,light.build(),mat,posts,460)
 batch(scene,section.build(),mat,railings,440)
}
