import fs from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
const root='data/generic/'
export async function structures(name,dir='data/generic/'){
 const root=dir
 const d=JSON.parse(await fs.readFile(root+name+'.gltf','utf8'))
 const b=await fs.readFile(root+d.buffers[0].uri)
 const m=d.nodes[0].matrix
 const center=[m[12]-835734.812,m[13],m[14]+817773.94]
 function attr(id){
    const a=d.accessors[id],v=d.bufferViews[a.bufferView]
    if(v.byteStride)throw Error('unexpected stride')
    const count=a.count*({SCALAR:1,VEC2:2,VEC3:3}[a.type])
    const type={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
    return new type(b.buffer,b.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),count)
 }
 const geo=[]
 let n=0
 for(const p of d.meshes[0].primitives){
   const coords=attr(p.attributes.POSITION)
   const uv=p.attributes.TEXCOORD_0===undefined?null:attr(p.attributes.TEXCOORD_0)
   const indices=attr(p.indices)
   const mat=d.materials[p.material].pbrMetallicRoughness.baseColorTexture
   const image=mat?root+d.images[d.textures[mat.index].source].uri:null
   geo.push({coords,uv,indices,start:n,image})
   n+=indices.length/3
 }
 const xyz=new Float32Array(n*9)
 const prev=new Map(),parent=new Int32Array(n)
 const get=k=>{
    let i=k
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}
    return i
 }
 for(const {start,coords,indices} of geo){
   for(let i=0;i<indices.length;i++){
     const f=start+Math.floor(i/3)
     if(i%3===0)parent[f]=f
     const j=indices[i]*3,at=start*9+i*3
     const x=xyz[at]=coords[j]+center[0]
     const y=xyz[at+1]=coords[j+2]+center[1]
     const z=xyz[at+2]=-coords[j+1]+center[2]
     const key=Math.round(x*40)*4294967296+Math.round(z*40)*32768+Math.round(y*40)
     const old=prev.get(key)
     if(old===undefined)prev.set(key,f)
     else{
       const a=get(f),b=get(old)
       if(a!==b)parent[Math.max(a,b)]=Math.min(a,b)
     }
   }
 }
 const groups=new Map()
 for(let i=0;i<n;i++){
   const id=get(i)
   if(!groups.has(id))groups.set(id,{id,count:0,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]})
   const q=groups.get(id);q.count++
   for(let k=0;k<9;k++){
      const v=xyz[i*9+k],a=k%3
      if(v<q.lo[a])q.lo[a]=v
      if(v>q.hi[a])q.hi[a]=v
   }
   parent[i]=id
 }
 return {geo,xyz,groups,parent,center}
}
if(pathToFileURL(process.argv[1]).href===import.meta.url){
 for(const file of (await fs.readdir(root)).filter(s=>s.endsWith('.bin'))){
   const id=file.slice(0,-4)
   const out=root+id+'.csv'
   if(await fs.stat(out).catch(()=>null))continue
   const {groups}=await structures(id)
   const entries=[...groups.values()].sort((a,b)=>b.count-a.count)
   const text=entries.map(({id,count,lo,hi})=>[id,count,...lo,...hi].map(q=>+q.toFixed(2)).join(',')).join('\n')+'\n'
   console.log(id,entries.length,text.split('\n').slice(0,5))
   await fs.writeFile(out,text)
 }
}
