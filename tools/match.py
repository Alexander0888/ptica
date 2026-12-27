"""Pair survey structures with their textured meshes by horizontal and vertical overlap.
Cached per-model projected outlines make the next run incremental."""
import sys,json,math
from pathlib import Path
sys.path.insert(0,'data/python')
import numpy as np
import shapely as shp
from unpack import ready
from area import outline
district=json.load(open('public/district.json'))
region=shp.Polygon(outline)
blocks=district['buildings']
def polygon(flat):
    return shp.Polygon(np.array(flat[0]).reshape(-1,2),[np.array(p).reshape(-1,2) for p in flat[1:]]).buffer(0)
footprints=[polygon(b[0]) for b in blocks]
tree=shp.STRtree(footprints)
def extents(path):
    cached=path.parent/'outline-cache.json'
    if cached.is_file():
        data=json.load(open(cached))
        return shp.from_wkb(bytes.fromhex(data['foot'])),data['min'],data['max']
    j=json.loads(path.read_bytes())
    m=j['nodes'][0]['matrix']
    dat=(path.parent/j['buffers'][0]['uri']).read_bytes()
    def load(index):
        acc=j['accessors'][index]
        view=j['bufferViews'][acc['bufferView']]
        at=view.get('byteOffset',0)+acc.get('byteOffset',0)
        dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[acc['componentType']]
        dim={'VEC3':3,'SCALAR':1}[acc['type']]
        return np.frombuffer(dat,dtype=dtype,count=acc['count']*dim,offset=at).reshape(-1,dim)
    tris=[]
    for mesh in j['meshes']:
        for prim in mesh['primitives']:
            pts=load(prim['attributes']['POSITION'])
            ii=load(prim['indices']).reshape(-1,3)
            tris.append(pts[ii])
    tris=np.concatenate(tris).astype(float)
    tris*=np.array([1,-1,1])
    tris+=np.array([m[12]-835734.812,m[14]+817773.94,m[13]])
    lo,hi=tris[:,:,2].min(),tris[:,:,2].max()
    uv=tris[:,:,:2]
    areas=np.abs((uv[:,1,0]-uv[:,0,0])*(uv[:,2,1]-uv[:,0,1])-(uv[:,1,1]-uv[:,0,1])*(uv[:,2,0]-uv[:,0,0]))
    uv=uv[areas>.008]
    if not len(uv):return shp.MultiPoint(tris.reshape(-1,3)[:,:2]).convex_hull,lo,hi
    # Large horizontal faces first. Skip tiny features that cannot affect
    # the association between footprints and the survey model.
    if len(uv)>3000:
        uv=uv[np.argsort(-areas[areas>.008])[:3000]]
    merged=shp.union_all(shp.polygons(uv),grid_size=.08).buffer(.31).buffer(-.23).simplify(.19)
    if merged.is_empty or merged.area<.9:
        merged=shp.MultiPoint(tris.reshape(-1,3)[:,:2]).convex_hull
    cached.write_text(json.dumps({'foot':merged.wkb_hex,'min':lo,'max':hi}))
    return merged,lo,hi
def main():
    candidates={};info={};best={}
    for file in sorted(Path('data/models').glob('*/*.gltf')):
        if not ready(file):continue
        try:
            q,lo,hi=extents(file)
        except Exception as error:
            print('unreadable',file.stem,error);continue
        if not q.intersects(region.buffer(75)):continue
        name=file.stem
        info[name]={'box':[round(v,3) for v in q.bounds],'base':round(lo,2),'top':round(hi,2),'area':round(q.area,1),'ids':[]}
        for i in tree.query(q):
            p=footprints[i]
            if p.area<.5:continue
            overlap=p.intersection(q).area
            if overlap/p.area<.31:continue
            _,bottom,top,kind,label,_,key=blocks[i]
            vertical=max(0,min(hi,top)-max(lo,bottom))
            if vertical/max(top-bottom,1)<.38:continue
            score=overlap/p.area*.54+overlap/max(q.area,.1)*.19+vertical/max(top-bottom,1)*.20+vertical/max(hi-lo,1)*.07
            if score<.43:continue
            candidates.setdefault(key,[]).append((score,name))
    for key,pairs in candidates.items():
        score,name=max(pairs)
        best[key]=(name,score)
        info[name]['ids'].append(int(key))
    count=sum(region.covers(p.centroid) and b[6] in best for p,b in zip(footprints,blocks))
    print('Detailed models',len(info),'matched parts inside',count,'total',len(best))
    json.dump(info,open('data/pairs.json','w'))
    with open('data/match-report.tsv','w') as out:
        for p,b in zip(footprints,blocks):
            if not region.covers(p.centroid):continue
            match,score=best.get(b[6],('',0))
            print(b[6],b[4],b[1],b[2],round(p.centroid.x),round(p.centroid.y),match,round(score,3),sep='\t',file=out)
if __name__=='__main__':main()
