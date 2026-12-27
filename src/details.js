import {resource} from './assets.js'
import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {fogGLSL} from './lib.js'
import {blocks} from './blocks.js'
import {RADIUS} from './flight.js'

function marker(entry){
 if(entry.name.startsWith('I3584617109'))return 12
 if(entry.name.startsWith('I3547417111'))return 13
 if(entry.decks&&Object.keys(entry.decks).length)return 10
 if(entry.fixed&&entry.name.startsWith('I'))return 11
 if(entry.fixed)return 8
 const ids=entry.replace
 if(ids.includes(201395))return 9
 if(ids.includes(245638))return 2
 if(ids.includes(207123))return 1
 if(ids.includes(246353)||ids.includes(247137))return 3
 if(ids.includes(269064))return 4
 if(ids.includes(263882))return 5
 if(ids.includes(170151))return 6
 if(ids.includes(130660))return 7
 return 0
}
async function decode(entry,byName){
 const response=await resource('meshes/'+entry.name+'.bin')
 if(!response.ok)throw Error('Missing model '+entry.name)
 const bytes=await response.arrayBuffer()
 const end=4+new DataView(bytes).getUint32(0,true)
 const stream=new Blob([bytes.slice(4,end)]).stream().pipeThrough(new DecompressionStream('gzip'))
 const data=await new Response(stream).arrayBuffer()
 const positions=new Int16Array(data),coords=new Uint16Array(data)
 const count=positions.length/5
 const p=new Float32Array(count*3),uv=new Uint16Array(count*2)
 let first=0
 const g=new T.BufferGeometry()
 const spans=entry.spans||[[entry.name,count]]
 const ids=entry.spans?new Float32Array(count*3):null
 const slots=[]
 for(const [name,length] of spans){
   const source=byName.get(name)
   const [x,y,z]=source.center
   const code=marker(source)
   const top=Math.max(.1,source.top)
   for(let i=first;i<first+length;i++){
     p[i*3]=x+positions[i*5]/100
     p[i*3+1]=y+positions[i*5+1]/100
     p[i*3+2]=z+positions[i*5+2]/100
     uv[i*2]=coords[i*5+3];uv[i*2+1]=coords[i*5+4]
     if(ids){ids[3*i]=top;ids[3*i+1]=code;ids[3*i+2]=source.grade}
   }
   if(ids)slots.push({source,first,length,top})
   first+=length
 }
 if(first!==count)throw Error('Geometry span mismatch')
 g.setAttribute('position',new T.BufferAttribute(p,3))
 g.setAttribute('uv',new T.BufferAttribute(uv,2,true))
 if(ids)g.setAttribute('identity',new T.BufferAttribute(ids,3).setUsage(T.DynamicDrawUsage))
 g.computeBoundingBox()
 const tex=new T.Texture(await createImageBitmap(new Blob([bytes.slice(end)],{type:'image/webp'})))
 tex.flipY=false;tex.anisotropy=4;tex.needsUpdate=true
 return {g,tex,slots}
}
function material(tex,entry){
 return new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{photo:{value:tex},fixedId:{value:entry.spans?null:new T.Vector3(entry.top,marker(entry),entry.grade)}},
   vertexShader:`
    varying vec3 vW;
    varying vec2 vU;
    varying vec3 objectId;
    ${entry.spans?'attribute vec3 identity;':'uniform vec3 fixedId;'}
    void main(){
      objectId=${entry.spans?'identity':'fixedId'};
      vW=position;vU=uv;
      gl_Position=objectId.x<0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec3 vW;
    varying vec2 vU;
    varying vec3 objectId;
    uniform sampler2D photo;
    ${fogGLSL}
    float hash(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    void main(){
      float height=objectId.x;
      float clockTower=1.-step(.5,abs(objectId.y-2.));
      float auditorium=1.-step(.5,abs(objectId.y-1.));
      vec3 normal=normalize(cross(dFdx(vW),dFdy(vW)));
      vec3 src=texture2D(photo,vU).rgb;
      float light=dot(src,vec3(.26,.62,.12));
      float wall=1.-smoothstep(.24,.77,abs(normal.y));
      float level=vW.y-objectId.z;
      float nearStreet=exp(-abs(level-2.4)*.139);
      float silver=smoothstep(.57,.93,light);
      vec3 base=src*vec3(.438,.498,.644)*(.72+.20*normal.x-.11*normal.z);
      base+=vec3(.10,.093,.083)*silver;
      base+=.025*vec3(.35,.70,1.);
      base+=src*nearStreet*vec3(.29,.153,.081);
      vec2 coord=vec2(abs(normal.x)>abs(normal.z)?vW.z:vW.x,level-4.1);
      float pitch=mix(3.15,3.68,smoothstep(58.,132.,height));
      vec2 uv=coord/vec2(2.74,pitch);
      vec2 aa=clamp(fwidth(uv)*.58,vec2(.004),vec2(.23));
      vec2 index=floor(uv);
      float h=hash(index+vec2(13.2,86.4));
      float row=hash(vec2(floor(uv.y),floor(height)));
      float illuminated=smoothstep(.56,.75,h+row*.17-.09)*(.45+.86*hash(index*4.8+11.));
      float warmth=hash(floor(index*vec2(.52,1.))+17.);
      float variance=hash(index*3.5+5.2);
      vec2 window=abs(fract(uv)-.5);
      float mask=(1.-smoothstep(.32-aa.y,.32+aa.y,window.y))*(1.-smoothstep(.414-aa.x,.414+aa.x,window.x));
      vec3 tint=mix(vec3(.96,.70,.42),vec3(.61,.83,1.),smoothstep(.32,.78,warmth));
      tint=mix(tint,vec3(.98,.86,.70),variance*.61);
      float darkGlass=(1.-smoothstep(.32,.55,light))*smoothstep(.063,.23,light);
      float mullion=1.-smoothstep(.009-aa.x,.009+aa.x,abs(fract(uv.x)-.51));
      float transom=1.-smoothstep(.009-aa.y,.009+aa.y,abs(fract(uv.y)-.68));
      float close=1.-smoothstep(60.,230.,distance(cameraPosition,vW));
      mask*=1.-.87*max(mullion,transom)*close;
      vec3 view=normalize(cameraPosition-vW);
      vec2 room=fract(uv)+vec2(abs(normal.x)>abs(normal.z)?view.z:view.x,view.y)*.22;
      float curtain=.58+.42*smoothstep(.04,.16,abs(room.x-variance*.26-.18));
      float blind=1.-.5*smoothstep(variance*.69+.23,variance*.69+.25,fract(uv.y));
      float interior=.62+.3*smoothstep(.2,.83,room.y);
      float lighting=mix(.9,curtain*interior,close)*blind;
      float roomLight=smoothstep(3.96,4.36,level)*(1.-smoothstep(height-.88,height,vW.y));
      float illuminatedWall=wall*(1.-auditorium)*roomLight;
      if(abs(objectId.y-3.)<.5)illuminatedWall=0.;
      if(objectId.y>5.5)illuminatedWall*=.23;
      if(abs(objectId.y-4.5)<1.)tint=mix(tint,vec3(1.,.79,.56),.65);
      base+=illuminatedWall*tint*mask*illuminated*darkGlass*.815*lighting;
      base+=wall*src*nearStreet*smoothstep(.42,.84,light)*vec3(.12,.11,.053);
      base-=nearStreet*max(base-.49,0.)*.52;
      base+=wall*nearStreet*src*src*vec3(.24,.19,.12);
      base+=vec3(.05,.052,.105)*wall*pow(1.-abs(dot(normal,normalize(vW-cameraPosition))),3.);
      float silhouette=exp(-max(0.,height-vW.y)*.32);
      if(height>80.)base+=wall*vec3(.113,.156,.204)*silhouette;
      if(auditorium>.5){
        float pool=pow(.5+.5*cos(vW.x*.38+vW.z*.22),4.);
        float wash=exp(-abs(vW.y-8.)*.054);
        base+=wall*vec3(.40,.19,.11)*wash*(.37+pool);
        base+=wall*vec3(.084,.042,.02);
      }
      if(abs(objectId.y-3.)<.5){
        vec2 local=vW.xz-vec2(35.,516.6);
        float dome=1.-smoothstep(23.5,28.2,length(local*vec2(.82,1.)));
        float beam=.60+.40*pow(.5+.5*cos(atan(local.x,local.y)*12.),3.);
        float flood=exp(-abs(vW.y-6.)*.10)*beam;
        base+=dome*(vec3(.31,.228,.118)*flood+vec3(.04,.046,.061)*max(0.,normal.y));
        base+=dome*vec3(.146,.1,.043)*exp(-abs(vW.y-4.37)*4.);
      }
      if(abs(objectId.y-4.)<.5){
        float column=pow(.5+.5*cos(coord.x*1.47),2.);
        float masonry=smoothstep(.11,.62,light);
        float wash=.32+.53*exp(-abs(vW.y-12.)*.071)+.44*exp(-abs(vW.y-38.)*.13);
        base+=masonry*wall*vec3(.499,.347,.154)*wash*(.56+column*.44);
        base+=wall*vec3(.33,.22,.12)*exp(-abs(vW.y-38.7)*2.3);
      }
      if(abs(objectId.y-5.)<.5){
        base+=wall*vec3(.31,.20,.085)*smoothstep(.25,.82,light)*(.33+smoothstep(94.,120.,vW.y));
      }
      if(objectId.y>5.5){
        base+=vec3(.11,.116,.13)*silver;
        base+=wall*vec3(.21,.26,.29)*exp(-abs(vW.y-30.7)*2.);
      }
      if(objectId.y>6.5){
        float masonry=smoothstep(.09,.64,light);
        float wash=exp(-abs(vW.y-36.)*.098);
        base=src*vec3(.74,.765,.838)*(.71+.16*normal.z-.12*normal.x);
        base+=vec3(.20,.109,.045)*wash*(.18+.64*masonry);
        base+=vec3(.082,.052,.022)*exp(-abs(vW.y-45.7)*3.);
        base+=vec3(.024,.048,.053)*max(0.,normal.y);
      }
      if(abs(objectId.y-8.)<.5){
        float amber=.5+.5*cos(vW.x*.24+vW.z*.14);
        base=src*vec3(.55,.58,.69)*(.74+.23*normal.y+.09*normal.x);
        base+=src*vec3(.18,.095,.036)*amber;
        base+=vec3(.019,.033,.052)*max(normal.y,0.);
      }
      if(abs(objectId.y-9.)<.5){
        float edge=exp(-abs(vW.y-7.2)*1.38);
        float strip=exp(-abs(vW.y-15.3)*3.);
        float spot=pow(.5+.5*cos((vW.x*.978-vW.z*.204)*.429),4.);
        base=src*vec3(.55,.61,.74)*(.73+.18*normal.y);
        base+=wall*(vec3(.37,.232,.117)*edge+vec3(.098,.123,.15)*strip)*smoothstep(.11,.53,light);
        base+=wall*vec3(.38,.2,.08)*spot*exp(-abs(vW.y-5.)*.435);
        base+=wall*vec3(.132,.105,.081)*silver;
        base-=max(base-.414,0.)*.48;
      }
      if(objectId.y>9.5){
        float face=max(0.,normal.y);
        float sunset=pow(.5+.5*cos(vW.x*.136+vW.z*.245),3.);
        base=src*vec3(.48,.512,.62)*(.7+.25*face)+vec3(.039,.04,.06);
        base+=vec3(.113,.062,.027)*sunset;
        if(objectId.y<10.5){
          float grain=hash(floor(vW.xz*36.))-.5;
          float closeRoad=1.-smoothstep(12.,55.,distance(cameraPosition,vW));
          vec3 tar=vec3(.174,.164,.186)+.028*grain*closeRoad;
          tar+=vec3(.062,.054,.039)*sunset;
          tar+=vec3(.058,.077,.115)*pow(1.-abs(view.y),6.);
          // Remove vehicles baked into the daytime image on the road bed.
          base=mix(base,tar,smoothstep(.79,.95,face));
        }
      }
      if(abs(objectId.y-7.)<.5)base-=max(base-.42,0.)*.47;
      if(objectId.y>11.5){
        // The old orthophoto includes blurred shadows in daylight. Lay
        // fine paving only on horizontal surfaces at the two deck levels.
        bool avenue=objectId.y<12.5;
        float deckY=avenue?4.81:9.05;
        vec2 along=vec2(.99715,-.0755);
        vec2 q=vW.xz-(avenue?vec2(161.,658.5):vec2(-95.35,646.52));
        if(avenue&&vW.x>315.){along=vec2(.649,-.761);q=vW.xz-vec2(313.9,646.93);}
        vec2 st=vec2(dot(q,along),dot(q,vec2(-along.y,along.x)));
        vec2 joints=st/vec2(.9,.45);
        joints.x+=.5*mod(floor(joints.y),2.);
        vec2 w=clamp(fwidth(joints),vec2(.005),vec2(.35));
        vec2 line=smoothstep(.488-w*.5,.488+w*.5,abs(fract(joints)-.5));
        float tile=hash(floor(joints));
        float grit=hash(floor(st*92.))-.5;
        float pool=pow(.5-.5*cos(st.x*.49),4.)*exp(-abs(st.y+4.8)*.21);
        float spots=pow(.5+.5*cos(st.x*.132+2.26),9.);
        vec3 stone=mix(vec3(.218,.198,.223),vec3(.31,.29,.31),tile*.37+.32);
        stone*=1.-max(line.x,line.y)*.41*close;
        stone+=vec3(.035,.051,.073)*pow(1.-abs(view.y),3.);
        stone+=vec3(.177,.113,.049)*pool+vec3(.045,.04,.061)*spots;
        stone+=vec3(.022*grit)*(1.-smoothstep(4.,17.,distance(cameraPosition,vW)));
        stone*=.88+.12*light;
        float paving=smoothstep(.94,.995,normal.y)*(1.-smoothstep(.055,.19,abs(vW.y-deckY)));
        base=mix(base,stone,paving);
        if(avenue){
           float canopy=smoothstep(8.45,9.05,vW.y);
           float rim=exp(-abs(vW.y-10.10)*4.6);
           base+=canopy*vec3(.211,.16,.095)*(.67+.52*rim);
           base+=wall*vec3(.42,.27,.111)*exp(-abs(vW.y-5.735)*14.);
        }
      }
      if(clockTower>.5){
        base=src*vec3(.97,.84,.72)*(.55+.22*max(0.,normal.x)+.25*max(0.,normal.z));
        base+=max(0.,light-.62)*vec3(.55,.46,.41);
      }
      gl_FragColor=vec4(haze(base,vW),1.);
    }`
 })
}

function resolveMesh(item,f,hit){
 const p=item.v.set(f.x,f.y,f.z)
 if(item.g.boundingBox.distanceToPoint(p)>RADIUS)return
 const contact=item.tree.closestPointToPoint(p,item.contact,0,RADIUS)
 // maxThreshold prunes whole BVH nodes. A triangle in a node that touches
 // the sphere may still be metres away, even if it is the nearest result.
 if(!contact||contact.distance>=RADIUS)return
 const n=p.sub(contact.point).normalize()
 if(n.lengthSq()<.5)return
 const move=RADIUS+.003-contact.distance
 f.x+=n.x*move;f.y+=n.y*move;f.z+=n.z*move
 const dir=item.vel.set(Math.sin(f.yaw)*Math.cos(f.pitch),Math.sin(f.pitch),-Math.cos(f.yaw)*Math.cos(f.pitch))
 const dot=dir.dot(n)
 if(dot>=0)return
 dir.addScaledVector(n,-dot*(dot<-.90||Math.abs(n.y)>.66?2:1.04)).normalize()
 f.pitch=Math.asin(T.MathUtils.clamp(dir.y,-1,1))
 if(Math.abs(dir.x)+Math.abs(dir.z)>.001)f.yaw=Math.atan2(dir.x,-dir.z)
 hit('surface')
}

// Keep the survey mesh, collision surface and textured material in sync.
// All other footprints stay in a single batched mesh per city sector. A
// missing asset leaves the original geometry and its collision in place.
export function detailedDistrict(scene,entries,district,mat,world,renderer,overview=[],structures=[]){
 for(const e of entries)e.grade=world.level(e.center[0],e.center[2])
 const handoff=blocks(district.buildings,mat,scene,true)
 const replace=new Set(entries.flatMap(o=>o.replace))
 const basic=district.buildings.filter(o=>!replace.has(o[6]))
 const live=new Map(),pinned=new Map(),failures=new Set(),visits=new Set()
 const MAX_PIXELS=94*1024*1024, MAX_TRI=490000
 const byName=new Map(entries.map(e=>[e.name,e])),distant=new Map()
 let initial=null
 function advance(){
   if(initial)initial.report(++initial.completed/initial.total)
 }
 function showLow(entry,enabled){
    const set=distant.get(entry)
    if(set)set(enabled)
    else for(const id of entry.replace)handoff(id,enabled)
 }
 // Overlap independent HTTP requests without holding all textures in memory.
 // A local single-file copy does not pay network latency.
 async function parallel(list,read){
   let next=0
   await Promise.all(Array.from({length:globalThis.pticaBundle?1:3},async()=>{
     while(next<list.length)await read(list[next++])
   }))
 }
 async function loadOverview(){
   await parallel(structures,async entry=>{
     try{
       entry.grade=3.1;byName.set(entry.name,entry)
       const {g,tex}=await decode(entry,byName)
       const mesh=new T.Mesh(g,material(tex,entry))
       renderer.initTexture(tex)
       pinned.set(entry,{g,tex,mesh,tree:new MeshBVH(g),v:new T.Vector3(),vel:new T.Vector3(),contact:{}})
       scene.add(mesh)
     }catch(error){failures.add(entry.name);console.warn('Structure unavailable',entry.name,error.message)}
     advance()
   })
   await parallel(overview,async sheet=>{
     try{
       const {g,tex,slots}=await decode(sheet,byName)
       const attr=g.attributes.identity
       renderer.initTexture(tex)
       const mesh=new T.Mesh(g,material(tex,sheet))
       let visible=0
       for(const {source,first,length,top} of slots){
         let shown=true
         visible++
         distant.set(source,enable=>{
           if(enable===shown)return
           shown=enable
           visible+=shown?1:-1
           mesh.visible=visible>0
           const value=enable?top:-1
           for(let i=first*3;i<(first+length)*3;i+=3)attr.array[i]=value
           attr.addUpdateRange(first*3,length*3)
           attr.needsUpdate=true
         })
         for(const id of source.replace)handoff(id,false)
         if(live.has(source))showLow(source,false)
       }
       scene.add(mesh)
     }catch(err){
       failures.add(sheet.name)
       console.warn('Distant geometry unavailable:',sheet.name,err.message)
     }
     advance()
   })
 }
 let started=null
 meshContacts(world,live,pinned)
 let want=new Set(),queue=[],running=null,lastX=Infinity,lastZ=Infinity
 function release(entry,item){
    scene.remove(item.mesh)
    item.g.dispose()
    item.tex.dispose()
    item.tex.image.close?.()
    item.mesh.material.dispose()
    showLow(entry,true)
    for(const id of entry.replace)world.disabled.delete(id)
    live.delete(entry)
 }
 async function request(entry){
    const {g,tex}=await decode(entry,byName)
    if(!want.has(entry)){g.dispose();tex.dispose();tex.image.close?.();return}
    const item={g,tex,tree:new MeshBVH(g),v:new T.Vector3(),vel:new T.Vector3(),contact:{}}
    const mesh=new T.Mesh(g,material(tex,entry))
    item.mesh=mesh
    renderer.initTexture(tex)
    showLow(entry,false)
    for(const id of entry.replace){
      // The Star Ferry quay has an enclosed concourse. Keep the official
      // interior volume solid in addition to the scanned awnings and rails.
      if(id!==205518)world.disabled.add(id)
    }
    scene.add(mesh)
    live.set(entry,item)
    visits.add(entry.name)
 }
 function plan(f){
    lastX=f.x;lastZ=f.z
    const ranking=entries.map(entry=>{
       const [xa,za,xb,zb]=entry.box
       const d=Math.hypot(Math.max(xa-f.x,0,f.x-xb),Math.max(za-f.z,0,f.z-zb))
       const score=d-Math.min(entry.top,150)*.61-(entry.priority?110:0)-(live.has(entry)?42:0)
       return {entry,d,score}
    }).sort((a,b)=>a.score-b.score)
    let pixels=0,triangles=0
    want=new Set()
    for(const {entry,d} of ranking){
       if(failures.has(entry.name))continue
       if(d>72&&(pixels+entry.pixels>MAX_PIXELS||triangles+entry.triangles>MAX_TRI))continue
       pixels+=entry.pixels;triangles+=entry.triangles
       want.add(entry)
    }
    for(const [entry,item] of live)if(!want.has(entry))release(entry,item)
    queue=[...want].filter(e=>!live.has(e))
 }
 const stats=()=>({loaded:live.size,distant:distant.size,available:entries.length,visited:visits.size,structures:pinned.size,failures:[...failures]})
 const pending=new Set()
 async function worker(){
      while(queue.length){
        const entry=queue.shift()
        if(!live.has(entry)&&!pending.has(entry)&&!failures.has(entry.name)){
          pending.add(entry)
          try{await request(entry)}
          catch(e){console.warn('Geometry fallback:',entry.name,e.message);failures.add(entry.name)}
          finally{pending.delete(entry)}
          advance()
          // Once airborne, spread texture uploads across frames. At startup
          // the async decoder can run continuously behind the cover.
          if(!initial)await new Promise(resolve=>setTimeout(resolve,12))
        }
      }
 }
 async function work(){
    try{
      const count=globalThis.pticaBundle?1:initial?5:2
      await Promise.all(Array.from({length:count},worker))
      return stats()
    }finally{running=null}
 }
 function load(f,report=()=>{}){
   if(Math.hypot(lastX-f.x,lastZ-f.z)>32)plan(f)
   if(!started)initial={report,completed:0,total:structures.length+overview.length+queue.length}
   if(!running&&queue.length)running=work()
   if(!started){
     started=loadOverview()
     return Promise.all([started,running]).then(()=>{initial=null;return stats()})
   }
   return running||null
 }
 return {load,basic,stats}
}

export function meshContacts(world,live,pinned=[]){
 // Triangulated canopies and pier roofs may create recesses. Choose a
 // clear outward course after several distinct impacts in the same space.
 const ray=new T.Ray(),ball=new T.Sphere(new T.Vector3(),40)
 world.depart=f=>{
   ray.origin.set(f.x,f.y,f.z)
   ball.center.copy(ray.origin)
   const nearby=[...live.values(),...pinned.values()].filter(o=>o.g.boundingBox.intersectsSphere(ball))
   let best=-1,result=null
   for(let k=0;k<112;k++){
      const dy=1-2*(k+.5)/112,s=Math.sqrt(1-dy*dy),a=k*2.399963
      ray.direction.set(s*Math.sin(a),dy,-s*Math.cos(a))
      let clear=dy<0?Math.min(40,(f.y-world.floor(f.x,f.z)-.5)/-dy):40
      for(const item of nearby){
         if(!ray.intersectsBox(item.g.boundingBox))continue
         const nearest=item.tree.raycastFirst(ray,T.DoubleSide,0,clear)
         if(nearest)clear=nearest.distance
      }
      for(let d=.32;d<Math.min(5,clear);d+=.53){
        const q=ray.at(d,ball.center)
        if(nearby.some(item=>item.g.boundingBox.distanceToPoint(q)<.49&&item.tree.closestPointToPoint(q,item.contact,0,.46)?.distance<.46)){
           clear=d;break
        }
      }
      const score=clear*(1.04+dy*.26+.08*Math.cos(f.yaw-a)+.1*Math.sin(f.hits*2.1+a))
      if(score>best&&clear>6){best=score;result=[a,Math.asin(dy)]}
   }
   if(!result)return false
   f.yaw=result[0];f.pitch=result[1]
   return true
 }
 const old=world.resolve
 world.resolve=(f,x,y,z,hit)=>{
   old(f,x,y,z,hit)
   for(const item of live.values())resolveMesh(item,f,hit)
   for(const item of pinned.values())resolveMesh(item,f,hit)
 }
}
