"""Match mapped pedestrian crossings, bus stops and turn arrows to the ground roads."""
import sys,json,math,re
from pathlib import Path
sys.path.insert(0,'data/python')
import osmium as osm
s=json.loads(Path('public/streets.json').read_text())
roads={};segments=[];ends={}
for i,(p,w,l,k,n,o) in enumerate(s['roads']):
 if l or w<3.39 or k=='pedestrian' or abs(p[0])>1030 or abs(p[1])>1030: continue
 roads[i]=(p,w,l,k,n,o)
 ends[(*p[:2],*p[-2:])]=i
 for j in range(0,len(p)-2,2):
    x,z,b,d=p[j:j+4];u=b-x;v=d-z;length=math.hypot(u,v)
    if length<.06:continue
    segments.append((i,x,z,u/length,v/length,length,min(x,b)-16,max(x,b)+16,min(z,d)-16,max(z,d)+16))
stops=[];crossings=[];dirs={};normals={}
for t,p in map(json.loads,open('data/ways.jsonl')):
 if t.get('footway')!='crossing' or len(p)<2:continue
 dx,dz=p[-1][0]-p[0][0],p[-1][1]-p[0][1];length=math.hypot(dx,dz)
 if length<1:continue
 for pt in p:
    if normals.get(tuple(pt),[0])[0]<length:normals[tuple(pt)]=(length,dx/length,dz/length)
def nearest(x,z,bus):
 best=99;answer=None
 for i,a,b,u,v,d,x1,x2,z1,z2 in segments:
    if not (x1<x<x2 and z1<z<z2):continue
    p,w,l,k,n,o=roads[i]
    at=min(d,max(0,(x-a)*u+(z-b)*v))
    X=a+at*u;Z=b+at*v;dist=math.hypot(x-X,z-Z)
    side=1 if (x-X)*v-(z-Z)*u>=0 else -1
    if bus:
       if dist>w/2+7 or dist<w/2-2 or w<5 or k=='service' or o and side<0:continue
       score=abs(dist-w/2-1)+(0 if k in ('primary','secondary','tertiary') else 1.8)
    else:
       if dist>1:continue
       score=dist+(.20 if d<3 else 0)
       if (x,z) in normals:
          _,nx,nz=normals[(x,z)]
          score+=abs(nx*u+nz*v)*2
    if score<best:
       best=score;answer=(i,X,Z,u,v,w,side)
 return answer
class Nodes(osm.SimpleHandler):
 def node(self,n):
    t=n.tags;kind=t.get('highway')
    if kind not in ['bus_stop','crossing']:return
    x,z=round((n.location.lon-114.1717)*103038,1),round((22.2989-n.location.lat)*110732,1)
    if abs(x)>785 or abs(z)>780 or t.get('location')=='underground':return
    bus=kind=='bus_stop';match=nearest(x,z,bus)
    if not match:return
    i,a,b,u,v,w,side=match
    if bus:
       zh=t.get('name:zh') or re.split('[a-zA-Z]',t.get('name',''))[0].strip()
       en=t.get('name:en') or roads[i][4]
       if not en or not zh:return
       a+=v*(w*.5+.95)*side;b-=u*(w*.5+.95)*side
       if any(math.hypot(a-X,b-Z)<8 for X,Z,*_ in stops):return
       stops.append([round(a,2),round(b,2),round(math.atan2(u*side,v*side),4),zh,en,i])
    elif t.get('crossing') not in ['unmarked','no'] and w>=3.39:
       if any(math.hypot(a-X,b-Z)<3 for X,Z,*_ in crossings):return
       crossings.append([round(a,2),round(b,2),round(math.atan2(u,v),4),round(w,2),int(t.get('crossing')=='traffic_signals'),i])
Nodes().apply_file('data/hk.pbf')
for t,p in map(json.loads,open('data/ways.jsonl')):
 if not t.get('turn:lanes'):continue
 key=(*p[0],*p[-1])
 if key not in ends:continue
 i=ends[key]
 turn=t['turn:lanes'].split('|')
 if len(turn)==round(roads[i][1]/3.2) and roads[i][-1]:dirs[i]=turn
data={'crossings':crossings,'stops':stops,'turns':dirs}
Path('public/roadmarks.json').write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
print('Crossings',len(crossings),'stops',len(stops),'arrows',len(dirs))
