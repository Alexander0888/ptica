import streets from '../public/streets.json' with{type:'json'}
import structures from '../public/structures.json' with{type:'json'}
import {routes} from '../src/traffic.js'
import {inside,edge} from '../src/flight.js'
import district from '../public/district.json' with{type:'json'}
import {pathToFileURL} from 'node:url'
const grades=Object.assign({},...structures.map(e=>e.decks)),bound=district.boundary.flat()
// Full directed road graph, retaining the short unnamed connectors at junctions.
const s={trafficGrades:grades,roads:streets.roads.map(([p,w,l,k,n,o],i)=>[p,w>=3.39?Math.max(4,w):w,l,k==='service'?'link':k,n||(w>=3.39&&!l?'Junction':''),o])}
export const roads=routes(s).lines.filter(l=>!l.l||grades[l.id])
const starts=new Map(),ends=new Map()
for(const l of roads){
 if(!starts.has(l.first))starts.set(l.first,[])
 if(!ends.has(l.last))ends.set(l.last,[])
 starts.get(l.first).push(l);ends.get(l.last).push(l)
}
export const zone=(x,z)=>inside(x,z,bound)?-edge(x,z,bound).distance:edge(x,z,bound).distance
export function inZone(l){return l.parts.some(p=>zone(p.x,p.z)<15)}
for(const [id,l] of roads.entries()){
 l.key=id
 l.next=[];l.before=[]
}
for(const l of roads){
 const a=l.parts.at(-1)
 for(const q of starts.get(l.last)||[]){
   const b=q.parts[0]
   if(q.last===l.first||l===q||a.dx*b.dx+a.dz*b.dz<-.59)continue
   q.before.push(l);l.next.push(q)
 }
}
function connected(line,field){
 const set=new Set([line])
 for(const a of set)for(const q of a[field])set.add(q)
 return set
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 let all=new Set(roads),components=[]
 while(all.size){
   const l=all.values().next().value,f=connected(l,'next'),b=connected(l,'before')
   const group=[...f].filter(q=>b.has(q))
   for(const q of group)all.delete(q)
   components.push(group)
 }
 components.sort((a,b)=>b.length-a.length)
 const count=q=>[q.length,Math.round(q.reduce((n,l)=>n+l.length,0))]
 console.log('all',count(roads),'playable',count(roads.filter(inZone)),'loops',components.slice(0,8).map(c=>[count(c),count(c.filter(inZone))]))
 const outside=components.filter(c=>c.length<2).flat().filter(inZone)
 console.log('out',count(outside))
 let names=new Map()
 for(const l of outside)names.set(l.name,Math.round((names.get(l.name)||0)+l.length))
 console.log([...names.entries()].sort((a,b)=>b[1]-a[1]).slice(0,22))
}
