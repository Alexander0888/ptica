"""Offline progress report, including partial downloads that survive interruption."""
from pathlib import Path
import json,zipfile
from unpack import ready
sheets=['11-SW-4A','11-SW-5C','11-SW-5A','11-SW-4B','11-NW-24D','11-NW-25C']
def mb(n):return round(n*1e-6,1)
def progress():
 done=0;expected=0
 for sheet in ['11-SW-4C','11-SW-4D',*sheets]:
    if sheet=='11-SW-4C':
        with zipfile.ZipFile('data/11-SW-4C.zip') as f:
            total=size=sum(i.compress_size for i in f.infolist() if i.filename.startswith('BUILDING/'))
    elif sheet=='11-SW-4D':
        f=Path('data/11-SW-4D.zip.part')
        size=f.stat().st_size if f.is_file() else 0
        total=max(v[1]+4 for k,v in json.load(open('data/11-SW-4D.catalog')).items() if k.startswith('BUILDING/'))
        chunk=Path('data/11-SW-4D.zip.range')
        headers=Path('data/11-SW-4D.zip.headers')
        if headers.exists() and chunk.exists() and ('bytes '+str(size)+'-') in headers.read_text():size+=chunk.stat().st_size
    else:
        p=Path('data/sectors')/sheet
        if not (p/'plan.json').exists():
           from fetch_district import plan
           jobs=plan(sheet)
        else:jobs=json.load(open(p/'plan.json'))
        total=sum(e-s for s,e in jobs)
        size=sum(f.stat().st_size for f in p.glob('*') if f.suffix in ['.part','.chunk'])
    expected+=total
    done+=size
    print(sheet,mb(size),'/',mb(total),'MB')
 print('Building archives',mb(done),'/',mb(expected),'MB',round(done*100/max(1,expected),1),'%')
 models=json.load(open('public/models.json'))
 print('Complete GLTFs on disk',sum(ready(p) for p in Path('data/models').glob('*/*.gltf')),'in game',len(models),'assets',mb(sum(m['bytes'] for m in models)),'MB')
if __name__=='__main__':progress()
