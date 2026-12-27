import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1024,height:640},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())})
 await p.goto(pathToFileURL('Ptica.html').href+'?capture')
 await p.waitForFunction(()=>window.ptica?.ready,null,{timeout:60000})
 const result=await p.evaluate(async()=>{
   const bytes=name=>Uint8Array.fromBase64(document.getElementById('ptica-'+name).textContent)
   const unzip=async data=>new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
   const list=async name=>JSON.parse(new TextDecoder().decode(await unzip(bytes(name+'.json'))))
   const models=await list('models'),fixed=await list('structures'),distant=await list('overview')
   const entries=[...models,...fixed,...distant]
   let n=0,decoded=0,pixels=0,triangles=0
   const failures=[]
   async function consume(){
      while(n<entries.length){
        const entry=entries[n++]
        try{
           const data=bytes('meshes/'+entry.name+'.bin')
           const end=4+new DataView(data.buffer).getUint32(0,true)
           const raw=await unzip(data.slice(4,end))
           if(raw.byteLength!==entry.triangles*30)throw Error('geometry length')
           const img=await createImageBitmap(new Blob([data.slice(end)],{type:'image/webp'}))
           const area=img.width*img.height;img.close()
           if(area!==entry.pixels)throw Error('texture size '+area+' expected '+entry.pixels)
           pixels+=area;triangles+=entry.triangles;decoded++
        }catch(e){failures.push([entry.name,e.message])}
      }
   }
   await Promise.all([consume(),consume(),consume()])
   return {models:models.length,structures:fixed.length,atlases:distant.length,decoded,pixels,triangles,failures}
 })
 result.errors=errors
 console.log({...result,failures:result.failures.slice(0,4),errorCount:result.failures.length+errors.length})
 await writeFile('previews/checked-assets.json',JSON.stringify(result,null,2))
 assert.equal(result.failures.length+errors.length,0)
}finally{await browser.close()}
