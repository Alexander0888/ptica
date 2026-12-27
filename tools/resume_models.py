"""Fetch just the needed byte ranges. A stopped download can be run again safely."""
import json,sys,subprocess,os,struct,zlib,shutil
from pathlib import Path
from unpack import unpack
table={r['properties']['SHEETNO']:r['properties']['Format_glTF'] for r in json.load(open('data/sheets.json'))['features']}
def section(sheet,name='',endname=''):
    entries=json.load(open('data/'+sheet+'.catalog'))
    start=entries['BUILDING/'+name][0] if name else 0
    end=entries['BUILDING/'+(endname or name)][1]+4 if endname or name else max(v[1] for k,v in entries.items() if k.startswith('BUILDING/'))+4
    path=Path('data/'+name+'.partial' if name else 'data/'+sheet+'.zip.part')
    url=table[sheet]
    assert url.startswith('https://download.map.gov.hk/api/3d-zip/GLTF/11-')
    retries=0
    while True:
        have=path.stat().st_size if path.exists() else 0
        if start+have>=end:break
        stop=min(start+have+8*1024**2,end)
        print(sheet,name,start+have,stop,'/',end,flush=True)
        tmp=path.with_suffix('.range')
        hdr=path.with_suffix('.headers')
        proc=subprocess.run(['curl','-sSfL','-r',f'{start+have}-{stop-1}','--connect-timeout','25','--max-time','230','--speed-limit','2048','--speed-time','35','-D',str(hdr),url,'-o',str(tmp)])
        ok=hdr.exists() and f'content-range: bytes {start+have}-{stop-1}/' in hdr.read_text().lower()
        if ok and tmp.exists() and 0<tmp.stat().st_size<=stop-start-have:
            with tmp.open('rb') as f,path.open('ab') as dst:shutil.copyfileobj(f,dst)
            retries=0
            unpack(path)
        else:
            retries+=1
            if retries>2:raise RuntimeError('Partial download retained; retry later.')
    unpack(path)
if __name__=='__main__':
 for arg in sys.argv[1:]:
    section(*arg.split(':'))
