import test from 'node:test'
import assert from 'node:assert/strict'
import street from '../public/streets.json' with{type:'json'}
import surface from '../public/surface.json' with{type:'json'}
import roadmarks from '../public/roadmarks.json' with{type:'json'}
import structures from '../public/structures.json' with{type:'json'}
import district from '../public/district.json' with{type:'json'}
import {elevation} from '../src/surface.js'
import {paintStreets,turnAt} from '../src/markings.js'
import {roadSpace} from '../src/roadspace.js'
import {layOutStops} from '../src/stops.js'
import {makeWorld,contains} from '../src/collision.js'
import {laneWidths,alongLane} from '../src/lanes.js'

const s={...street,roadmarks,surface,trafficGrades:Object.assign({},...structures.map(x=>x.decks))}
const level=(x,z)=>elevation(s,x,z)

test('crossings, boxed junctions and arrows are seated on the same terrain as traffic',()=>{
 const {pos,idx,signals,arrows,dashes}=paintStreets(s,level)
 assert.ok(pos.every(Number.isFinite)&&arrows>300&&dashes>5000&&signals.length>100)
 for(let j=0;j<idx.length;j+=3){
    const a=3*idx[j],b=3*idx[j+1],c=3*idx[j+2]
    const [x,y,z]=[0,1,2].map(i=>(pos[a+i]+pos[b+i]+pos[c+i])/3)
    const d=y-level(x,z)
    assert.ok(d>0&&d<.06)
 }
 const [x,z,dx,dz]=turnAt(s.roads[3009][0],12)
 assert.ok(x>72&&z<445&&dz>.98&&dx>0)
 assert.deepEqual(s.roadmarks.turns[3009],['left','left;right','right'])
})
test('bilingual bus flags and shelter supports are clear of carriageways',()=>{
 const space=roadSpace(s),world=makeWorld(district,s)
 const clear=(x,z)=>space(x,z,.27)&&!world.grid.lookup(x,z).some(o=>o.lo<level(x,z)+6.5&&contains(o.paths,x,z))
 const {poles,shelters}=layOutStops(s,level,clear,[],[])
 assert.ok(poles.length>=85&&shelters.length>40)
 assert.ok(poles.some(([,,,,zh,en])=>zh==='半島酒店'&&en==='Peninsula Hotel'))
 for(const [x,y,z,a,zh,en] of poles)assert.ok(clear(x,z)&&zh&&en)
 for(const [x,y,z,a] of shelters)for(const side of [-1,1]){
    const X=x+.774*Math.cos(a)+side*1.91*Math.sin(a),Z=z-.774*Math.sin(a)+side*1.91*Math.cos(a)
    assert.ok(clear(X,Z))
    assert.ok(Math.abs(level(X,Z)-y)<.20)
 }
})
test('cars centre on an outer lane and join widening sections continuously',()=>{
 const route={length:120,parts:[6.4,9.6,6.4].map((w,i)=>({x:0,z:-40*i,at:i*40,d:40,one:1,dx:0,dz:-1,w}))}
 laneWidths(route)
 for(const side of [-1,1]){
    const lane=t=>alongLane(route,t,side,false).x
    assert.ok(Math.abs(lane(60)+side*3.2)<1e-6)
    assert.ok(Math.abs(lane(20)+side*1.6)<1e-6)
    for(let i=1;i<120;i++)assert.ok(Math.abs(lane(i)-lane(i-1))<.141)
 }
})
