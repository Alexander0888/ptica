import fs from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {createInterface} from 'node:readline'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'

// Check the actual content of the single-file copy before replacing the
// last good release. Validate every distant and close-up model once.
export async function verifyBundle(filename){
 const root='dist/'
 const read=async name=>JSON.parse(await fs.readFile(root+name+'.json','utf8'))
 const models=[...await read('models'),...await read('overview'),...await read('structures')]
 const names=new Set([...models.map(m=>'meshes/'+m.name+'.bin'),...(await fs.readdir(root)).filter(x=>x.endsWith('.json'))])
 const lines=createInterface({input:createReadStream(filename,{encoding:'utf8'}),crlfDelay:Infinity})
 let n=0,complete=false
 const prefix='<script type="application/octet-stream" id="ptica-'
 for await(const line of lines){
   if(line.includes('</html>'))complete=true
   if(!line.includes(prefix))continue
   const start=line.indexOf(prefix)+prefix.length
   const end=line.indexOf('">',start)
   const name=line.slice(start,end)
   assert.ok(names.delete(name),'Unlisted or duplicate resource '+name)
   assert.ok(line.endsWith('</script>'),'Truncated resource '+name)
   const bin=Buffer.from(line.slice(end+2,-9),'base64')
   const raw=name.endsWith('.json')?gunzipSync(bin):bin
   assert.ok(raw.equals(await fs.readFile(root+name)),'Incorrect bytes in '+name)
   n++
 }
 assert.ok(complete&&names.size===0,'Incomplete standalone file, missing '+names.size+' items')
 return n
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.log('Validated',await verifyBundle(process.argv[2]||'Ptica.html'),'embedded resources')
}
