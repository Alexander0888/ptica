import sys,json
sys.path.insert(0,'data/python')
from area import *
from shapely.geometry import Polygon, Point
p=Polygon(outline)
print(p.area,p.centroid)
tall=[]
for l in open('data/local.ndjson'):
 d=json.loads(l); a=d['properties']; x,z=d['geometry']['coordinates'][0][0];x=round((x-114.1717)*103038);z=round((22.2989-z)*110732)
 if abs(x)>1250 or abs(z)>1050:continue
 h=a['TopHeight'] or 0; b=a['BaseHeight'] or 0
 if h>125 or any(s in (a['BuildingNameEN'] or '') for s in ['Clock Tower','Museum of Art','Star Ferry','Signal Hill','Space Museum','Harbour City','China Ferry','Kowloon Park','Cultural Centre']):
    tall.append([h,b,x,z,a['BuildingNameEN'] or '-',a['BuildingBlockType'], 'in' if p.contains(Point(x,z)) else '-'])
for a in sorted(tall,reverse=True)[:58]:print(*a)
