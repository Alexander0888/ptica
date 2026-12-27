// The packaged single-file version stores the same resources as the
// streaming build, and decodes each one only when the scene requests it.
let parsed
export async function resource(name){
 const local=globalThis.pticaBundle
 if(local){
   let source=local[name]
   if(local===true){
     const key='ptica-'+name
     let node=document.getElementById(key)
     if((!node||!node.nextSibling)&&document.readyState==='loading'){
       parsed??=new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}))
       await parsed
       node=document.getElementById(key)
     }
     source=node?.textContent
   }
   if(!source)throw Error('No resource '+name)
   let data
   if(Uint8Array.fromBase64)data=Uint8Array.fromBase64(source)
   else{
     const binary=atob(source)
     data=new Uint8Array(binary.length)
     for(let i=0;i<binary.length;i++)data[i]=binary.charCodeAt(i)
   }
   if(name.endsWith('.json')){
     const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
     return new Response(stream)
   }
   return new Response(data)
 }
 // A dropped connection or temporary CDN error should not remove a
 // building for the rest of the flight.
 for(let attempt=0;attempt<3;attempt++){
   try{
     const response=await fetch('./'+name)
     if(response.ok)return response
     if(response.status<500&&response.status!==429)throw Error(name+' HTTP '+response.status)
     if(attempt===2)throw Error(name+' HTTP '+response.status)
   }catch(e){
     if(attempt===2||e.name!=='TypeError')throw e
   }
   await new Promise(done=>setTimeout(done,300*(attempt+1)))
 }
}
