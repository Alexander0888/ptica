"""Retrieve terrain geometry only, no large ortho images. Validate every CRC."""
import sys,subprocess,zipfile,json,struct,io,zlib,os
from pathlib import Path
from resume_models import table
layer=os.environ.get('KOWLOON_LAYER','TERRAIN')
assert layer in ('TERRAIN','GENERIC','VEGETATION','INFRASTRUCTURE')
prefixes=tuple(os.environ.get('OBJECTS','').split(',')) if os.environ.get('OBJECTS') else ()
suffixes=('.gltf',) if os.environ.get('META_ONLY') else ('.gltf','.bin')
if layer in ('GENERIC','INFRASTRUCTURE') and os.environ.get('TEXTURES'):suffixes+=('.jpg','.png')
target=Path('data')/('surface' if layer=='TERRAIN' else layer.lower())
target.mkdir(exist_ok=True)
def fetch(sheet):
    root=Path('data')/sheet
    direct=root.with_suffix('.zip')
    if direct.exists():
        z=zipfile.ZipFile(direct)
        for name in z.namelist():
            if name.startswith(layer) and name.endswith(suffixes):(target/Path(name).name).write_bytes(z.read(name))
        return
    tail=root.with_suffix('.tail').read_bytes()
    n=struct.unpack('<4s4H2IH',tail[-22:])[5]
    directory=root.with_suffix('.directory')
    raw=directory.read_bytes() if directory.exists() else tail[-n-22:]
    z=zipfile.ZipFile(io.BytesIO(raw[:-6]+bytes(4)+raw[-2:]))
    url=table[sheet]
    assert url.startswith('https://download.map.gov.hk/api/3d-zip/GLTF/11-')
    for info in sorted(z.infolist(),key=lambda x:x.compress_size):
        if not info.filename.startswith(layer) or not info.filename.endswith(suffixes): continue
        if prefixes and not Path(info.filename).name.startswith(prefixes): continue
        path=target/Path(info.filename).name
        if path.exists():continue
        part=path.with_name(path.name+'.part')
        start=info.header_offset
        end=start+30+len(info.filename.encode())+len(info.extra)+info.compress_size+4
        print(sheet,path,end-start,flush=True)
        for tries in range(24):
            done=part.stat().st_size if part.exists() else 0
            if done>=end-start:break
            a=start+done
            chunk=part.with_suffix('.chunk')
            head=part.with_suffix('.head')
            subprocess.run(['curl','-fsSL','-r',f'{a}-{end-1}','--connect-timeout','15','--max-time','250','--max-filesize',str(end-a),'-D',str(head),url,'-o',str(chunk)])
            if head.is_file() and f'content-range: bytes {a}-{end-1}/' in head.read_text().lower() and chunk.is_file() and 0<chunk.stat().st_size<=end-a:
               with part.open('ab') as f:f.write(chunk.read_bytes())
               chunk.unlink()
        b=part.read_bytes()
        h=struct.unpack('<4s5H3I2H',b[:30])
        assert h[0]==b'PK\x03\x04'
        offset=30+h[-1]+h[-2]
        content=b[offset:offset+info.compress_size]
        if info.compress_type==8:content=zlib.decompress(content,-15)
        assert zlib.crc32(content)==info.CRC
        temporary=path.with_name(path.name+'.tmp')
        temporary.write_bytes(content)
        temporary.replace(path)
for sheet in sys.argv[1:]:fetch(sheet)
