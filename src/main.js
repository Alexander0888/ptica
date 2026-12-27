import {terminal} from './terminal.js'
import {landmarks,landmarkPlan,terracePool} from './landmarks.js'
import {promenade} from './promenade.js'
import {park,parkPaths} from './park.js'
import {ponds} from './ponds.js'
import {mobileObstacles} from './mobile.js'
import {display} from './display.js'
import {shops} from './shops.js'
import {roofs} from './roofs.js'
import {skyline} from './skyline.js'
import {resource} from './assets.js'
import {ships,gulls} from './harbour.js'
import {detailedDistrict} from './details.js'
import {soundscape} from './audio.js'
import {neon} from './neon.js'
import {traffic} from './traffic.js'
import {bridgeData} from './bridges.js'
import {streetLife} from './street-life.js'
import {pilot,step,STEP} from './flight.js'
import {makeWorld} from './collision.js'
import {lens} from './lens.js'
import * as T from 'three'
import {sky,makeNoise,relief} from './sky.js'
import {ground,lights} from './ground.js'
import {sea} from './sea.js'
import {blocks,blockMaterial} from './blocks.js'
const params=new URLSearchParams(location.search)
const read=async file=>(await resource(file+'.json')).json()
const loading=document.querySelector('#loading')
const meter=document.querySelector('#meter')
function progress(fraction){
 meter.style.transform='scaleX('+fraction+')'
 meter.parentElement.setAttribute('aria-valuenow',Math.round(100*fraction))
}
async function start(){
 progress(.06)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.12,17000)
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:params.has('capture')})
 document.body.appendChild(renderer.domElement)
 const screen=display(renderer,camera,params.has('capture'))
 const [district,s,bay,far,dem,models,overview,surface,frontage]=await Promise.all(['district','streets','bay','distance','relief','models','overview','surface','frontage'].map(read))
 s.surface=surface
 const [structures,canopy,roadmarks,timetable]=await Promise.all([read('structures'),read('canopy'),read('roadmarks'),read('timetable')])
 progress(.21)
 s.timetable=timetable
 s.roadmarks=roadmarks
 s.canopy=canopy
 s.measured=new Set(structures.flatMap(q=>q.replaceRoads||[]))
 s.trafficGrades=Object.assign({},...structures.map(q=>q.decks))
 const noise=makeNoise(),time={value:0}
 sky(scene,noise,time)
 relief(scene,dem,noise)
 const pathways=parkPaths(s)
 const plan=landmarkPlan(district,models)
 landmarks(scene,plan,time)
 if(plan.ids.has(287713))s.roofPool={paths:[terracePool],y:183.524}
 const wharf=terminal(scene,s,time,lights)
 const lake=ponds(scene,s,time,noise)
 const boats=ships(scene,time,noise),birds=gulls(scene,time)
 const reflect=sea(scene,noise,time,params.has('capture'))
 const mat=blockMaterial()

 skyline(scene,bay,time)
 blocks(bay,mat,scene)
 blocks(far,mat,scene)
 if(frontage.bases.length)blocks(frontage.bases,mat,scene,true)
 const render=lens(renderer)
 const draw=()=>{reflect(renderer,camera);lake.reflect(renderer,camera);return render(scene,camera)}
 const view=async (x=-124,y=368,z=28,tx=138,ty=45,tz=684,fov=70)=>{
   camera.fov=fov;camera.updateProjectionMatrix()
   camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);flow.update(time.value,{x,y,z})
   await tiles.load({x,z})
   return draw(scene,camera)
 }
 const bridges=bridgeData(s,structures)
 promenade(scene,bridges.promenade,time,lights)
 const audio=soundscape()
 const support=frontage.bases.map(([paths,b,h])=>[paths,b,h,'wall'])
 const f=pilot(),world=makeWorld(district,s,[...bridges.solids,...support,...wharf,...plan.solids],audio.impact),keys={}
 const other={...district,buildings:district.buildings.filter(row=>!plan.ids.has(row[6]))}
 const tiles=detailedDistrict(scene,models,other,mat,world,renderer,overview,structures)
 const shadows=[]
 const detail=streetLife(scene,s,bridges,world,time,shadows)
 detail.park=park(scene,s,world,time,pathways,shadows)
 ground(s,district.buildings,scene,noise,pathways,shadows)
 detail.signs=neon(scene,{buildings:tiles.basic},world,time,frontage.boards)
 detail.shops=shops(scene,s,tiles.basic,world,time,frontage.stores)
 roofs(scene,tiles.basic,world,time)
 const flow=traffic(scene,s,time,world)
 mobileObstacles(world,flow.obstacles,boats.jobs,time)
 detail.traffic=flow.counts
 const controls={ArrowRight:'right',ArrowLeft:'left',ArrowUp:'up',ArrowDown:'down'}
 const press=(e,value)=>{
   if(value&&!e.repeat){audio.enable();if(e.code==='KeyM')audio.mute()}
   if(controls[e.code]){e.preventDefault();keys[controls[e.code]]=value}
 }
 window.addEventListener('pointerdown',audio.enable)
 window.addEventListener('keydown',e=>press(e,true))
 window.addEventListener('keyup',e=>press(e,false))
 window.addEventListener('blur',()=>{for(const k in keys)keys[k]=false})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.suspend();else if(audio.state()!=='idle')audio.enable();prev=0})
 let prev=0,lag=0
 function frame(t){
   if(prev)screen.sample(t,t-prev)
   lag+=Math.max(0,Math.min(.2,(t-(prev||t))*.001))
   prev=t
   while(lag>=STEP){
     step(f,keys,world)
     lag-=STEP
   }
   time.value=f.elapsed
   boats.update(time.value);birds(time.value)
   flow.update(time.value,f)
   audio.update(f,world,flow.near(),boats.jobs)
   if(time.value>.1)tiles.load(f)
   camera.position.set(f.x,f.y,f.z)
   camera.rotation.set(f.pitch,-f.yaw,-f.roll,'YXZ')
   return draw()
 }
 progress(.4)
 const loaded=tiles.load(f,part=>progress(.4+.59*part))
 detail.models=await loaded
 const info=frame(0)
 progress(1)
 window.ptica={screen,flow,tiles,boats,loaded,view,info,detail,ready:true,f,frame,world,keys,audio}
 if(params.has('capture'))Object.assign(window.ptica,{scene,camera,renderer,draw})
 loading.hidden=true
 if(!params.has('capture'))renderer.setAnimationLoop(frame)
}
start().catch(e=>{loading.textContent='Не удалось загрузить город. '+e.message; console.error(e)})
