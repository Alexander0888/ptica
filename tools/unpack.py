"""Read complete records, even while a sheet download is in progress."""
import json,os,struct,zlib,glob
from pathlib import Path
def unpack(source,target=Path('data/models')):
 with open(source,'rb') as f:
    while True:
        chunk=f.read(30)
        if len(chunk)<30 or chunk[:4]!=b'PK\x03\x04':break
        h=struct.unpack('<4s5H3I2H',chunk)
        name=f.read(h[-2])
        if len(name)<h[-2]:break
        filename=name.decode('utf8')
        f.seek(h[-1],1)
        if not filename.startswith('BUILDING/'):break
        if filename.endswith('/'):continue
        assert '..' not in filename
        dest=target/filename.split('/')[1]/Path(filename).name
        if dest.is_file() and dest.stat().st_size==h[-3]:f.seek(h[-4],1);continue
        b=f.read(h[-4])
        if len(b)<h[-4]:break
        if h[3]==8:b=zlib.decompress(b,-15)
        if len(b)!=h[-3] or zlib.crc32(b)!=h[6]:raise ValueError('Invalid archive record '+filename)
        dest.parent.mkdir(exist_ok=True,parents=True)
        stage=dest.with_name(dest.name+'.tmp-'+str(os.getpid()))
        stage.write_bytes(b)
        stage.replace(dest)
def ready(path):
 j=json.load(open(path))
 return all((path.parent/i['uri']).is_file() for i in j.get('images',[])+j['buffers'])
if __name__=='__main__':
 for name in sorted(glob.glob('data/11-*.zip*')+glob.glob('data/B*.partial')+glob.glob('data/sectors/*/*.part')):
    unpack(name)
 for path in sorted(Path('data/models').glob('*/*.gltf')):
    if not ready(path):continue
    j=json.load(open(path))
    m=j['nodes'][0]['matrix']
    geo=[j['accessors'][p['attributes']['POSITION']] for mesh in j['meshes'] for p in mesh['primitives']]
    print(path.stem,'imgs',len(j['images']),'Pos / top',round(m[12]-835734.8),round(m[14]+817773.94),round(m[13],1),round(max(x['max'][2] for x in geo)+m[13],1),'verts',sum(x['count'] for x in geo))
