import fs from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {verifyBundle} from './verify-bundle.js'

const list=await fs.readdir('./dist')
const read=async name=>fs.readFile('dist/'+name,'utf8')
const manifest=JSON.parse(await read('models.json'))
const overview=[...JSON.parse(await read('structures.json')),...JSON.parse(await read('overview.json'))]
const page=await read('index.html')
const match=page.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/)
if(!match)throw Error('Could not find entry point')
const code=await read(match[1])
const notice=await fs.readFile('public/credits.txt','utf8')
const cover=await fs.readFile('dist/arrival.jpg')
const shell=page.replace(match[0],'').replace('src="./arrival.jpg"','src="data:image/jpeg;base64,'+cover.toString('base64')+'"')
if(!shell.includes('src="data:image/jpeg;base64,'))throw Error('Cover was not embedded')
if(shell.includes('src="./assets/')||code.includes('import.meta'))throw Error('Unexpected external entry')
const split=shell.indexOf('</body>')
if(split<0)throw Error('Missing closing body tag')
// Put the loading screen first. Parse the game independently of the large
// survey payload. No JavaScript object literal or giant in-memory HTML copy.
const temp='Ptica.html.tmp'
const dest=await fs.open(temp,'w')
async function embed(name){
 if(!/^[A-Za-z0-9\/._-]+$/.test(name))throw Error('Unexpected filename')
 const source=await fs.readFile('dist/'+name)
 const data=name.endsWith('.json')?gzipSync(source,{level:9}):source
 await dest.writeFile('<script type="application/octet-stream" id="ptica-'+name+'">'+data.toString('base64')+'</script>\n')
}
try{
 await dest.writeFile(shell.slice(0,split))
 for(const f of list.filter(x=>x.endsWith('.json')))await embed(f)
 await dest.writeFile('<template id="attribution">'+notice.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template>\n')
 const main=code.replaceAll('</script','<\\/script')
 await dest.writeFile('<script>globalThis.pticaBundle=true;(()=>{"use strict";\n'+main+'\n})();</script>\n')
 for(const e of [...overview,...manifest])await embed('meshes/'+e.name+'.bin')
 await dest.writeFile(shell.slice(split))
 await dest.sync()
}finally{await dest.close()}
console.log('Validated',await verifyBundle(temp),'embedded resources')
await fs.rename(temp,'Ptica.html')
console.log('Ptica.html',manifest.length+overview.length,'meshes,',(await fs.stat('Ptica.html')).size,'bytes')
