import {structures} from './structure-source.js'
import fs from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import sharp from 'sharp'
import {cropToUse} from './atlas.js'

const out=[]
async function section(name,{geo,xyz,parent},filter,maxW=2048){
 for(const {start,indices,image,uv} of geo){
   if(!uv||!image)continue
   const include=[]
   const lo=[Infinity,Infinity,Infinity,1,1],hi=[-Infinity,-Infinity,-Infinity,0,0]
   for(let i=0;i<indices.length;i+=3){
     const j=start*9+i*3
     const low=Math.min(xyz[j+1],xyz[j+4],xyz[j+7]),high=Math.max(xyz[j+1],xyz[j+4],xyz[j+7])
     if(high<2.68)continue
     const x=(xyz[j]+xyz[j+3]+xyz[j+6])/3,z=(xyz[j+2]+xyz[j+5]+xyz[j+8])/3
     if(!filter(x,z,low,high,parent[j/9],image))continue
     for(let k=i;k<i+3;k++){
       const p=start*9+k*3,u=indices[k]*2
       const v=[xyz[p],xyz[p+1],xyz[p+2],uv[u],uv[u+1]]
       for(let a=0;a<5;a++){lo[a]=Math.min(lo[a],v[a]);hi[a]=Math.max(hi[a],v[a])}
       include.push(k)
     }
   }
   if(!include.length)continue
   const center=lo.slice(0,3).map((v,i)=>Math.round((v+hi[i])*500)*.001)
   if(hi.some((v,i)=>v-lo[i]>650)||lo[3]<-.001||lo[4]<-.001||hi[3]>1.001||hi[4]>1.001)throw Error('Crop or UV range invalid '+image)
   const src=sharp(image)
   const {width,height}=await src.metadata()
   const crop=cropToUse(width,height,[lo[3],lo[4],hi[3],hi[4]])
   const scale=Math.min(1,maxW/Math.max(crop.width,crop.height))
   const w=Math.max(8,Math.ceil(crop.width*scale)),h=Math.max(8,Math.ceil(crop.height*scale))
   const photo=await src.extract(crop).resize(w,h,{fit:'fill'}).webp({quality:84,effort:3}).toBuffer()
   const pos=new Int16Array(include.length*5)
   const text=new Uint16Array(pos.buffer)
   let count=0
   for(const i of include){
     const p=start*9+i*3,u=indices[i]*2
     const depth=(xyz[p]+730.7)*.97898-(xyz[p+2]-445.2)*.20377
     const correction=name==='ocean-terminal'?Math.max(0,-.61-depth):0
     for(let k=0;k<3;k++){
       const value=xyz[p+k]+(k===0?.97898:k===2?-.20377:0)*correction
       const q=k===1&&value<1.56?1.32:value
       pos[count++]=Math.round((q-center[k])*100)
     }
     text[count++]=Math.round((width*uv[u]-crop.left)/crop.width*65535)
     text[count++]=Math.round((height*uv[u+1]-crop.top)/crop.height*65535)
   }
   const raw=gzipSync(Buffer.from(pos.buffer),{level:5}),head=Buffer.alloc(4)
   head.writeUInt32LE(raw.length)
   const filename=name+'-'+image.slice(-7,-4)
   const dest='public/meshes/'+filename+'.bin'
   const bytes=Buffer.concat([head,raw,photo])
   await fs.writeFile(dest+'.new',bytes);await fs.rename(dest+'.new',dest)
   out.push({name:filename,center,box:[lo[0],lo[2],hi[0],hi[2]],top:hi[1],pixels:w*h,triangles:include.length/3,bytes:bytes.length,replace:[],fixed:true})
   console.log(filename,include.length/3,'triangles',w,h,bytes.length)
 }
}
const terminal=await structures('G345001680001062A1')
await section('ocean-terminal',terminal,(x,z)=>x<-484&&x>-735&&z<525&&z>386)
const east=await structures('G352501680001062A2')
await section('ocean-east',east,(x,z,lo,hi,id,image)=>{
 const local=(x+730.7)*.20377+(z-445.2)*.97898
 return x>=-485.3&&x<-345&&local>=-4&&local<77&&image.endsWith('001.jpg')
},1792)
await fs.writeFile('public/structures.json',JSON.stringify(out))
