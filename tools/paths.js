import {roads,zone,inZone} from './network.js'
import {itineraries,laneWidths} from '../src/lanes.js'
import {pathToFileURL} from 'node:url'
import s from '../public/streets.json' with{type:'json'}
const [FIRST,LAST]=['first','last']
const pad=105
const outside=k=>zone(...k.split(',').map(Number))>pad
function connect(from,goal,forbidden,reversed=false){
 const best=new Map(),queue=[{e:from,dist:0,links:[]}]
 best.set(from,0)
 while(queue.length){
    queue.sort((a,b)=>b.dist-a.dist)
    const {e,dist,links}=queue.pop()
    if(dist!==best.get(e))continue
    if(goal(e))return links
    const head=reversed?e.parts[0]:e.parts.at(-1)
    for(const q of reversed?e.before:e.next){
       if(forbidden.has(q))continue
       const tail=reversed?q.parts.at(-1):q.parts[0]
       const angle=1-head.dx*tail.dx-head.dz*tail.dz
       const cost=dist+q.length*(q.name==='Junction'?1.7:q.w<5.55?1.21:1)+angle*50+(e.name!==q.name?9:0)
       if(cost>=(best.get(q)||Infinity))continue
       best.set(q,cost);queue.push({e:q,dist:cost,links:[...links,q]})
    }
 }
}
const roadName=l=>s.roads[l.id][4]&&s.roads[l.id][1]>=4&&s.roads[l.id][3]!=='service'
function trip(name,links,closed){
 let length=0
 const parts=[]
 for(const e of links){
    for(const p of e.parts)parts.push({...p,at:length+p.at,one:e.one,w:e.w,id:e.id,rev:e.rev})
    length+=e.length
 }
 const route={name,parts,length,closed,links}
 laneWidths(route)
 return route
}
function extend(name,links){
 const first=links[0],last=links.at(-1),forbidden=new Set(links)
 if(first.first===last.last)return trip(name,links,true)
 const loop=connect(last,e=>e.next.includes(first),forbidden)
 const back=connect(first,l=>outside(l.first),forbidden,true)?.reverse()
 const next=connect(last,l=>outside(l.last),new Set([...links,...back||[]]))
 const len=q=>q.reduce((n,e)=>n+e.length,0)
 if(loop&&(!back||!next||len(loop)<len(back)+len(next)))return trip(name,[...links,...loop],true)
 if(back&&next)return trip(name,[...back,...links,...next],false)
 return null
}
export function chains(){
 const by=new Map(roads.map(l=>[l.id*2+l.rev,l]))
 const list=itineraries(roads.filter(roadName))
 const ok=[],fail=[],covered=new Set()
 const add=(t,score)=>{
   t.score=score
   for(const l of t.links)covered.add(l)
   ok.push(t)
 }
 for(const t of list.sort((a,b)=>b.length-a.length)){
    const links=[...new Set(t.parts.map(p=>by.get(p.id*2+p.rev)))]
    const interior=links.filter(inZone)
    if(!interior.length||interior.every(l=>covered.has(l)))continue
    const result=extend(t.name,links)
    if(!result){fail.push(t);continue}
    add(result,interior.reduce((n,l)=>n+(covered.has(l)?0:l.length),0))
 }
 for(const l of roads.filter(l=>roadName(l)&&inZone(l)).sort((a,b)=>b.length-a.length)){
    if(covered.has(l))continue
    const t=extend(l.name,[l])
    if(t)add(t,l.length)
 }
 return {ok,fail,unreachable:roads.filter(l=>roadName(l)&&inZone(l)&&!covered.has(l))}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const {ok,fail,unreachable}=chains()
 for(const q of ok.slice(0,25))console.log(q.name,Math.round(q.length),q.closed?'loop':'through','new',Math.round(q.score),'narrow',Math.round(q.links.filter(l=>l.w<5.5).reduce((n,l)=>n+l.length,0)))
 console.log('total',ok.length,fail.length,'unreachable',unreachable.length,Math.round(unreachable.reduce((n,l)=>n+l.length,0)))
 console.log([...new Set(unreachable.map(l=>l.name))])
}
