import fs from 'node:fs/promises'
import {geometryOf,probe} from './geometry.js'
import {makeWorld,contains} from '../src/collision.js'
import {roadSpace} from '../src/roadspace.js'
import {rng} from '../src/lib.js'

const read=async name=>JSON.parse(await fs.readFile('public/'+name+'.json','utf8'))
const [district,s,surface,models]=await Promise.all(['district','streets','surface','models'].map(read))
s.surface=surface
const world=makeWorld(district,s)
const byId=new Map(district.buildings.map(row=>[row[6],row]))
const clear=roadSpace(s)
const skip=/Museum|Cultural|Church|School|Chapel|Cathedral|College|Pier|Terminal|Park|Library|Hotel|Police|Auditoria|Monument|Hospital|Clock Tower|Gallery|Mosque|K11|The Peninsula|Heritage|Pacific Club|Y\.M\.C\.A/i
const fronts={stores:[],boards:[],bases:[]}

const round=v=>Math.round(v*10000)/10000
// Cast a small grid of rays at the visible skin. Reject windows into an
// arcade, corners, setbacks and projections that would detach the new panel.
function fit(hit,x,y,z,nx,nz,w,h){
 const start=3.4
 const sample=(u,v)=>hit(x+nz*u+nx*start,y+v,z-nx*u+nz*start,-nx,0,-nz,6.1)
 const mid=sample(0,0)
 if(!mid||Math.abs(mid.face.normal.y)>.09||Math.abs(mid.distance-start)>1.75)return null
 const distance=start-mid.distance
 let nearest=distance,furthest=distance
 for(const u of [-.49,-.25,0,.25,.49])for(const v of [-.444,.04,.447]){
    const q=sample(w*u,h*v)
    if(!q||Math.abs(q.face.normal.y)>.15||Math.abs(q.face.normal.x*nx+q.face.normal.z*nz)<.985)return null
    const d=start-q.distance
    nearest=Math.max(nearest,d);furthest=Math.min(furthest,d)
    if(nearest-furthest>.26)return null
 }
 const cx=x+nx*(nearest+.086),cz=z+nz*(nearest+.086)
 if(Math.abs(world.level(cx+nz*w*.48,cz-nx*w*.48)-world.level(cx-nz*w*.48,cz+nx*w*.48))>.66)return null
 return [cx,y,cz,nx,nz,w,h].map(round)
}
for(const entry of models){
 const rows=entry.replace.map(id=>byId.get(id)).filter(Boolean)
 if(!rows.length)continue
 const geometry=await geometryOf(entry)
 const minY=geometry.boundingBox.min.y
 const grade=world.floor(entry.center[0],entry.center[2])
 // A handful of survey files start one storey above street level. The CSDI
 // podium supplies the missing footprint, only where it touches the ground.
 // Never extend an elevated tower/annex or a pier down through open air.
 if(grade>0&&minY-grade>.16&&minY-grade<4.22){
   for(const row of rows){
     const [paths,b,h,k,name,,id]=row
     if(b>grade+1.3||minY<=b-.12||!contains(paths,entry.center[0],entry.center[2]))continue
     if(minY-grade>1.35&&k!=='Podium')continue
     if(/Pier|Terminal|Footbridge|Canopy|Shelter/i.test(name))continue
     fronts.bases.push([paths,Math.min(1,b),round(Math.min(h,minY+.055)),'Podium',name,1,id])
   }
 }
 if(entry.top<8)continue
 if(!rows.length||rows.some(b=>skip.test(b[4])))continue
 let hit
 for(const [paths,base,top,,,,id] of rows){
    if(base>16||top<9)continue
    const r=rng(id+211),p=paths[0]
    for(let j=0;j<p.length;j+=2){
       const ax=p[j],az=p[j+1],dx=p[(j+2)%p.length]-ax,dz=p[(j+3)%p.length]-az
       const len=Math.hypot(dx,dz)
       if(len<4.9)continue
       const sign=contains(paths,ax+dx*.5+dz*.14/len,az+dz*.5-dx*.14/len)?-1:1
       const nx=sign*dz/len,nz=-sign*dx/len
       const count=Math.max(1,Math.round(len/8.6)),width=len/count
       let board=false
       for(let i=0;i<count;i++){
         const x=ax+dx*(i+.5)/count,z=az+dz*(i+.5)/count
         const floor=world.level(x,z)
         if(floor+5>top||floor<base-3.2)continue
         if(![3,6,9,12,15,18].some(d=>!clear(x+d*nx,z+d*nz)))continue
         const blocked=[1.35,3.8,6.2].some(d=>{
           const u=x+d*nx,v=z+d*nz
           return world.grid.lookup(u,v).some(b=>b.lo<floor+5&&b.hi>floor+1&&contains(b.paths,u,v))
         })
         if(blocked)continue
         hit??=probe(geometry)
         if(r()>.2){
           for(const scale of [.95,.75,.55]){
             if(width*scale<3.65)break
             const slot=fit(hit,x,floor+2.49,z,nx,nz,width*scale,3.19)
             if(!slot)continue
             slot[1]=round(floor)
             fronts.stores.push([...slot,id])
             break
           }
         }
         if(board||r()<.25)continue
         const animated=len>14&&top>floor+16&&r()>.5
         for(const ratio of [1,.76,.55]){
            const w=Math.min(animated?17:9.3,len*.82,width*(animated?1.7:1))*ratio
            if(w<3.6)break
            const h=w*(animated?.53:.32)
            const y=floor+(animated?11.25:4.85)+h*.5
            if(y+h*.55>top-.15)continue
            const slot=fit(hit,x,y,z,nx,nz,w,h)
            if(!slot)continue
            fronts.boards.push([...slot,id,+animated])
            board=true;break
         }
       }
    }
 }
}
await fs.writeFile('public/frontage.json',JSON.stringify(fronts))
console.log('Surveyed facade sites',fronts.stores.length,'shops,',fronts.boards.length,'signs,',fronts.bases.length,'foundations')
