// Pair the two directions of each mapped path. At a fork prefer the
// straight continuation. Return along the other side at a dead end.
export function walkingCircuits(walks){
 const starts=new Map(),used=new Set(),tracks=[]
 for(const w of walks){
    if(w.l||Math.abs(w.parts[0].x)>760||Math.abs(w.parts[0].z)>755)continue
    if(!starts.has(w.first))starts.set(w.first,[])
    starts.get(w.first).push(w)
 }
 const byId=new Map(walks.map(w=>[w.id*2+w.rev,w]))
 function extend(first){
    const links=[]
    let tail=first
    while(tail){
       const a=tail.parts.at(-1)
       let best=-.37,next
       for(const b of starts.get(tail.last)||[]){
          if(used.has(b.id)||b.last===tail.first)continue
          const h=b.parts[0],score=a.dx*h.dx+a.dz*h.dz-.069*Math.abs(tail.w-b.w)
          if(score>best){next=b;best=score}
       }
       if(!next)break
       used.add(next.id)
       links.push(next)
       tail=next
       if(tail.last===first.first)break
    }
    return links
 }
 const reverse=w=>byId.get(2*w.id+1-w.rev)
 for(const head of walks.filter(q=>q.rev===0&&!q.l).sort((a,b)=>b.length-a.length)){
    if(used.has(head.id)||!starts.has(head.first))continue
    used.add(head.id)
    const trail=[head,...extend(head)]
    if(head.first!==trail.at(-1).last)trail.unshift(...extend(reverse(head)).reverse().map(reverse))
    const parts=[]
    let length=0
    for(const line of trail)for(const p of line.parts){
       parts.push({...p,at:length})
       length+=p.d
    }
    if(length<15)continue
    tracks.push(circuit(parts,length))
 }
 return tracks
}
export function circuit(parts,length,deck){
 const back=parts.slice().reverse()
 const n=length
 for(const p of back){
    parts.push({x:p.x+p.dx*p.d,z:p.z+p.dz*p.d,dx:-p.dx,dz:-p.dz,d:p.d,at:length})
    length+=p.d
 }
 for(const [i,p] of parts.entries()){
    const prev=parts[(i+parts.length-1)%parts.length],next=parts[(i+1)%parts.length]
    p.x0=.5*(prev.dx+p.dx);p.z0=.5*(prev.dz+p.dz)
    p.x1=.5*(p.dx+next.dx);p.z1=.5*(p.dz+next.dz)
 }
 return {parts,length,oneWay:n,deck}
}

export function alongWalk(line,t,side){
 let lo=0,hi=line.parts.length
 while(lo+1<hi){
    const m=(lo+hi)>>1
    if(line.parts[m].at>t)hi=m
    else lo=m
 }
 const p=line.parts[lo],u=t-p.at,r=Math.min(1.65,p.d*.5)
 const a=Math.max(0,1-u/r),b=Math.max(0,1-(p.d-u)/r),c=1-a-b
 const dx=p.dx*c+p.x0*a+p.x1*b,dz=p.dz*c+p.z0*a+p.z1*b
 return {x:p.x+u*p.dx-side*dz,z:p.z+u*p.dz+side*dx,dx:p.dx,dz:p.dz}
}
