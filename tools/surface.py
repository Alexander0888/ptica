"""Assemble a regular local ground mesh from the government 3D terrain.
The older 5 m digital terrain model fills gaps. Keep the coastline at
the quay datum, and filter the old grid's tree and elevated road spikes.
"""
from elevation import *
from grade import grade_roads,garden_lakes,underpass
from numpy.lib.stride_tricks import sliding_window_view
W=401
def raster(name,tri):
    tri=(tri-[ -1000,-1000,0])/[5.,5.,1.]
    lo=np.maximum(0,np.ceil(tri[:,:,:2].min(axis=1)).astype(int))
    hi=np.minimum(W-1,np.floor(tri[:,:,:2].max(axis=1)).astype(int))
    size=np.maximum(0,hi-lo+1)
    counts=size[:,0]*size[:,1]
    k=np.repeat(np.arange(len(counts)),counts)
    local=np.arange(len(k))-np.repeat(np.cumsum(counts)-counts,counts)
    x=lo[k,0]+local%size[k,0]
    z=lo[k,1]+local//size[k,0]
    a=tri[:,0];b=tri[:,1]-a;c=tri[:,2]-a
    det=(b[:,0]*c[:,1]-b[:,1]*c[:,0])[k]
    u=x-a[k,0];v=z-a[k,1]
    with np.errstate(divide='ignore',invalid='ignore'):
       f=(u*c[k,1]-v*c[k,0])/det
       g=(v*b[k,0]-u*b[k,1])/det
       y=a[k,2]+f*b[k,2]+g*c[k,2]
       good=(f>=-1e-5)&(g>=-1e-5)&(f+g<1.00001)&(det!=0)
    out=np.full((W,W),-1000.)
    np.maximum.at(out,(z[good],x[good]),y[good])
    return out
def terrain(path):
    cached=path.with_suffix('.heights.npy')
    if cached.exists():return np.load(cached)
    j=json.loads(path.read_bytes())
    m=j['nodes'][0]['matrix']
    data=path.with_suffix('.bin').read_bytes()
    def load(n):
        a=j['accessors'][n]
        b=j['bufferViews'][a['bufferView']]
        stride={'SCALAR':1,'VEC3':3}[a['type']]
        return np.frombuffer(data,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*stride,offset=a.get('byteOffset',0)+b.get('byteOffset',0)).reshape(-1,stride)
    tri=[]
    for mesh in j['meshes']:
        for p in mesh['primitives']:
            points=load(p['attributes']['POSITION']).astype(float)
            points*=np.array([1,-1,1])
            points+=np.array([m[12]-835734.812,m[14]+817773.94,m[13]])
            tri.append(points[load(p['indices']).reshape(-1,3)])
    h=raster(path.stem,np.concatenate(tri))
    print(path.stem,'max',round(h.max(),1),'nodes',(h>=-999).sum())
    np.save(cached,h)
    return h
def windows(q,n=3):return sliding_window_view(np.pad(q,n//2,mode='edge'),(n,n))
def blur(q):return (windows(q).mean(axis=(-1,-2))+q)*.5
def sstep(x):
 r=np.clip(x,0,1);return r*r*(3-2*r)
def form(streets):
    q=grid()
    clamped=np.quantile(windows(q,9),.18,axis=(-1,-2))
    raw=np.minimum(q,clamped+3)
    X,Z=np.meshgrid(np.arange(-1000,1001,5),np.arange(-1000,1001,5))
    land=np.zeros_like(X,dtype=bool)
    for loops in streets['land']:
       poly=shp.Polygon(np.array(loops[0]).reshape(-1,2),[np.array(p).reshape(-1,2) for p in loops[1:]]).buffer(0)
       shp.prepare(poly)
       land |= shp.contains_xy(poly,X,Z)
    measured=np.full_like(q,-1000.)
    for file in sorted((root/'surface').glob('*.gltf')):
       if file.with_suffix('.bin').exists():measured=np.maximum(measured,terrain(file))
    # Relative positions near the Signal Tower can be missing from the
    # historic DTM. The three-dimensional ground tiles have priority.
    r=np.hypot((X-308)/54,(Z-296)/49)
    hill=3.1+29.88*(1.-sstep((r-.18)/1.22))
    raw=np.maximum(hill,raw-.89)
    active=measured>-15
    raw=np.where(active,measured,raw)
    floor=np.maximum(3.1,raw)
    # Retain enough height under the old tower even at the edge of a cell.
    floor=np.maximum(floor,4.1+28.85*(1.-sstep((r-.15)/.95)))
    floor[~land]=3.1
    # Playable span on Canton Road is modelled separately. Avoid inserting
    # the flyover a second time as terrain.
    road=sstep((np.abs(X+330)-11)/24)+sstep((np.abs(Z+101)-42)/24)
    floor=3.1+(floor-3.1)*np.minimum(road,1.)
    floor=np.where(active,blur(floor),blur(blur(floor)))
    floor=np.where(active,floor,np.maximum(floor,3.1+29.9*(1.-sstep((r-.17)/.96))))
    floor=grade_roads(floor,streets,X,Z)
    floor=underpass(floor,X,Z)
    floor=3.1+(floor-3.1)*np.minimum(road,1.)
    lakes=garden_lakes(floor,streets,X,Z)
    margin=windows(land).all(axis=(-1,-2))
    floor=3.1+(floor-3.1)*margin*sstep((920.-np.maximum(np.abs(X),np.abs(Z)))/180.)
    # Cut off unrealistically large canopy returns near the waterfront.
    floor=np.where((Z>425)&(X<220),np.minimum(5.7,floor),floor)
    for x,z in [(0,0),(310,297),(-214,-112),(-76,-113),(-330,-95),(35,516),(20,420),(277,-230)]:
       k=(200+round(z/5),200+round(x/5))
       print('xy',x,z,'DTM',q[k],'3D',round(measured[k],2),'final',round(floor[k],2))
    return dict(size=W,step=5,lakes=lakes,values=np.rint(floor*100).astype(int).ravel().tolist())
if __name__=='__main__':
   s=json.load(open('public/streets.json'))
   surface=form(s)
   out=Path('public/surface.json')
   out.with_suffix('.tmp').write_text(json.dumps(surface,separators=(',',':')))
   out.with_suffix('.tmp').rename(out)
