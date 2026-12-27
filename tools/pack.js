// Compile the downloaded glTF into quantized, single-draw meshes. The original
// survey materials are only transcoded and packed. Lighting is done in GLSL.
import {layout,cropToUse,tileTriangle} from './atlas.js'
import sharp from 'sharp'
import fs from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
const pairs=JSON.parse(await fs.readFile('data/pairs.json','utf8'))
const ids={
 B3525417997:[77379],B3528917981:[246789],B3535817370:[201395],
 B3541917205:[207566,235833,262155,205518,205519],B3542617312:[32699],
 B3543817398:[226353],B3544417367:[211213],B3545017351:[258649],
 B3545617307:[207356,226367],B3545717170:[61154],B3546417178:[],
 B3550017171:[207119],B3551517187:[245638],B3553817316:[203673],B3553817317:[207355,258650],
 B3595517938:[89229],B3595417627:[201113],B3593417625:[250696,207229,207266,207206]
}
export async function compile(name,dir='data/models/'+name,detail=pairs[name]){
 const model=JSON.parse(await fs.readFile(join(dir,name+'.gltf'),'utf8'))
 const bin=await fs.readFile(join(dir,model.buffers[0].uri))
 const m=model.nodes[0].matrix
 const center=[m[12]-835734.812,m[13],m[14]+817773.94]
 const primitives=model.meshes.flatMap(mesh=>mesh.primitives)
 const access=id=>{
    const a=model.accessors[id],view=model.bufferViews[a.bufferView]
    if(view.byteStride)throw Error('unexpected strided data')
    const length=a.count*({SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type])
    const Type={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
    return new Type(bin.buffer,bin.byteOffset+(view.byteOffset||0)+(a.byteOffset||0),length)
 }
 const images=model.images||[]
 const matOf=p=>model.materials?.[p.material]?.pbrMetallicRoughness
 const plain=primitives.filter(p=>p.attributes.TEXCOORD_0===undefined||!matOf(p)?.baseColorTexture)
 const N=images.length+plain.length
 const totalHeight=detail.top-detail.base
 const large=detail.area>2000||totalHeight>100
 const tiny=detail.area<100||totalHeight<9
 const main=name.slice(0,11) in ids
 const signal=name.startsWith('B3604217478')
 const budget=signal?1.12:main?5.85:large?2.48:tiny?.225:1.05
 const records=primitives.map(p=>{
   const raw=!plain.includes(p)
   const j=raw?model.textures[matOf(p).baseColorTexture.index].source:images.length+plain.indexOf(p)
   const info=raw?model.accessors[p.attributes.TEXCOORD_0]:null
   const bounds=raw&&info.min&&info.max?[...info.min,...info.max]:[0,0,1,1]
   return {p,j,bounds,raw}
 })
 const prepared=[]
 for(let j=0;j<N;j++){
   if(j>=images.length){
     prepared.push({width:16,height:16,crop:{left:0,top:0,width:16,height:16}})
     continue
   }
   const {width,height}=await sharp(join(dir,images[j].uri)).metadata()
   const bounds=records.filter(r=>r.j===j).map(r=>r.bounds)
   const area=bounds.length?[0,1,2,3].map(k=>(k<2?Math.min:Math.max)(...bounds.map(a=>a[k]))):[0,0,1,1]
   prepared.push({width,height,crop:cropToUse(width,height,area)})
 }
 const {W,H,result,pad}=layout(prepared,budget*1e6)
 const dataList=[]
 let top=0
 for(const {p,j,bounds,raw} of records){
   const a=access(p.attributes.POSITION),indices=access(p.indices)
   const u=raw?access(p.attributes.TEXCOORD_0):null
   const {width,height,crop}=prepared[j]
   const target=result[j]
   const write=(x,y,z,s,t)=>{
     const U=(target.x+target.w*(width*Math.min(1,Math.max(0,s))-crop.left)/crop.width)/W
     const V=(target.y+target.h*(height*Math.min(1,Math.max(0,t))-crop.top)/crop.height)/H
     if(U<0||V<0||U>1||V>1)throw Error('UV outside atlas '+name)
     if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>=327.67)throw Error('outside centimetre range '+name)
     dataList.push(Math.round(x*100),Math.round(y*100),Math.round(z*100),Math.round(U*65535),Math.round(V*65535))
     top=Math.max(top,y)
   }
   if(raw&&(bounds[0]<-.001||bounds[1]<-.001||bounds[2]>1.001||bounds[3]>1.001)){
      for(let k=0;k<indices.length;k+=3){
         const points=[indices[k],indices[k+1],indices[k+2]].map(i=>[a[3*i],a[3*i+2],-a[3*i+1],u[i*2],u[i*2+1]])
         tileTriangle(points,write)
      }
   }else{
     for(const i of indices)write(a[3*i],a[3*i+2],-a[3*i+1],u?u[2*i]:.5,u?u[2*i+1]:.5)
   }
 }
 const xyz=new Int16Array(dataList),count=dataList.length/5
 if(detail.finish)detail.finish(xyz,center)
 const tiles=[]
 for(let j=0;j<N;j++){
    let input
    const {x,y,w,h}=result[j]
    if(j<images.length){
      const src=sharp(join(dir,images[j].uri)).extract(prepared[j].crop)
      input=await src.resize(w,h,{fit:'fill'}).extend({top:pad,bottom:pad,left:pad,right:pad,extendWith:'copy'}).toColourspace('srgb').removeAlpha().raw().toBuffer()
    }else{
      const prim=plain[j-images.length]
      const colour=matOf(prim)?.baseColorFactor?.slice(0,3)||[.48,.49,.51]
      const id=prim.attributes.COLOR_0
      if(id!==undefined){
        const att=model.accessors[id],stride=att.type==='VEC3'?3:4,values=access(id)
        for(let c=0;c<3;c++){
          let sum=0
          for(let k=0;k<att.count;k++)sum+=values[k*stride+c]
          colour[c]*=sum/(att.count*(att.componentType===5121?255:att.componentType===5123?65535:1))
        }
      }
      const pixel=Buffer.from(colour.map(f=>Math.round(Math.min(1,Math.max(0,f))**(1/2.2)*255)))
      input=Buffer.alloc((w+pad*2)*(h+pad*2)*3,pixel)
    }
    tiles.push({input,raw:{width:w+pad*2,height:h+pad*2,channels:3},top:y-pad,left:x-pad})
 }
 const atlas=await sharp({create:{width:W,height:H,channels:3,background:'#11131a'}}).composite(tiles).webp({quality:signal?91:main?85:82,effort:3}).toBuffer()
 const data=gzipSync(Buffer.from(xyz.buffer),{level:5})
 const head=Buffer.alloc(4);head.writeUInt32LE(data.length)
 const dest='public/meshes/'+name+'.bin'
 await fs.writeFile(dest+'.new',Buffer.concat([head,data,atlas]))
 await fs.rename(dest+'.new',dest)
 const item={name,center,pixels:W*H,version:4,top:top+center[1],triangles:count/3,bytes:atlas.length+data.length+4}
 if(name.startsWith('B'))await fs.writeFile('data/models/'+name+'/pack.json',JSON.stringify(item))
 return item
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
await fs.mkdir('public/meshes',{recursive:true})
const result=[]
for(const name of (await fs.readdir('data/models')).sort()){
 const key=name.slice(0,11)
 if(!pairs[name])continue
 try{
   let item=await fs.readFile('data/models/'+name+'/pack.json','utf8').then(JSON.parse).catch(()=>null)
   if(!item||item.version!==4||process.argv.includes('--all')||!(await fs.stat('public/meshes/'+name+'.bin').catch(()=>null)))item=await compile(name)
   const priority=Boolean(ids[key]&&pairs[name].area>1200||pairs[name].top>156||ids[key]?.includes(245638))
   result.push({...item,center:item.center.map(v=>+v.toFixed(3)),top:+item.top.toFixed(2),box:pairs[name].box,replace:ids[key]??pairs[name].ids,priority})
   console.log(name,Math.round(item.bytes/1000)+'kB',item.triangles)
 }catch(e){if(e.code!=='ENOENT')throw e}
}
// Each footprint is replaced by a single model, never by competing owners.
const owner=new Map()
for(const item of result)for(const id of item.replace){
  if(!owner.has(id)||ids[item.name.slice(0,11)])owner.set(id,item)
}
for(const item of result)item.replace=item.replace.filter(id=>owner.get(id)===item)
console.log('Total',result.length,'models, MB',Math.round(result.reduce((s,t)=>s+t.bytes,0)/1e5)/10)
await fs.writeFile('public/models.json.new',JSON.stringify(result))
await fs.rename('public/models.json.new','public/models.json')
}
