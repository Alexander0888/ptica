import json,sys
from pathlib import Path
sys.path.insert(0,'data/python')
import shapely as shp,numpy as np
from unpack import ready
blocks=json.load(open('public/district.json'))['buildings']
polys=[shp.Polygon(np.asarray(b[0][0]).reshape(-1,2)).buffer(0) for b in blocks]
tree=shp.STRtree(polys)
for p in sorted(Path('data/models').glob('*/*.gltf')):
 if not ready(p):continue
 j=json.load(open(p)); m=j['nodes'][0]['matrix']
 dat=(p.parent/j['buffers'][0]['uri']).read_bytes()
 pts=[]
 for prim in j['meshes'][0]['primitives']:
    a=j['accessors'][prim['attributes']['POSITION']]
    offset=j['bufferViews'][a['bufferView']].get('byteOffset',0)+a.get('byteOffset',0)
    pts.append(np.frombuffer(dat,dtype='<f',count=a['count']*3,offset=offset).reshape(-1,3))
 pts=np.vstack(pts)*[1,-1,1]+[m[12]-835734.81,m[14]+817773.94,m[13]]
 hull=shp.MultiPoint(pts[:,:2]).convex_hull
 a,b,c=pts.min(axis=0);d,e,f=pts.max(axis=0)
 matches=[]
 for i in tree.query(hull):
    q=polys[i]
    coverage=q.intersection(hull).area/max(1,q.area)
    if coverage>.3:matches.append((coverage,blocks[i]))
 print(p.stem,*(round(v) for v in [a,b,d,e,c,f]),', '.join('%d:%s/%d/%d%%'%(t[6],t[4][:10],t[2],ov*100) for ov,t in sorted(matches,key=lambda row:-row[0])[:6]))
