// Capture the real fixed-step game camera. Cuts only change initial positions
// between flights. No interpolation or changes to world speed.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import fs from 'node:fs/promises'
const server=await createServer({server:{host:'127.0.0.1',port:5319}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chrome',headless:true})
 const page=await browser.newPage({viewport:{width:1600,height:900}})
 const errors=[]
 page.on('pageerror',e=>{if(!errors.length)console.warn(e.message);errors.push(e.message)})
 page.on('console',e=>{if(e.type()==='error')console.log(e.text().slice(0,250))})
 await page.goto(server.resolvedUrls.local[0]+'?capture')
 await page.waitForFunction(()=>window.ptica?.ready,null,{timeout:60000})
 await page.addScriptTag({path:'node_modules/mp4-muxer/build/mp4-muxer.js'})
 const clip=process.env.CLIP||'flight'
 const duration={flight:30,promenade:10,district:15}[clip]
 if(!duration)throw Error('Unknown clip')
 const output='previews/'+clip+'.mp4'
 await fs.writeFile(output+'.part','')
 await page.exposeFunction('chunk',async b64=>fs.appendFile(output+'.part',Buffer.from(b64,'base64')))
 await page.exposeFunction('frameWritten',async (id,b64)=>fs.writeFile('previews/clip-'+id+'.jpg',Buffer.from(b64,'base64')))
 const stats=await page.evaluate(async clip=>{
   const canvas=document.querySelector('canvas')
   const rate=30,width=canvas.width,height=canvas.height
   const {Muxer,ArrayBufferTarget}=Mp4Muxer
   const target=new ArrayBufferTarget()
   const mux=new Muxer({target,firstTimestampBehavior:'offset',audio:{codec:'aac',numberOfChannels:2,sampleRate:48000},video:{codec:'avc',width,height,frameRate:rate},fastStart:'in-memory'})
   let error
   const encoder=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error:e=>{error=String(e)}})
   const config={codec:'avc1.64002a',width,height,framerate:rate,bitrate:13400000,latencyMode:'realtime',avc:{format:'avc'}}
   if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('AVC unsupported')
   encoder.configure(config)
   const {f,keys,tiles,frame,world,flow,boats}=window.ptica
   const clips=clip==='district'?[
     ['terrace',{x:164,y:186.65,z:340.28,yaw:Math.PI/2,pitch:-.028},3.4],
     ['haiphong',{x:-257,y:8.06,z:98.35,yaw:Math.atan2(1,.0607),pitch:.002},2.8],
     ['pool',{x:-122,y:19.14,z:-233.75,yaw:0,pitch:0},1.2],
     ['avenue',{x:55.53,y:10.12,z:343,yaw:-.066,pitch:.002},3.5],
     ['bell',{x:-321,y:28.2,z:666,yaw:1.323,pitch:.024},4.1,s=>{keys.left=s>1.15&&s<1.52}]
   ]:clip==='promenade'?[
     ['promenade',{x:302,y:6.52,z:647.91,yaw:Math.atan2(-1,-.0756),pitch:0},3.9],
     ['clockwalk',{x:-99,y:10.78,z:646.95,yaw:Math.atan2(-1,-.074),pitch:0},2.8],
     ['piles',{x:168,y:1.35,z:657.97,yaw:Math.atan2(1,.0756),pitch:0},3.3]
   ]:[
     ['intro',{},5.5,(s)=>{keys.left=s>2.9&&s<3.33}],
     ['street',{x:63,y:11.6,z:448,yaw:-.066,pitch:-.008},5.5],
     ['bridge',{x:-328,y:8.24,z:-25,yaw:-.026,pitch:0},3.4],
     ['ferry',{x:-526,y:19.3,z:810,yaw:.946,pitch:-.043},5.6],
     ['splash',{x:-22,y:11,z:927,yaw:-.635,pitch:-.146},4.5],
     ['island',{x:-199,y:55,z:702,yaw:-2.944,pitch:.016},5.5,s=>{keys.right=s>1.65&&s<2.02}]
   ]
   let n=0
   const sampleRate=48000
   const length=clips.reduce((v,o)=>v+Math.round(o[2]*rate),0)*sampleRate/rate
   const ctx=new OfflineAudioContext(2,length,sampleRate)
   const {soundscape}=await import('/src/audio.js')
   const audio=soundscape(ctx,()=>n/rate)
   audio.enable()
   world.onHit=audio.impact
   const ac={codec:'mp4a.40.2',sampleRate,numberOfChannels:2,bitrate:160000}
   if(!(await AudioEncoder.isConfigSupported(ac)).supported)throw Error('No AAC codec')
   const audioEncoder=new AudioEncoder({output:(chunk,meta)=>mux.addAudioChunk(chunk,meta),error:e=>{error=String(e)}})
   audioEncoder.configure(ac)
   const results=[]
   for(const [key,start,seconds,move] of clips){
     Object.assign(f,{yaw:0,roll:0,turn:0,returning:false,hits:0,lastHit:-1,...(key==='intro'?{yaw:f.yaw}:{}),...start})
     Object.assign(keys,{up:false,down:false,left:false,right:false})
     await tiles.load(f)
     for(let j=0;j<Math.round(seconds*rate);j++){
       if(error)throw Error(error)
       move?.(j/rate)
       frame(1+n*1000/rate)
       audio.update(f,world,flow.near(),boats.jobs)
       const video=new VideoFrame(canvas,{timestamp:Math.round(n*1e6/rate),duration:Math.round(1e6/rate)})
       encoder.encode(video,{keyFrame:j%60===0})
       video.close()
       n++
       if(j===Math.floor(seconds*rate*.48)||j===Math.round(seconds*rate)-1){
          await window.frameWritten(key+'-'+(j<seconds*rate*.6?'mid':'end'),canvas.toDataURL('image/jpeg',.94).split(',')[1])
       }
       if(encoder.encodeQueueSize>5)await encoder.flush()
     }
     results.push({key,hits:f.hits})
   }
   await encoder.flush();encoder.close()
   const rendered=await ctx.startRendering()
   const left=rendered.getChannelData(0),right=rendered.getChannelData(1)
   for(let i=0;i<length;i+=1024){
     const count=Math.min(1024,length-i)
     const data=new Float32Array(2*count)
     data.set(left.subarray(i,i+count));data.set(right.subarray(i,i+count),count)
     for(let j=0;j<count;j++){
       const fade=Math.min(1,(i+j)/5400,(length-i-j)/15400)
       data[j]*=fade;data[count+j]*=fade
     }
     const sample=new AudioData({format:'f32-planar',sampleRate,numberOfFrames:count,numberOfChannels:2,timestamp:Math.round(i*1e6/sampleRate),data})
     audioEncoder.encode(sample);sample.close()
     if(audioEncoder.encodeQueueSize>60)await new Promise(done=>{audioEncoder.ondequeue=()=>{if(audioEncoder.encodeQueueSize<32){audioEncoder.ondequeue=null;done()}}})
   }
   await audioEncoder.flush();audioEncoder.close()
   if(error)throw Error(error)
   mux.finalize()
   const data=new Uint8Array(target.buffer)
   for(let i=0;i<data.length;i+=262144){
     let s=''
     for(let k=i;k<Math.min(i+262144,data.length);k+=8192)s+=String.fromCharCode(...data.subarray(k,k+8192))
     await window.chunk(btoa(s))
   }
   return {n,bytes:data.length,results}
 },clip)
 console.log(stats)
 if(errors.length)throw Error(errors.length+" encoding errors, first "+errors[0])
 await fs.rename(output+'.part',output)
 const ok=await page.evaluate(async({clip,output,duration})=>{
    const v=document.createElement('video');v.muted=true
    v.src='/'+output
    await new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=()=>rej(Error(v.error.message))})
    const ctx=new OfflineAudioContext(2,48000,48000)
    const data=await ctx.decodeAudioData(await (await fetch(v.src)).arrayBuffer())
    const left=data.getChannelData(0)
    let peak=0,at=0
    for(let i=0;i<left.length;i++)if(Math.abs(left[i])>peak){peak=Math.abs(left[i]);at=i/data.sampleRate}
    const sound=clip!=='flight'?peak>.005:peak>=.15&&at>=21.9&&at<=22.5
    if(Math.abs(data.duration-duration)>.10||data.numberOfChannels!==2||!sound)throw Error('Audio verification '+[data.duration,peak,at])
    return [v.videoWidth,v.videoHeight,v.duration,data.numberOfChannels,data.duration,peak,at]
 },{clip,output,duration})
 console.log('decoded',ok)
}finally{await browser?.close();await server.close()}
