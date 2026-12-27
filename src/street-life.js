import {roadSpace,clearsDeck} from './roadspace.js'
import {foliage} from './foliage.js'
import {palmSite,planting} from './botany.js'
import * as T from 'three'
import {model,batch,propMaterial,pose,instances} from './parts.js'
import {rng,TAU} from './lib.js'
import {contains} from './collision.js'
import {along,lights} from './ground.js'
import {markings} from './markings.js'
import {busStops} from './stops.js'
import {haiphongWalls} from './bridges.js'

export function streetLife(scene,s,bridges,world,time,shadows=[]){
 const r=rng(317)
 const structural=propMaterial(time)
 const pillar=model()
 pillar.pole(0,0,0,1,1,1,0x777378)
 batch(scene,pillar.build(),structural,bridges.piers)
 const deck=model()
 deck.box(0,-.4,0,1,.8,1,0x48434b)
 for(const n of [-1,1]){
   deck.box(n*.48,.42,0,.035,.85,1,0x95877a)
   deck.box(n*.48,1.0,0,.037,.12,1,0xd3c3ad)
   deck.box(n*.46,.02,0,.018,.035,1,0xdea453,.85)
 }
 deck.box(0,.01,0,.015,.022,.65,0xe8dcce)
 const walk=model()
 walk.box(0,-.155,0,1,.31,1,0x7b5b43,.24)
 for(const n of [-1,1]){
   walk.box(n*.46,1,0,.048,.084,1,0xb58354,.37)
   walk.box(n*.46,.52,0,.034,.065,1,0x8a5736,.29)
   for(const j of [-.43,0,.43])walk.box(n*.46,.492,j,.043,1.025,.035,0x623724,.34)
   walk.box(n*.425,.008,0,.018,.026,1,0xffbc67,.81)
 }
 for(const garden of [true,false]){
   const rows=bridges.sections.filter(row=>row[7]===garden).map(([x,y,z,a,w,len,pitch])=>[x,y,z,a,w,1,len+.105,pitch])
   batch(scene,(garden?walk:deck).build(),structural,rows,400)
 }

 const lamp=model()
 lamp.pole(0,2.88,0,.11,5.76,.11,0x8f9396)
 lamp.pole(0,.6,0,.19,1.2,.19,0x5a6061)
 lamp.box(.43,5.73,0,.92,.07,.084,0x79777e)
 lamp.box(.85,5.73,0,.55,.12,.28,0x938684)
 lamp.box(.85,5.65,0,.51,.08,.24,0xffdeac,2)
 const lamps=[],planters=[],trees=[],curbs=[],points=[]
 const offRoad=roadSpace(s),level=world.level,room=clearsDeck(s)
 const {signals,arrows,dashes}=markings(scene,s,level,offRoad)
 const clear=(x,z)=>offRoad(x,z,.27)&&!world.grid.lookup(x,z).some(o=>o.lo<level(x,z)+6.5&&contains(o.paths,x,z))
 const streetGrid=new Set()
 const gridKey=(x,z)=>Math.round(x/3)*65536+Math.round(z/3)
 for(const [p,w,l,k,name] of s.roads){
   if(Math.abs(p[0])>920||Math.abs(p[1])>980||l>0||w<3.39)continue
   along(p,2,(x,z,dx,dz)=>{
     for(let i=-w/2-1;i<=w/2+1;i+=2)streetGrid.add(gridKey(x+dz*i,z-dx*i))
   })
   along(p,w>=7?23:33,(x,z,dx,dz)=>{
     let sign=r()<.5?-1:1
     if(name==='Nathan Road')sign=1
     const d=(w*.5+.75)*sign
     const u=x+dz*d,v=z-dx*d,a=Math.atan2(dx,dz)+(sign>0?Math.PI:0)
     if(clear(u,v)){
       lamps.push([u,level(u,v)-.08,v,a])
       points.push([u+.85*Math.cos(a),level(u,v)+5.57,v-.85*Math.sin(a),1.,.68,.39,.58])
     }
     if(w>=5&&r()<.48&&clear(x-d*dz,z+d*dx)&&room([x-d*dz,level(x-d*dz,z+d*dx),z+d*dx,0,1.01])){
       trees.push([x-d*dz,level(x-d*dz,z+d*dx)-.03,z+d*dx,r()*TAU,.69+r()*.32])
       planters.push([x-d*dz,level(x-d*dz,z+d*dx)-.03,z+d*dx,a])
     }
   })
   if((w>=5.5||name==='Haiphong Road')&&name){
     for(let i=2;i<p.length;i+=2){
       const dx=p[i]-p[i-2],dz=p[i+1]-p[i-1],length=Math.hypot(dx,dz)
       if(length<3)continue
       const a=Math.atan2(dx,dz)
       for(const sign of [-1,1]){
         const offset=sign*(w/2-.24)/length
         const count=Math.max(1,Math.ceil(length/4))
         let x0=p[i-2]+dz*offset,z0=p[i-1]-dx*offset,h0=level(x0,z0)
         for(let j=0;j<count;j++){
           const x1=x0+dx/count,z1=z0+dz/count,h1=level(x1,z1)
           const d=length/count,dy=h1-h0
           if(offRoad((x0+x1)*.5,(z0+z1)*.5,.1,dx/length,dz/length))
             curbs.push([(x0+x1)*.5,(h0+h1)*.5+.024,(z0+z1)*.5,a,1,1,Math.hypot(d,dy)+.015,-Math.atan2(dy,d)])
           x0=x1;z0=z1;h0=h1
         }
       }
     }
   }
 }
 const pedestrian=roadSpace(s,true)
 const streetCount=trees.length
 const surveyed=s.canopy?.bounds||[]
 for(const paths of s.greens){
   const p=paths[0]
   if(Math.abs(p[0])>1120||Math.abs(p[1])>1100)continue
   const xs=p.filter((_,i)=>i%2===0),zs=p.filter((_,i)=>i%2)
   const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
   for(let n=0;n<(x1-x0)*(z1-z0)/58;n++){
     const x=x0+r()*(x1-x0),z=z0+r()*(z1-z0)
     if(!contains(paths,x,z)||!clear(x,z)||streetGrid.has(gridKey(x,z))||s.ponds.some(q=>contains(q,x,z)))continue
     const rotation=r()*TAU,scale=.60+r()*.86
     if(!pedestrian(x,z,1.14))continue
     if(surveyed.some(([a,b,u,v])=>x>=a&&x<=u&&z>=b&&z<=v))continue
     const row=[x,level(x,z)-.24,z,rotation,scale]
     if(room(row))trees.push(row)
   }
 }
 const planter=model()
 planter.box(0,.15,0,1.28,.3,2.44,0xa69b88)
 planter.box(0,.311,0,1.12,.032,2.25,0x392e24)
 for(const sign of [-1,1]){
   planter.box(0,.41,sign*.78,1.04,.24,.67,0x315637)
   planter.box(0,.14,sign*1.224,.56,.098,.022,0xffcb45,.46)
 }
 batch(scene,planter.build(),structural,planters,260)
 let measured=0
 for(const [x,z,height,radius] of s.canopy?.samples||[]){
    if(!clear(x,z)||!pedestrian(x,z,1.14))continue
    if(s.surface?.pools?.some(({paths})=>contains(paths,x,z)))continue
    const w=radius/3.92
    const row=[x,level(x,z)-.22,z,r()*TAU,w,(height+.22)/10.28,w]
    if(!room(row))continue
    trees.push(row)
    measured++
 }
 const garden=trees.slice(streetCount)
 foliage(scene,trees.slice(0,streetCount).concat(garden.filter(([x,,z,,,sy],i)=>!palmSite(x,z,i,sy))),time)
 const plants=planting(scene,s,garden,time,level,shadows)
 const casing=model(),under=[]
 casing.box(0,0,0,1.69,.137,.25,0x574b45,.05)
 casing.box(0,-.077,0,1.58,.029,.181,0xffdfa8,1.36)
 for(const x of [-216,-210.7,-205.4])for(const side of [-1,1]){
    const z=94.7-.0607*(x+197.1)+side*2.7,y=9.95-side*.086
    under.push([x+side*.72,y,z,.06])
    points.push([x+side*.72,y-.098,z,1,.8,.46,.363])
 }
 batch(scene,casing.build(),structural,under)
 const abutment=model()
 abutment.box(0,-3.28,0,18.07,6.56,.45,0x626063)
 for(let i=-4;i<=4;i++){
    abutment.box(i*2,-2.79,0,1.962,4.87,.483,i%2?0x898386:0x8f8989)
    abutment.box(i*2,-1.278,0,1.962,.254,.493,0x49526a)
    abutment.box(i*2,-1.463,0,1.962,.083,.493,0xc08a40,.21)
    abutment.box(i*2,-3.873,0,1.962,.064,.507,0xb7aba0)
 }
 abutment.box(0,-.318,0,18.07,.617,.657,0x4a4548)
 batch(scene,abutment.build(),structural,haiphongWalls.map(([x,z,h])=>[x,h,z,.06064]))
 const stops=busStops(scene,s,time,level,clear,lamps,trees,points,shadows)
 shadows.push(...trees)
 lights(scene,points)
 batch(scene,lamp.build(),structural,lamps,570)
 const line=model()
 line.box(0,.01,0,.12,.028,1,0xba8c29,.18)
 line.box(.21,.01,0,.094,.028,1,0xba8c29,.18)
 batch(scene,line.build(),structural,curbs,600)
 const stripes=[],borders=[]
 for(const [id,rows] of Object.entries(s.trafficGrades||{})){
    const [p,w]=s.roads[id]
    let distance=0
    for(let i=0;i<rows.length;i++){
       const x=p[i*2],z=p[i*2+1],dx=p[i*2+2]-x,dz=p[i*2+3]-z
       const levels=rows[i],n=levels.length-1,d=Math.hypot(dx,dz),length=d/n,a=Math.atan2(dx,dz)
       const ux=dx/d,uz=dz/d
       for(let j=0;j<n;j++){
          const from=levels[j],to=levels[j+1],rise=to-from
          const u=x+dx*(j+.5)/n,v=z+dz*(j+.5)/n
          const tilt=-Math.atan2(rise,length),y=(from+to)*.5+.076
          distance+=length
          const clearance=y-level(u,v)
          if(!s.roads[id][2]&&clearance<.14)continue
          if(distance%6<2.35)stripes.push([u,y,v,a,.14,1,Math.hypot(length,rise),tilt])
          for(const side of [-1,1]){
             const r=(w*.5-.3)*side
             borders.push([u+uz*r,y,v-ux*r,a,.12,1,Math.hypot(length,rise)+.08,tilt])
          }
       }
    }
 }
 const dash=model(),border=model(),ramp=model()
 ramp.box(0,-.68,0,1,1.36,1,0x55525b,.22)
 batch(scene,ramp.build(),structural,bridges.ramps)
 dash.box(0,0,0,1,.019,1,0xbfb9b0,.19)
 border.box(0,0,0,1,.019,1,0xbc9047,.13)
 batch(scene,dash.build(),structural,stripes)
 batch(scene,border.build(),structural,borders)
 const sig=model()
 sig.pole(0,1.59,0,.13,3.18,.13,0x64626b)
 sig.box(0,3,0,.39,.98,.30,0x1c2026)
 for(let i=-1;i<=1;i++)sig.part('leaf',0,3+i*.3,-.16,.23,.22,.1,i===-1?0x38ffab:0x3b3331,i===-1?1.5:0)
 batch(scene,sig.build(),structural,signals)
 return {trees:trees.length,streetTrees:streetCount,measured,lamps:lamps.length,arrows,dashes,signals:signals.length,...plants,...stops}
}
