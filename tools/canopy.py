"""Estimate crown heights and gaps using the survey vegetation surface.
Each representative point is a local crown sample, not a surveyed trunk.
"""
import json,sys
from pathlib import Path
sys.path.insert(0,'data/python')
import numpy as np
import shapely as shp

def geometry(key):
    path=Path('data/vegetation')/(key+'.gltf')
    d=json.loads(path.read_bytes())
    m=d['nodes'][0]['matrix']
    buffer=np.memmap(path.with_suffix('.bin'),mode='r',dtype='B')
    for mesh in d['meshes']:
       for p in mesh['primitives']:
          a=d['accessors'][p['attributes']['POSITION']]
          v=d['bufferViews'][a['bufferView']]
          assert a['componentType']==5126 and 'byteStride' not in v
          pts=np.frombuffer(buffer,dtype='<f4',count=a['count']*3,
            offset=a.get('byteOffset',0)+v.get('byteOffset',0)).reshape(-1,3)
          yield (m[12]-835734.812)+pts[:,0],(m[14]+817773.94)-pts[:,1],m[13]+pts[:,2]

def dry_ground(grid,x,z):
    u=x/5+200;v=z/5+200
    a=u.astype(int);b=v.astype(int)
    u-=a;v-=b
    return np.where(u+v<1,grid[b,a]*(1-u-v)+grid[b,a+1]*u+grid[b+1,a]*v,
       grid[b+1,a+1]*(u+v-1)+grid[b+1,a]*(1-u)+grid[b,a+1]*(1-v))

def main():
    surface=json.load(open('public/surface.json'))
    floor=np.array(surface['values']).reshape(401,401)*.01
    top=np.zeros((1180,1060),dtype=np.float32)
    ux,uz=-500,-485
    sheets=['V352501680001062A1','V352501740001062A1','V352501800001062A1','V360001740001062A1']
    count=0
    for sheet in sheets:
        for x,z,y in geometry(sheet):
           i=np.rint(x-ux).astype(int);j=np.rint(z-uz).astype(int)
           mask=(i>=2)&(i<top.shape[1]-2)&(j>=2)&(j<top.shape[0]-2)
           h=y[mask]-dry_ground(floor,x[mask],z[mask])
           keep=(h>=1.8)&(h<37.)
           np.maximum.at(top,(j[mask][keep],i[mask][keep]),h[keep])
           count+=len(x)
    # A crown needs several neighbouring returns. Disregard vegetation
    # discontinuities and isolated outliers above roofs or underpasses.
    samples=np.zeros_like(top)
    area=np.zeros_like(top)
    for du in [-1,0,1]:
       for dv in [-1,0,1]:
          near=np.roll(top,(dv,du),axis=(0,1))
          samples+=near
          area+=near>2
    mean=samples/np.maximum(1,area)
    height=.55*top+.45*mean
    ok=(height>3.6)&(top>=mean-.05)&(area>4)&(top<mean+6.)
    mask=np.zeros_like(ok)
    s=json.load(open('public/streets.json'))
    def paint(g,colour):
       x0,z0,x1,z1=g.bounds
       a,b=max(0,int(x0-ux)-1),min(top.shape[1],int(x1-ux)+2)
       c,d=max(0,int(z0-uz)-1),min(top.shape[0],int(z1-uz)+2)
       if a>=b or c>=d:return
       rows,cols=np.mgrid[c:d,a:b]
       mask[c:d,a:b][shp.contains_xy(g,cols+ux,rows+uz)]=colour
    for name,colour in [('greens',True),('ponds',False)]:
       for rings in s[name]:
          p=np.array(rings[0]).reshape(-1,2)
          if len(p)<3 or abs(p[0,0])>1450 or abs(p[0,1])>1320:continue
          obj=shp.Polygon(p,[np.array(r).reshape(-1,2) for r in rings[1:] if len(r)>=6])
          if not obj.is_valid:obj=obj.buffer(0)
          if not obj.is_empty:paint(obj if colour else obj.buffer(1.15),colour)
    for path,w,layer,kind,*_ in s['roads']:
       if layer>0 or not path or abs(path[0])>850 or abs(path[1])>1000:continue
       p=np.array(path).reshape(-1,2)
       if len(p)>1:paint(shp.LineString(p).buffer(w*.5+1.16,quad_segs=4),False)
    js,is_=np.nonzero(mask&ok)
    rng=np.random.default_rng(121)
    ranks=height[js,is_]+rng.uniform(0,.92,len(js))
    cells,rows={},[]
    for k in np.argsort(-ranks):
       x=int(is_[k]+ux);z=int(js[k]+uz)
       h=min(28.,float(height[js[k],is_[k]]))
       # Width from local vegetation depth. Cap width to avoid stretching
       # tall palms across both sides of adjoining streets.
       radius=min(5.65,1.49+.193*h)
       a=x//12;b=z//12
       branches=(q for i in range(a-1,a+2) for j in range(b-1,b+2) for q in cells.get((i,j),()))
       if any((x-p)**2+(z-q)**2<(.86*(r+radius))**2 for p,q,r in branches):continue
       cells.setdefault((a,b),[]).append((x,z,radius))
       rows.append([x,z,round(h,2),round(radius,2)])
    if not rows:raise ValueError('No measured heights')
    print(count,'position records;',len(rows),'crown samples, heights',np.percentile([q[2] for q in rows],[10,50,90,100]))
    for name,(x0,x1,z0,z1) in [('Kowloon Park',(-318,44,-425,69)),('Signal Hill',(265,382,230,369)),('Cultural Centre',(-270,120,515,668))]:
       ys=[h for x,z,h,r in rows if x0<x<x1 and z0<z<z1]
       print(name,len(ys),'heights',np.percentile(ys,[10,50,90]))
    dest=Path('public/canopy.json')
    stage=dest.with_suffix('.tmp')
    stage.write_text(json.dumps({'samples':rows,'bounds':[[-485,-485,265,672],[265,-226,555,374]]},separators=(',',':')))
    stage.replace(dest)
if __name__=='__main__':main()
