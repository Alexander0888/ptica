import {elevation} from './surface.js'
import {inside,edge,RADIUS} from './flight.js'
export function contains(paths,x,z){
  return inside(x,z,paths[0])&&!paths.slice(1).some(p=>inside(x,z,p))
}
export function wallBase(b,kind){return (kind==='Podium'||b<17)?Math.min(b,1):b-.15}
export function spatial(){
  const cells=new Map()
  const cell=v=>Math.floor(v/24)
  const key=(i,j)=>i*65536+j
  const lookup=(x,z)=>cells.get(key(cell(x),cell(z)))||[]
  function add(paths,lo,hi,kind='wall',id=0){
    const p=paths[0]
    let xa=Infinity,za=Infinity,xb=-Infinity,zb=-Infinity
    for(let i=0;i<p.length;i+=2){
      xa=Math.min(xa,p[i]);xb=Math.max(xb,p[i])
      za=Math.min(za,p[i+1]);zb=Math.max(zb,p[i+1])
    }
    const item={id,paths,lo,hi,kind,xa,za,xb,zb}
    for(let i=cell(xa-1);i<=cell(xb+1);i++)for(let j=cell(za-1);j<=cell(zb+1);j++){
      const k=key(i,j)
      if(!cells.has(k))cells.set(k,[])
      cells.get(k).push(item)
    }
  }
  return {add,lookup}
}

export function makeWorld(district,streets,extra=[],onHit){
  const grid=spatial(),disabled=new Set()
  for(const [paths,b,h,kind,,,id] of district.buildings)grid.add(paths,wallBase(b,kind),h,'wall',id)
  for(const [paths,b,h,type] of extra)grid.add(paths,b,h,type)
  const shore=[...streets.land,...streets.piers]
  const level=(x,z)=>elevation(streets,x,z)
  function floor(x,z){return shore.some(p=>contains(p,x,z))?level(x,z):0}
  function resolve(f,oldX,oldY,oldZ,hit){
    for(let pass=0;pass<4;pass++){
      let contact=false
      for(const obj of grid.lookup(f.x,f.z)){
        if(disabled.has(obj.id))continue
        const {paths,lo,hi,xa,xb,za,zb,kind}=obj
        if(f.y>=hi+RADIUS||f.y<=lo-RADIUS||f.x<xa-RADIUS||f.x>xb+RADIUS||f.z<za-RADIUS||f.z>zb+RADIUS)continue
        const isInside=contains(paths,f.x,f.z)
        let best=edge(f.x,f.z,paths[0])
        for(let j=1;j<paths.length;j++){
          const d=edge(f.x,f.z,paths[j])
          if(d.distance<best.distance)best=d
        }
        if(!isInside&&best.distance>=RADIUS)continue
        if(oldY>=hi+RADIUS-.0001){
          f.y=hi+RADIUS+.001
          f.pitch=Math.max(.05,Math.abs(f.pitch));hit('roof')
        }else if(oldY<=lo-RADIUS+.0001){
          f.y=lo-RADIUS-.001
          f.pitch=-Math.max(.05,Math.abs(f.pitch));hit('under')
        }else{
          const normal=isInside?-1:1
          let nx=best.nx*normal,nz=best.nz*normal
          if(!nx&&!nz){
            const d=Math.hypot(f.x-oldX,f.z-oldZ)||1
            nx=(oldX-f.x)/d;nz=(oldZ-f.z)/d
          }
          const push=RADIUS+.002-best.distance*normal
          f.x+=push*nx;f.z+=push*nz
          const dx=Math.sin(f.yaw),dz=-Math.cos(f.yaw)
          const dot=dx*nx+dz*nz
          if(dot<0){
            const impact=dot<-.9
            const bounce=impact?2:1.025
            f.yaw=Math.atan2(dx-bounce*dot*nx,-dz+bounce*dot*nz)
            f.turn*=.16
            hit(kind)
          }
        }
        contact=true
      }
      if(!contact)return
    }
    // A concave corner can require incompatible wall normals. Retrace
    // the last safe substep instead of nudging through either facade.
    if(grid.lookup(f.x,f.z).some(o=>!disabled.has(o.id)&&f.y>o.lo&&f.y<o.hi&&contains(o.paths,f.x,f.z))){
      f.x=oldX;f.y=oldY;f.z=oldZ
      f.yaw+=Math.PI
    }
  }
  return {disabled,ceiling:(district.tallest[1]==='The Masterpiece'?257:district.tallest[0])*2,boundary:district.boundary.flat(),floor,level,grid,resolve,onHit}
}
