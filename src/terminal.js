import {model,propMaterial,batch} from './parts.js'

export function terminalEdge(x,z){
 const v=x+730.7,w=z-445.2
 const t=v*.97898-w*.20377,d=v*.20377+w*.97898
 return t>=-6&&t<395&&d>-8&&d<82&&(d<3||d>71||t<3)
}
export function terminal(scene,streets,time,lights){
 const area=streets.land.find(q=>q[0].includes(-730.7))
 if(!area)return []
 const solids=[]
 const p=area[0]
 const beams=[],fenders=[],lightsAt=[],columns=[],stairs=[],caps=[],posts=[]
 const wall=model(),pile=model(),rubber=model(),step=model(),post=model(),lamp=model()
 const mat=propMaterial(time)
 // Local X is the length of one section and local Z faces the harbour.
 wall.box(0,2.47,0,1,3.37,1.48,0x585258)
 wall.box(0,1.03,.51,1,.88,.6,0x35363b)
 wall.box(0,3.34,.66,1,.43,.66,0x787372)
 wall.box(0,4.11,.36,1,.21,1.12,0xb6aca1)
 wall.box(0,1.13,.82,1,.066,.04,0x292c33)
 pile.pole(0,1.43,0,1.38,4.23,1.38,0x626164)
 pile.pole(0,.42,0,1.405,1.88,1.405,0x35393a)
 pile.box(0,3.39,0,2.82,.67,1.46,0x767475)
 rubber.box(0,2.1,.45,1.78,2.98,.51,0x28272a)
 for(const s of [-1,1])rubber.box(.52*s,2.1,.78,.42,3.14,.31,0x15171d)
 rubber.box(0,3.79,.65,1.69,.198,.37,0xcf9c46,.25)
 for(const s of [-1,1]){
    step.pole(s*.298,2.29,0,.068,4.61,.068,0xc6a449,.33)
    step.box(s*.298,4.56,-.32,.08,.08,.69,0xe5aa3c,.43)
 }
 for(let i=0;i<12;i++)step.box(0,.54+i*.326,0,.62,.045,.062,0xa69568,.25)
 post.pole(0,.069,0,.67,.14,.62,0x24252e)
 post.pole(0,.26,0,.335,.37,.335,0x93682d)
 post.pole(0,.49,0,.55,.14,.54,0xe3a442,.48)
 lamp.pole(0,1.61,0,.088,3.22,.088,0x696560)
 lamp.pole(0,3.21,0,.31,.25,.31,0xf7d398,1.53)
 lamp.pole(0,3.38,0,.45,.08,.45,0x42424b)
 for(let j=0;j<p.length;j+=2){
    const x=p[j],z=p[j+1],dx=p[(j+2)%p.length]-x,dz=p[(j+3)%p.length]-z
    const len=Math.hypot(dx,dz)
    if(!terminalEdge(x+dx*.5,z+dz*.5))continue
    const a=Math.atan2(-dz,dx)
    const spot=(t,h,r)=>[x+dx*t-dz*r/len,h,z+dz*t+dx*r/len,a]
    const rim=[spot(0,0,-.31),spot(0,0,1.49),spot(1,0,1.49),spot(1,0,-.31)]
    solids.push([[rim.flatMap(q=>[q[0],q[2]])],-.5,4.21,'pier'])
    beams.push([...spot(.5,0,.47),len+.34,1,1])
    if(len<5)continue
    const n=Math.max(1,Math.round(len/8.55))
    for(let i=0;i<n;i++){
       const t=(i+.5)/n
       columns.push(spot(t,0,.85))
       fenders.push(spot(t,0,1.11))
       if(i%2===0)caps.push(spot(t,4.21,.35))
       if(i%4===1)stairs.push(spot(t+.33/n,0,1.55))
       if(i%3===0){
          const q=spot(t-.3/n,4.11,-1.6)
          posts.push(q)
          lightsAt.push([q[0],7.38,q[2],1,.71,.39,.56])
       }
    }
 }
 for(const [m,rows] of [[wall,beams],[pile,columns],[rubber,fenders],[step,stairs],[post,caps],[lamp,posts]])batch(scene,m.build(),mat,rows)
 lights(scene,lightsAt)
 return solids
}
