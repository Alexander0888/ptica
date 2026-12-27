// Bake a repeating timetable of non-intersecting cars and buses along
// mapped lanes. Only track samples and departure phases ship with the game.
import {chains} from './paths.js'
import {zone} from './network.js'
import {pathToFileURL} from 'node:url'
import {alongLane} from '../src/lanes.js'
import {fixedWorld} from './fixed-world.js'
import {contains} from '../src/collision.js'
import {rng} from '../src/lib.js'
import {writeFile} from 'node:fs/promises'
import {poseOnRoad} from '../src/timetable.js'
const period=480
const abs=Math.abs,min=Math.min,max=Math.max
const round=v=>Math.round(v*100)*.01
function smooth(route,side,world){
 const n=Math.ceil(route.length),pts=[]
 for(let i=0;i<=n;i++){
    const p=alongLane(route,i/n*route.length,side,true)
    pts.push([p.x,p.height??world.level(p.x,p.z),p.z])
 }
 const result=[]
 const sample=i=>pts[route.closed?(i+n)%n:max(0,min(i,n))]
 let total=0,prev
 for(let i=0;i<=n;i++){
   const p=[0,0,0]
   for(let j=-5;j<=5;j++){
     const q=sample(i+j),k=(6-abs(j))/36
     p[0]+=q[0]*k;p[1]+=q[1]*k;p[2]+=q[2]*k
   }
   if(prev)total+=Math.hypot(p[0]-prev[0],p[2]-prev[2])
   p[1]=max(p[1],world.level(p[0],p[2]))
   prev=p;result.push([total,...p])
 }
 // A second local fairing rounds inside bends without changing straight lanes.
 for(let repeat=0;repeat<2;repeat++){
   const before=result.map(p=>p.slice())
   total=0
   for(let i=0;i<=n;i++){
      const q=result[i]
      for(const j of [1,3]){
        let x=0
        for(let d=-4;d<=4;d++)x+=before[route.closed?(i+d+n)%n:max(0,min(n,i+d))][j]*(5-abs(d))/25
        q[j]=x
      }
      if(i)total+=Math.hypot(result[i-1][1]-q[1],result[i-1][3]-q[3])
      q[0]=total
      q[2]=max(q[2],world.level(q[1],q[3]))
   }
 }
 const count=route.closed?max(1,Math.round(total/period))*period:Math.ceil(total)
 const coords=[]
 let k=0
 for(let i=0;i<=count;i++){
   const t=total*i/count
   while(k<n-1&&result[k+1][0]<t)k++
   const a=result[k],b=result[k+1],m=(t-a[0])/(b[0]-a[0]||1)
   for(let j=1;j<=3;j++)coords.push(Math.round((a[j]+m*(b[j]-a[j]))*100))
 }
 return {name:route.name,side,closed:route.closed,speed:+(10*total/count).toFixed(4),count,coords,runs:[]}
}
export async function build(){
 const {ok}=chains(),world=await fixedWorld(),tracks=[]
 for(const [i,r] of ok.entries()){
   const one=r.links.reduce((n,l)=>n+(l.one&&l.w>=5.6?l.length:0),0)/r.length
   for(const side of one>.69?[1,-1]:[1]){
     const t=smooth(r,side,world)
     let deep=0,slope=0,turn=0,arc=0,off=0,pos
     for(let j=0;j<t.count;j++){
        const p=poseOnRoad(t,j),{x,y,z}=p
        if(pos){
           slope=max(slope,abs(pos.height-p.height))
           const angle=Math.acos(Math.min(1,pos.dx*p.dx+pos.dz*p.dz))
           turn=max(turn,angle)
           if(zone(x,z)<80)arc=max(arc,angle)
        }
        pos=p
        if(zone(x,z)>90)continue
        if(!world.floor(x,z))off++
        if(world.grid.lookup(x,z).some(o=>o.lo<=p.height+1&&o.hi>p.height+1&&o.kind==='wall'&&contains(o.paths,x,z)))deep++
     }
     t.bus=side===1&&one>.71&&r.length>1000&&arc<.32
     t.priority=r.name==='Nathan Road'?4:r.score>500?3:r.score>150?2:1
     if(process.env.LOG)console.log(tracks.length,i,t.name,side,t.bus?'B':'-',deep,off,round(slope),round(turn),round(arc))
     tracks.push(t)
   }
 }
 return tracks
}
// Separating-axis test. At each 100 ms sample include the distance travelled
// over the adjacent half step and space for the rotation of each corner.
export function overlap(a,b,ba,bb,extra=.68){
 const x=a.x-b.x,z=a.z-b.z
 if(x*x+z*z>15**2||a.height-b.height>(bb?4.6:1.8)||b.height-a.height>(ba?4.6:1.8))return false
 const al=(ba?5.79:2.4)+extra,aw=(ba?1.33:1.035)+extra*.28
 const bl=(bb?5.79:2.4)+extra,bw=(bb?1.33:1.035)+extra*.28
 const c=abs(a.dx*b.dx+a.dz*b.dz),r=abs(a.dx*b.dz-a.dz*b.dx)
 return abs(x*a.dx+z*a.dz)<al+c*bl+r*bw&&abs(x*a.dz-z*a.dx)<aw+r*bl+c*bw&&
        abs(x*b.dx+z*b.dz)<bl+c*al+r*aw&&abs(x*b.dz-z*b.dx)<bw+r*al+c*aw
}
function conflicts(tracks){
 const n=tracks.length*2
 const guard=Array.from({length:n},()=>Array.from({length:n},()=>new Uint8Array(period)))
 const cells=new Map()
 for(const [i,t] of tracks.entries()){
   for(let k=0;k<t.count;k++){
     const p=poseOnRoad(t,k)
     const x=Math.floor(p.x/15),z=Math.floor(p.z/15),key=x*65536+z
     for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++){
        const previous=cells.get((x+di)*65536+z+dj)
        if(!previous)continue
        for(const q of previous){
           if((p.x-q.x)**2+(p.z-q.z)**2>15**2)continue
           const dt=(q.at-k%period+period)%period
           for(let A=0;A<=(t.bus?1:0);A++)for(let B=0;B<=q.bus;B++){
              const a=i*2+A,b=q.id*2+B
              if(guard[a][b][dt]||!overlap(p,q,A,B))continue
              guard[a][b][dt]=1
              guard[b][a][(period-dt)%period]=1
           }
        }
     }
     if(!cells.has(key))cells.set(key,[])
     cells.get(key).push({...p,at:k%period,id:i,bus:t.bus?1:0})
   }
 }
 return guard
}
function schedule(tracks){
 const guard=conflicts(tracks)
 const random=rng(3120)
 const n=tracks.length*2,blocked=Array.from({length:n},()=>new Uint8Array(period))
 const free=Array.from({length:n},()=>period)
 for(let i=0;i<n;i++)if(guard[i][i][0]||(i%2&&!tracks[i>>1].bus)){
    blocked[i].fill(1);free[i]=0
 }
 const choices=(a)=>{
   const options=[]
   for(let i=0;i<period;i++)if(!blocked[a][i])options.push(i)
   return options
 }
 function occupy(a,offset){
    for(let b=0;b<n;b++)if(free[b]){
       const gap=a>>1===b>>1?33:0
       for(let j=0;j<period;j++){
          const other=(offset+j)%period
          if(!blocked[b][other]&&(guard[a][b][j]||min(j,period-j)<gap)){blocked[b][other]=1;free[b]--}
       }
    }
 }
 // Prioritise served arterial roads, then choose an offset that leaves
 // room for the largest number of still-unserved connecting routes.
 const rank=tracks.map((t,i)=>i).sort((a,b)=>tracks[b].priority-tracks[a].priority)
 for(let round=0;round<9;round++){
    for(const i of rank){
       const t=tracks[i]
       if(round>=t.priority+4)continue
       const bus=t.bus&&(round===0||round===4)&&free[i*2+1]>0
       const a=2*i+(bus?1:0)
       if(!free[a])continue
       let best=-1e6,at=-1
       for(const offset of choices(a)){
          let weight=random()*.046
          const gap=min(...t.runs.map(([k,m])=>min(abs(offset-m),period-abs(offset-m))),period)
          if(gap<42)continue
          weight+=min(1,gap/(period/(round+1)))*.71
          for(const b of rank){
             if(i===b||!free[b*2]||tracks[b].runs.length>round)continue
             const q=b*2,check=guard[a][q]
             for(let j=0;j<period;j+=13){
                if(!blocked[q][j]&&check[(j+period-offset)%period])weight-=13/free[q]
             }
          }
          if(weight>best){best=weight;at=offset}
       }
       if(at<0)continue
       const kind=bus?(random()<.74?3:4):Math.floor(random()*3)
       t.runs.push([kind,at])
       occupy(a,at)
    }
 }
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const tracks=await build()
 schedule(tracks)
 const selected=tracks.filter(q=>q.runs.length)
 const sum=tracks.reduce((n,t)=>n+t.count*t.runs.length/period,0)
 console.log(tracks.map((q,i)=>i+'='+q.runs.map(v=>v[0]).join('')).join(' '))
 console.log('active',selected.length,'vehicles',Math.round(sum),'buses',Math.round(selected.reduce((s,q)=>s+q.count/period*q.runs.filter(([k])=>k>=3).length,0)))
 await writeFile('data/timetable.json',JSON.stringify({period,tracks:selected}))
}
