import sys,subprocess,os,json,struct,io,zipfile
from pathlib import Path
os.makedirs('data/models',exist_ok=True)
for feature in json.load(open('data/sheets.json'))['features']:
 sheet=feature['properties']['SHEETNO'];url=feature['properties']['Format_glTF']
 if sheet not in sys.argv or not url.startswith('https://download.map.gov.hk/api/3d-zip/GLTF/11-'):continue
 base='data/'+sheet
 if not os.path.exists(base+'.catalog'):continue
 catalog=json.load(open(base+'.catalog'))
 a=open(base+'.directory' if os.path.exists(base+'.directory') else base+'.tail','rb').read()
 length=struct.unpack('<4s4H2IH',a[-22:])[-3]
 a=a[-length-22:]
 z=zipfile.ZipFile(io.BytesIO(a[:-6]+bytes(4)+a[-2:]))
 for key,(start,end,size,n) in catalog.items():
    name=key.split('/')[-1]
    if not name or name not in sys.argv:continue
    path=Path('data/models')/name
    if not path.exists():
        print('get',name,size,flush=True)
        dest='data/'+name+'.partial'
        subprocess.run(['curl','-fsSL','--retry','2','--max-time','360','-r',str(start)+'-'+str(end+128),url,'-o',dest],check=True)
        path.mkdir(exist_ok=True)
        with open(dest,'rb') as f:
            import zlib
            while True:
                chunk=f.read(30)
                if len(chunk)<30 or chunk[:4]!=b'PK\x03\x04':break
                h=struct.unpack('<4s5H3I2H',chunk)
                filename=f.read(h[-2]).decode('utf8')
                if not filename.startswith(key+'/'):break
                f.seek(h[-1],1)
                b=f.read(h[-4])
                if filename.endswith('/'):continue
                if h[3]==8:b=zlib.decompress(b,-15)
                assert zlib.crc32(b)==h[6]
                (path/Path(filename).name).write_bytes(b)
        print('objects',len(list(path.iterdir())),flush=True)
