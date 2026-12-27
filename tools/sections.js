// Cross-section through the survey deck, perpendicular to each map line.
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import fs from 'node:fs/promises'
import {structures} from './structure-source.js'
import s from '../public/streets.json' with{type:'json'}
import {along} from '../src/ground.js'
const [key,index,interval,offset,start,end]=process.argv.slice(2)
const root='data/infrastructure/'
const path=(await fs.readdir(root)).find(n=>n.startsWith(key)&&n.endsWith('.gltf'))
const {xyz,groups}=await structures(path.slice(0,-5),root)
const g=new T.BufferGeometry()
g.setAttribute('position',new T.BufferAttribute(xyz,3))
const tree=new MeshBVH(g)
console.log(path,xyz.length/9,'tris')
for(const {count,lo,hi} of [...groups.values()].sort((a,b)=>b.count-a.count).slice(0,4)){
  console.log(count,[...lo,...hi].map(q=>+q.toFixed(1)).join(' '))
}
const marks=[],radius=+offset||12
for(let d=-radius;d<=radius;d+=.5)marks.push(d)
const [p]=s.roads[+index]
let d=0
along(p,+interval||15,(x,z,dx,dz)=>{
  const at=d;d+=+interval||15
  if(at<(+start||0)||at>(+end||10000))return
  const profile=marks.map(r=>{
     const ray=new T.Ray(new T.Vector3(x-dz*r,70,z+dx*r),new T.Vector3(0,-1,0))
     const points=tree.raycast(ray,T.DoubleSide).map(h=>h.point.y).sort((a,b)=>a-b)
     return points.length?(+points.at(-1).toFixed(1)):null
  })
  console.log(at,x.toFixed(1),z.toFixed(1),profile.map((h,i)=>i&&profile[i-1]===h?'':marks[i]+'∶'+(h==null?'-':h)).filter(Boolean).join(' '))
})
