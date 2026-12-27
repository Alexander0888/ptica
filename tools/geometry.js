// Read the actual quantised geometry that ships with the game. Measurements
// carried out here agree to the centimetre with the near-field renderer.
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {gunzipSync} from 'node:zlib'
import fs from 'node:fs/promises'

export async function geometryOf(entry){
 const bin=await fs.readFile('public/meshes/'+entry.name+'.bin')
 const raw=gunzipSync(bin.subarray(4,4+bin.readUInt32LE(0)))
 const src=new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2)
 const p=new Float32Array(src.length/5*3)
 if(p.length!==entry.triangles*9)throw Error('Triangle count for '+entry.name)
 for(let i=0,j=0;i<src.length;i+=5){
    for(let k=0;k<3;k++)p[j++]=entry.center[k]+src[i+k]*.01
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p,3))
 g.computeBoundingBox()
 return g
}
export function probe(g){
 const tree=new MeshBVH(g),ray=new T.Ray()
 return (x,y,z,dx,dy,dz,far)=>{
    ray.origin.set(x,y,z)
    ray.direction.set(dx,dy,dz)
    return tree.raycastFirst(ray,T.DoubleSide,.001,far)
 }
}
