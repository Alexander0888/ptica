import {compile} from './pack.js'
import {geometryOf} from './geometry.js'
import fs from 'node:fs/promises'
import roads from '../public/streets.json' with{type:'json'}
import surface from '../public/surface.json' with{type:'json'}
import {elevation} from '../src/surface.js'
import {probe} from './geometry.js'
roads.surface=surface

const root='data/infrastructure'
const existing=JSON.parse(await fs.readFile('public/structures.json','utf8'))
const entries=existing.filter(e=>!e.name.startsWith('I'))
const assignments={
 I3528717807:[775,1400,1406,1415,1424,1429],
 I3538117882:[2132],I3532917614:[4686],
 I3551217577:[387,388],I3543417643:[1423],
 I3562317935:[],I3570917883:[],I3579417963:[],I3581317942:[2145],
 I3547417111:[9421],I3552517328:[6356],I3555017325:[],
 I3584617109:[3809,3810],
 I3558818031:[2167],I3567818067:[],I3598918141:[3994,3995],I3608017406:[2143],
}
// Some bridge sources end at the old survey grade. Lower only the column
// feet to the current street, preserving the deck, ramps and clear span.
function seatColumns(name,xyz,center){
 const foot=name.startsWith('I3538117882'),road=name.startsWith('I3528717807')
 const walkway=name.startsWith('I3547417111')
 const pool=name.startsWith('I3558818031')
 if(!foot&&!road&&!walkway&&!pool)return
 for(let i=0;i<xyz.length;i+=5){
    const x=center[0]+xyz[i]*.01,y=center[1]+xyz[i+1]*.01,z=center[2]+xyz[i+2]*.01
    const ground=elevation(roads,x,z)
    if(y<=ground)continue
    const centerPost=foot&&y<5.38&&Math.abs(x+322)<3&&Math.abs(z+117)<3
    const underpass=road&&z< -76&&z> -201&&x> -427&&y<6.26
    if(centerPost||underpass||(walkway&&y<=4.04)||(pool&&y<18.40))xyz[i+1]=Math.round((ground-.08-center[1])*100)
 }
}
// Record deck heights at two-metre intervals once per survey, including
// the asphalt on both sides of the lane centre, and join the ends to grade.
function deckHeights(ids,g){
 const hit=probe(g),decks={}
 for(const id of ids){
    const [p,w,,kind]=roads.roads[id]
    if(kind!=='primary'&&id!==341)continue
    const segments=[]
    for(let j=2;j<p.length;j+=2){
       const a=p[j-2],b=p[j-1],dx=p[j]-a,dz=p[j+1]-b
       const length=Math.hypot(dx,dz),n=Math.ceil(length/2)
       const values=[]
       for(let i=0;i<=n;i++){
         const x=a+dx*i/n,z=b+dz*i/n
         const q=[-.16,0,.16].map(k=>{
           const point=hit(x+k*w*dz/length,35,z-k*w*dx/length,0,-1,0,39)
           return point?.point.y??0
         }).sort((u,v)=>u-v)
         values.push(Math.max(elevation(roads,x,z),q[1]))
       }
       // Isolated signs and vertical abutments should not change the grade.
       const smooth=values.map((h,k)=>Math.round(
         (values[Math.max(0,k-1)]+2*h+values[Math.min(n,k+1)])*25)*.01)
       segments.push(smooth.map(v=>+v.toFixed(2)))
    }
    // Enforce continuous approaches. Extend the measured slope across
    // gaps in the source mesh, without lowering any existing deck.
    for(const backwards of [true,false]){
      let next=-100
      for(let a=0;a<segments.length;a++){
        const j=backwards?segments.length-a-1:a,i=2*j
        const seq=segments[j],step=Math.hypot(p[i+2]-p[i],p[i+3]-p[i+1])/(seq.length-1)
        for(let u=0;u<seq.length;u++){
           const k=backwards?seq.length-1-u:u
           next=seq[k]=+Math.max(seq[k],next-(u?step*.109:0)).toFixed(2)
        }
      }
    }
    decks[id]=segments
 }
 return decks
}
for(const file of (await fs.readdir(root)).filter(s=>s.endsWith('.gltf')&&!s.includes('001062A'))){
 const name=file.slice(0,-5)
 const replaceRoads=assignments[name.slice(0,11)]
 if(!replaceRoads)continue
 const gltf=JSON.parse(await fs.readFile(root+'/'+file,'utf8'))
 const available=await Promise.all([...gltf.buffers,...gltf.images].map(v=>fs.stat(root+'/'+v.uri).catch(()=>false)))
 if(!available.every(Boolean))continue
 const promenade=name.startsWith('I3547417111')||name.startsWith('I3584617109')
 const item=await compile(name,root,{area:promenade?3800:1900,top:45,base:0,finish:(xyz,c)=>seatColumns(name,xyz,c)})
 const geo=await geometryOf(item),g=geo.boundingBox
 const box=[g.min.x,g.min.z,g.max.x,g.max.z]
 const approaches=name.startsWith('I35287')?[341]:name.startsWith('I35512')?[389,4121]:[]
 entries.push({...item,box,fixed:true,replace:[],replaceRoads,decks:deckHeights([...replaceRoads,...approaches],geo)})
 console.log(file,box.map(q=>q.toFixed(1)),item.triangles,item.bytes)
}
await fs.writeFile('public/structures.json',JSON.stringify(entries))
