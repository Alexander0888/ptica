"""Read swimming-pool relations with their actual inner islands."""
import sys,json
from pathlib import Path
sys.path.insert(0,'data/python')
import osmium as osm
import shapely as shp
import numpy as np

rows=[]
def ring(r):
    return [[round((n.lon-114.1717)*103038,2),round((22.2989-n.lat)*110732,2)] for n in r][:-1]
class Pools(osm.SimpleHandler):
 def area(self,a):
    if a.tags.get('leisure')!='swimming_pool':return
    for r in a.outer_rings():
       n=r[0]
       if abs(n.lon-114.1707)>.0008 or abs(n.lat-22.3013)>.0006:continue
       rows.append([ring(r),*[ring(q) for q in a.inner_rings(r)]])
Pools().apply_file('data/hk.pbf',locations=True)
if len(rows)<4:raise RuntimeError('Missing pool relations')
floor=json.load(open('public/surface.json'))
height=np.array(floor['values']).reshape(401,401)*.01
pools=[]
for q in rows:
   poly=shp.Polygon(q[0],q[1:])
   if not poly.is_valid:raise ValueError('Invalid pool outline')
   x,z=np.array(q[0]).T
   h=height[(z/5+200).round().astype(int),(x/5+200).round().astype(int)]
   print(poly.bounds,round(poly.area,1),'height',np.round(np.percentile(h,[0,50,100]),2),'rings',len(q))
   pools.append([[v for xy in p for v in xy] for p in q])
Path('data/pools.json').write_text(json.dumps(pools,separators=(',',':')))

# Keep all vertices of every 5m terrain triangle intersecting the pool on
# the same level, including the two islands. Sources use the local HK datum.
waters=[]
for paths in pools:
   poly=shp.Polygon(np.array(paths[0]).reshape(-1,2))
   h=1558 if poly.centroid.x>-90 else 1823
   waters.append({'paths':paths,'y':h/100})
   for i in range(200-33,200-3):
       for j in range(200-61,200-40):
           if poly.distance(shp.Point((i-200)*5,(j-200)*5))<7.08:
               floor['values'][j*401+i]=h
floor['pools']=waters
Path('public/surface.json').write_text(json.dumps(floor,separators=(',',':')))
