// Connect each directed lane to at most one predecessor and successor.
// This keeps density stable even after hours of flight.
export function itineraries(lines){
 const starts=new Map(),choices=[]
 for(const line of lines){
   if(!starts.has(line.first))starts.set(line.first,[])
   starts.get(line.first).push(line)
 }
 for(const a of lines){
   const from=a.parts.at(-1)
   for(const b of starts.get(a.last)||[]){
     if(a===b||a.first===b.last||a.l!==b.l)continue
     const to=b.parts[0]
     const dot=from.dx*to.dx+from.dz*to.dz
     if(dot<-.37)continue
     const score=dot+(a.name===b.name?.7:0)+.31*(a.one===b.one)-.027*Math.abs(a.w-b.w)
     choices.push({a,b,score})
   }
 }
 const next=new Map(),prev=new Set()
 for(const {a,b} of choices.sort((a,b)=>b.score-a.score)){
   if(next.has(a)||prev.has(b))continue
   next.set(a,b);prev.add(b)
 }
 const taken=new Set(),trips=[]
 for(const first of [...lines.filter(line=>!prev.has(line)),...lines]){
   if(taken.has(first))continue
   let length=0,w=0,one=0
   const parts=[]
   let entry=first
   while(entry&&!taken.has(entry)){
     taken.add(entry)
     for(const p of entry.parts)parts.push({...p,at:length+p.at,one:entry.one,w:entry.w,id:entry.id,rev:entry.rev})
     w+=entry.w*entry.length
     one+=entry.one*entry.length
     length+=entry.length
     entry=next.get(entry)
   }
   if(length<28)continue
   const closed=entry===first||first.first===first.last
   const route={name:first.name,parts,length,w:w/length,one:one/length>.68,closed,l:first.l}
   laneWidths(route)
   trips.push(route)
 }
 return trips
}
function laneWidth(p){
 const n=Math.max(1,Math.round(p.w/3.2))
 if(p.grade)return Math.min(1.53,Math.max(0,(p.w-2.86)*.5))
 return p.one?p.w*.5*(1-1/n):Math.max(1.08,p.w*.5*(1-1/Math.max(n,2)))
}
// Join a widening carriageway from its existing lane. Limit the lateral
// displacement to 14 cm per metre and anticipate merges before they start.
export function laneWidths({parts,closed}){
 for(const p of parts)p.offset=laneWidth(p)
 for(const backwards of [false,true]){
   let prev=Infinity
   for(let i=0;i<parts.length*(closed?2:1);i++){
     const j=i%parts.length,p=parts[backwards?parts.length-1-j:j]
     const width=Math.min(p.offset,prev)
     p[backwards?'finish':'start']=width
     prev=Math.min(p.offset,width+.14*p.d)
   }
 }
}
function sample(route,at,side){
 const {length,parts,closed}=route
 if(closed)at=(at%length+length)%length
 let lo=0,hi=parts.length
 while(lo+1<hi){
   const k=(lo+hi)>>1
   if(parts[k].at>at)hi=k
   else lo=k
 }
 const q=parts[lo]
 const t=at-q.at
 const width=q.offset===undefined?laneWidth(q):Math.min(q.offset,q.start+Math.max(t,0)*.14,q.finish+Math.max(q.d-t,0)*.14)
 const d=q.one?side*width:width
 let y
 if(q.grade){
   const n=q.grade.length-1,k=Math.max(0,Math.min(n,t/q.d*n))
   const i=Math.min(n-1,Math.floor(k))
   y=q.grade[i]+(q.grade[i+1]-q.grade[i])*(k-i)
 }
 return [q.x+q.dx*t+q.dz*d,q.z+q.dz*t-q.dx*d,y]
}
export function alongLane(route,at,side,bus){
 const delta=bus?4.2:2.65
 const [ax,az,ay]=sample(route,at-delta,side)
 const [bx,bz,by]=sample(route,at+delta,side)
 const [x,z,y]=sample(route,at,side)
 const d=Math.hypot(bx-ax,bz-az)||1
 const height=y===undefined?undefined:y*.4+.3*((ay??y)+(by??y))
 const tilt=y===undefined?undefined:-Math.atan2((by??y)-(ay??y),d)
 return {x:x*.40+.3*(ax+bx),z:z*.40+.3*(az+bz),dx:(bx-ax)/d,dz:(bz-az)/d,height,tilt}
}
export function makeConvoys(lines,r,lists){
 const trips=itineraries(lines)
 for(const trip of trips){
   const dense=trip.w>5.9&&trip.length>70,lanes=trip.one&&dense?2:1
   for(let i=0;i<lanes;i++){
     const gap=(dense?49:61)/Math.min(1,1.25/lanes)
     const count=Math.floor(trip.length/gap+r())
     const speed=7.3+r()*2.2+i*3.25+Math.min(2.4,.16*trip.w)
     const offset=r()
     for(let j=0;j<count;j++){
       const bus=dense&&i===0&&r()<.245
       const index=bus?(r()<.58?3:4):Math.floor(r()*3)
       const at=(j+offset+(r()-.5)*.38)*trip.length/count
       lists[index].push({route:trip,t:(at+trip.length)%trip.length,speed,side:lanes===1?(trip.one?0:1):(i===0?1:-1)})
     }
   }
 }
 return trips
}
