// Test one of this project's own checkpoints without modifying the project.
// Reuse the installed dependencies so a network connection is never needed.
import {execFileSync} from 'node:child_process'
import {mkdtemp,rm,symlink,stat} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
const id=process.argv[2]
if(!id||!/^[\w-]+$/.test(id))throw Error('Provide a local checkpoint name')
const archive=resolve('checkpoints',id+'.tar.gz')
await stat(archive)
await stat('node_modules/.bin/vite')
const cwd=await mkdtemp(join(tmpdir(),'ptica-restore-'))
try{
  const run=(cmd,args)=>execFileSync(cmd,args,{cwd,encoding:'utf8',env:{...process.env,npm_config_offline:'true'}})
  run('tar',['-xzf',archive])
  await symlink(resolve('node_modules'),join(cwd,'node_modules'),'dir')
  const tests=run('npm',['test'])
  console.log(tests.split('\n').filter(line=>line.includes('pass ')||line.includes('fail ')).slice(-2).join('\n'))
  const build=run('npm',['run','package'])
  console.log(build.trim().split('\n').slice(-2).join('\n'))
  const size=(await stat(join(cwd,'Ptica.html'))).size
  assert.equal(size,(await stat('Ptica.html')).size)
  run('cmp',['Ptica.html',resolve('Ptica.html')])
  console.log('Offline recovery matches Ptica.html byte for byte.',id,size)
}finally{
  await rm(cwd,{recursive:true,force:true})
}
