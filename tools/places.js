import district from '../public/district.json' with {type:'json'}
import streets from '../public/streets.json' with {type:'json'}
import {makeWorld} from '../src/collision.js'
const world=makeWorld(district,streets)
const seen=new Set()
for(const [p,w,l,k,n] of streets.roads){
 if(Math.abs(p[0])<600&&Math.abs(p[1])<700&&n&&w>4&&!seen.has(n)){console.log(n,w,l,p.slice(0,6));seen.add(n)}
}
