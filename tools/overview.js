// Preserve real roof lines on the far side of the neighbourhood while the
// close-range texture and collision cache move with the player.
import fs from 'node:fs/promises'
import {gunzipSync,gzipSync} from 'node:zlib'
import sharp from 'sharp'
import {MeshoptSimplifier as simplify} from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
await simplify.ready
const list=JSON.parse(await fs.readFile('public/models.json','utf8'))
const version=1
function decimate(src){
  const tex=new Uint16Array(src.buffer,src.byteOffset,src.length)
  const xy=[],uv=[],indices=new Uint32Array(src.length/5),index=new Map(),offsets=[]
  for(let i=0;i<src.length;i+=5){
    const key=src[i]+','+src[i+1]+','+src[i+2]+','+tex[i+3]+','+tex[i+4]
    let pos=index.get(key)
    if(pos===undefined){
      pos=offsets.length;offsets.push(i)
      index.set(key,pos)
      xy.push(src[i]/100,src[i+1]/100,src[i+2]/100)
      uv.push(tex[i+3]/65535,tex[i+4]/65535)
    }
    indices[i/5]=pos
  }
  if(indices.length<190*3)return src
  const xyz=new Float32Array(xy)
  // Bound the displacement in metres. Do not weld two different UV seams.
  const target=Math.min(indices.length,3*Math.max(190,Math.floor(indices.length*.19/3)))
  const [next]=simplify.simplifyWithAttributes(indices,xyz,3,new Float32Array(uv),2,[1.7,1.7],null,target,.67,['ErrorAbsolute','Prune','Permissive'])
  if(next.length<3)return src
  const values=new Int16Array(next.length*5)
  for(let i=0;i<next.length;i++){
    const off=offsets[next[i]]
    for(let j=0;j<5;j++)values[5*i+j]=src[off+j]
  }
  return values
}
const all=[]
for(const e of list){
 const storage='data/models/'+e.name+'/low-'+version
 let image,db,values
 const key=String(e.bytes)+'-'+Number(e.priority)+'-'+e.version
 try{
   if((await fs.readFile(storage+'.src','utf8'))!==key)throw Error('rebuild')
   db=await fs.readFile(storage+'.bin')
   values=new Int16Array(db.buffer,db.byteOffset,db.byteLength/2)
   image=await fs.readFile(storage+'.png')
 }catch{
   const data=await fs.readFile('public/meshes/'+e.name+'.bin')
   const end=data.readUInt32LE(0)+4
   db=gunzipSync(data.subarray(4,end))
   values=decimate(new Int16Array(db.buffer,db.byteOffset,db.byteLength/2))
   const old=sharp(data.subarray(end))
   const {width,height}=await old.metadata()
   const area=e.priority?205000:e.top>100||e.pixels>1200000?108000:e.pixels>350000?43500:19500
   const scale=Math.min(.49,Math.sqrt(area/e.pixels))
   const w=Math.max(32,Math.round(width*scale/4)*4),h=Math.max(32,Math.round(height*scale/4)*4)
   image=await old.resize(w,h,{fit:'fill'}).extend({top:3,left:3,right:3,bottom:3,extendWith:'copy'}).png({compressionLevel:1}).toBuffer()
   await fs.writeFile(storage+'.bin',Buffer.from(values.buffer,values.byteOffset,values.byteLength))
   await fs.writeFile(storage+'.png',image)
   await fs.writeFile(storage+'.src',key)
 }
 const {width:w,height:h}=await sharp(image).metadata()
 const [x,y,z]=e.center
 const cell=Math.floor(x/255)*16384+Math.floor(z/255)
 all.push({e,values,image,w,h,cell})
}
all.sort((a,b)=>a.cell-b.cell||b.h-a.h)
const sheets=[]
// Shelf packing. Nearby buildings end up in a small number of draw calls.
let current=[],width=0,x=0,y=0,rowHeight=0
function cut(){
 if(current.length)sheets.push({items:current,W:width,H:y+rowHeight})
 current=[];width=x=y=rowHeight=0
}
for(const item of all){
 if(x+item.w>2048){y+=rowHeight;rowHeight=x=0}
 if(y+Math.max(rowHeight,item.h)>2048)cut()
 item.x=x;item.y=y
 x+=item.w;rowHeight=Math.max(rowHeight,item.h);width=Math.max(width,x)
 current.push(item)
}
cut()
const payload=[]
for(const [i,{items,W,H}] of sheets.entries()){
 const n=items.reduce((total,q)=>total+q.values.length,0)
 const xyz=new Int16Array(n),tex=new Uint16Array(xyz.buffer)
 let at=0
 const spans=[]
 for(const {e,values,x,y,w,h} of items){
   const uv=new Uint16Array(values.buffer,values.byteOffset,values.length)
   spans.push([e.name,values.length/5])
   for(let k=0;k<values.length;k+=5){
      xyz[at++]=values[k];xyz[at++]=values[k+1];xyz[at++]=values[k+2]
      tex[at++]=Math.round(((x+3)*65535+(w-6)*uv[k+3])/W)
      tex[at++]=Math.round(((y+3)*65535+(h-6)*uv[k+4])/H)
   }
 }
 const raw=gzipSync(Buffer.from(xyz.buffer),{level:4})
 const image=await sharp({create:{width:W,height:H,channels:3,background:'#272f3f'}})
    .composite(items.map(row=>({input:row.image,left:row.x,top:row.y})))
    .webp({quality:82,effort:2}).toBuffer()
 const data=Buffer.alloc(4);data.writeUInt32LE(raw.byteLength)
 const name='distant-'+i
 const filename='public/meshes/'+name+'.bin'
 const bytes=Buffer.concat([data,raw,image])
 await fs.writeFile(filename+'.new',bytes);await fs.rename(filename+'.new',filename)
 payload.push({name,spans,pixels:W*H,triangles:xyz.length/15,bytes:bytes.length})
}
await fs.writeFile('public/overview.json.new',JSON.stringify(payload))
await fs.rename('public/overview.json.new','public/overview.json')
const sum=(entries,k)=>entries.reduce((n,r)=>n+r[k],0)
console.log('Overview',payload.length,'sheets',sum(payload,'triangles'),'of',sum(list,'triangles'),'tris',Math.round(sum(payload,'pixels')/1e6),'MP',+(sum(payload,'bytes')/1e6).toFixed(2),'MB')
