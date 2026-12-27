import * as T from 'three'
import fs from 'node:fs/promises'
import {MeshBVH} from 'three-mesh-bvh'
import {structures} from './structure-source.js'
import s from '../public/streets.json' with{type:'json'}
import {along} from '../src/ground.js'
const files=await fs.readdir('data/infrastructure')
for(const key of process.argv.slice(2)){
 const path=files.find(name=>name.startsWith(key)&&name.endsWith('.gltf'))
 const {xyz}=await structures(path.slice(0,-5),'data/infrastructure/')
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(xyz,3))
 g.computeBoundingBox()
 const tree=new MeshBVH(g)
 function heights(x,z){
   const ray=new T.Ray(new T.Vector3(x,120,z),new T.Vector3(0,-1,0))
   return tree.raycast(ray,T.DoubleSide).map(hit=>hit.point.y).sort((a,b)=>a-b)
 }
 console.log(path,xyz.length/9,'tris')
 for(let i=0;i<s.roads.length;i++){
   const [p,w,l,k,name]=s.roads[i]
   if(l===0||l>4||Math.abs(p[0])>700||Math.abs(p[1])>830)continue
   let n=0,yes=0,max=-100,min=100
   along(p,1.5,(x,z)=>{
     n++
     const q=heights(x,z)
     if(q.length){yes++;max=Math.max(max,...q);min=Math.min(min,...q)}
   })
   if(yes>=2)console.log(i,k,yes+'/'+n,min.toFixed(2),max.toFixed(2),name)
 }
 if(key.startsWith('I35287')||key.startsWith('I35381')){
   console.log(Array.from({length:22},(_,i)=>heights(-330,-82-i*3).map(q=>+q.toFixed(1)).join('/')).join(' ; '))
 }
}
