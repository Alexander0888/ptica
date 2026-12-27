import {MeshBVH} from 'three-mesh-bvh'
import {Vector3,Scene} from 'three'
import {geometryOf} from './geometry.js'
import {meshContacts} from '../src/details.js'
import {terminal} from '../src/terminal.js'
import {landmarkPlan} from '../src/landmarks.js'
import models from '../public/models.json' with{type:'json'}
import {bridgeData} from '../src/bridges.js'
import {makeWorld} from '../src/collision.js'
import structures from '../public/structures.json' with{type:'json'}
import fronts from '../public/frontage.json' with{type:'json'}
import surface from '../public/surface.json' with{type:'json'}
import d from '../public/district.json' with{type:'json'}
import s from '../public/streets.json' with{type:'json'}

export async function fixedWorld(live=[]){
  s.surface=surface
  s.trafficGrades=Object.assign({},...structures.map(q=>q.decks))
  const support=fronts.bases.map(([paths,b,h])=>[paths,b,h,'wall'])
  const wharf=terminal(new Scene(),s,{value:0},()=>{})
  const world=makeWorld(d,s,[...bridgeData(s,structures).solids,...wharf,...support,...landmarkPlan(d,models).solids])
  const items=[]
  for(const e of structures){
    const g=await geometryOf(e)
    items.push({g,tree:new MeshBVH(g),v:new Vector3(),vel:new Vector3(),contact:{}})
  }
  meshContacts(world,live,items)
  return world
}
