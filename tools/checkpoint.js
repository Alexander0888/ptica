import fs from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const id=process.argv[2]
if(!id||!/^[\w-]+$/.test(id))throw Error('Provide a checkpoint name')
const dest='checkpoints/'+id+'.tar.gz'
await fs.mkdir('checkpoints',{recursive:true})
const files=['src','tools','test','index.html','vite.config.js','public','package.json','package-lock.json','RESUME.md','data/sources.md','.gitignore']
for(const f of ['README.md','data/outline.jpg','data/sheets.json','data/pairs.json','data/match-report.tsv'])if(await fs.stat(f).catch(()=>null))files.push(f)
if(id.endsWith('-final')){
 const media=['journal.html','compare.html','district.mp4','promenade.mp4','flight.mp4','coverage.json','checked-assets.json','check-chrome.json','check-webkit.json','survey.json','playtest.json','performance-retina.json','audio.json']
 for(const name of media)if(await fs.stat('previews/'+name).catch(()=>null))files.push('previews/'+name)
}
execFileSync('tar',['--exclude=__pycache__','-czf',dest+'.pending',...files])
const check=execFileSync('tar',['-tzf',dest+'.pending'],{encoding:'utf8'})
for(const f of ['src/main.js','public/models.json','public/district.json','RESUME.md'])if(!check.split('\n').includes(f))throw Error('Archive missing '+f)
await fs.rename(dest+'.pending',dest)
console.log(dest,Math.round((await fs.stat(dest)).size/1e5)/10,'MB')
