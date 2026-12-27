import {passBy} from './acoustics.js'
import {rng} from './lib.js'

// All sounds are local, generated with Web Audio. A gesture is needed to
// unlock the context. No autoplay workarounds, music or downloaded tracks.
export function soundscape(offline,clock){
 let ctx,main,noise,wind,traffic,foam,air,hull,engine,tyres,panner,muted=false
 function enable(){
   if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
   const Audio=window.AudioContext||window.webkitAudioContext
   if(!Audio)return
   ctx=offline||new Audio()
   main=ctx.createGain();main.gain.value=muted?0:.61
   const limiter=ctx.createDynamicsCompressor()
   main.connect(limiter);limiter.connect(ctx.destination)
   noise=ctx.createBuffer(2,ctx.sampleRate*6,ctx.sampleRate)
   const r=rng(118)
   for(let k=0;k<2;k++){
     const data=noise.getChannelData(k)
     for(let j=0;j<data.length;j++)data[j]=r()*2-1
   }
   function band(freq,type,q,level,offset,out=main){
     const src=ctx.createBufferSource();src.buffer=noise;src.loop=true
     const filter=ctx.createBiquadFilter()
     filter.type=type;filter.frequency.value=freq;filter.Q.value=q
     const gain=ctx.createGain();gain.gain.value=level
     src.connect(filter);filter.connect(gain);gain.connect(out);src.start(0,offset)
     return {filter,gain:gain.gain}
   }
   wind=band(370,'lowpass',.45,.34,0)
   traffic=band(134,'bandpass',.96,0,1.1)
   foam=band(1350,'bandpass',.75,0,2.3)
   air=band(820,'highpass',.38,.009,3.6)
   hull=band(65,'lowpass',1.8,0,4.7)
   panner=ctx.createStereoPanner()
   panner.connect(main)
   engine=band(104,'bandpass',4.8,0,.37,panner)
   tyres=band(660,'bandpass',.9,0,3.1,panner)
   if(!offline)ctx.resume().catch(()=>{})
 }
 function impact(type){
   if(!ctx||muted)return
   const t=clock?clock():ctx.currentTime
   const gain=ctx.createGain()
   gain.gain.setValueAtTime(.0001,t)
   gain.gain.exponentialRampToValueAtTime(.65,t+.007)
   gain.gain.exponentialRampToValueAtTime(.0002,t+.38)
   gain.connect(main)
   const tone=ctx.createOscillator()
   tone.type='triangle'
   tone.frequency.setValueAtTime(type==='water'?128:189,t)
   tone.frequency.exponentialRampToValueAtTime(31,t+.21)
   tone.connect(gain);tone.start(t);tone.stop(t+.41)
   const crunch=ctx.createBufferSource();crunch.buffer=noise
   const filter=ctx.createBiquadFilter();filter.type='lowpass'
   filter.frequency.setValueAtTime(type==='water'?5100:2650,t)
   filter.frequency.exponentialRampToValueAtTime(160,t+.25)
   crunch.connect(filter);filter.connect(gain);crunch.start(t);crunch.stop(t+.4)
 }
 function update(f,world,road,boats){
   if(!ctx)return
   const t=clock?clock():ctx.currentTime
   const near=Math.exp(-f.y*.014),atSea=world.floor(f.x,f.z)===0
   const set=(p,v)=>p.setTargetAtTime(v,t,.22)
   set(wind.gain,.39+.13*Math.abs(f.turn)+.03*Math.sin(f.elapsed*.76))
   set(wind.filter.frequency,320+Math.abs(f.turn)*140+Math.abs(f.pitch)*70)
   set(traffic.gain,near*(atSea?.05:.47))
   set(traffic.filter.frequency,104+37*Math.sin(f.elapsed*.97))
   set(foam.gain,atSea?near*(.072+.042*Math.sin(f.elapsed*1.54)):.001)
   set(hull.gain,atSea?.29*near:0)
   set(air.gain,.008+Math.abs(f.roll)*.011)
   const voice=passBy(f,road,boats)
   const approach=(param,v)=>param.setTargetAtTime(v,t,.063)
   if(voice){
      approach(panner.pan,voice.pan)
      approach(engine.filter.frequency,voice.hz)
      approach(tyres.filter.frequency,voice.hz*6.3)
   }
   approach(engine.gain,voice?voice.level*1.49:0)
   approach(tyres.gain,voice?voice.level*.195:0)
 }
 function mute(){
   muted=!muted
   if(ctx)main.gain.setTargetAtTime(muted?0:.61,clock?clock():ctx.currentTime,.045)
 }
 function suspend(){if(ctx?.state==='running')ctx.suspend().catch(()=>{})}
 return {enable,impact,update,mute,suspend,state:()=>ctx?.state||'idle'}
}
