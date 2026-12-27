"""Fetch the building layer inside the traced part of Kowloon, not the whole sheets.
Sequential transfer, one range per request. Uses completed byte counts on disk.
"""
import sys
sys.path.insert(0,'data/python')
from shapely.geometry import Point, Polygon
from area import outline
from resume_models import table
import json, subprocess, os, fcntl
from pathlib import Path
from unpack import unpack
from partial import append_verified

zone=Polygon(outline).buffer(3)
def plan(sheet):
 entries=json.load(open('data/'+sheet+'.catalog'))
 todo=[]
 for k,(s,e,size,n) in entries.items():
    if not k.startswith('BUILDING/B'):continue
    x,z=int(k[10:15])-35735,17774-int(k[15:20])
    if not zone.contains(Point(x,z)):continue
    if (Path('data/models')/k[9:]/'pack.json').exists():continue
    if todo and s-todo[-1][1]<700000 and e-todo[-1][0]<45000000:todo[-1][1]=e+4
    else:todo.append([s,e+4])
 return todo
def download(sheet,from_end=False,extra=()):
    directory=Path('data/sectors')/(sheet+('-edge' if extra else ''))
    directory.mkdir(exist_ok=True,parents=True)
    taskfile=directory/'plan.json'
    if extra:
        catalog=json.load(open('data/'+sheet+'.catalog'))
        taskfile.write_text(json.dumps([[s,e+4] for key in extra for s,e,_,_ in [catalog['BUILDING/'+key]]]))
    elif not taskfile.exists():taskfile.write_text(json.dumps(plan(sheet)))
    jobs=json.loads(taskfile.read_text())
    url=table[sheet]
    assert url.startswith('https://download.map.gov.hk/api/3d-zip/GLTF/11-')
    total=sum(e-s for s,e in jobs)
    print(sheet,len(jobs),total,flush=True)
    failures=[]
    # A second resumed stream may work from the opposite end. Leave
    # at least two segments between it and the original forward stream.
    subset=os.environ.get('BLOCKS','')
    requested={int(k)-1 for k in subset.split(',')} if subset else None
    for i in (reversed(range(len(jobs))) if from_end else range(len(jobs))):
        if requested is not None and i not in requested:continue
        s,e=jobs[i]
        if from_end:
            def busy(pair):
                a,b=pair
                return any((directory/f'{a}-{b}.{suffix}').exists() for suffix in ['part','chunk','headers','ok'])
            if any(busy(q) for q in jobs[max(0,i-2):i+1]):
                if (directory/f'{s}-{e}.ok').exists():continue
                print('leave',i+1,'blocks to the forward stream',flush=True)
                return
        part=directory/(str(s)+'-'+str(e)+'.part')
        if part.with_suffix('.ok').exists():continue
        lock=part.with_suffix('.lock').open('a')
        try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:continue
        if part.with_suffix('.ok').exists():continue
        tmp=part.with_suffix('.chunk')
        headers=part.with_suffix('.headers')
        saved=append_verified(part,s,e,tmp,headers)
        if saved:print('recovered',sheet,i+1,saved,flush=True)
        tries=0
        while tries<3:
            have=part.stat().st_size if part.exists() else 0
            if have>=e-s:
                unpack(part)
                part.with_suffix('.ok').write_text(str(have))
                print('read',s,e,flush=True)
                break
            at=s+have
            end=min(e,at+12*1024*1024)
            tmp.write_bytes(b'')
            subprocess.run(['curl','-sSfL','--fail','--range','%d-%d'%(at,end-1),'--connect-timeout','20','--speed-limit','8192','--speed-time','60','--max-time','360','--max-filesize',str(end-at),'-D',str(headers),url,'-o',str(tmp)])
            if append_verified(part,s,end,tmp,headers):
                tries=0
            else:tries+=1
        else:failures.append(s)
    print('complete',sheet,'incomplete blocks',failures,flush=True)
if __name__=='__main__':
 for sheet in sys.argv[1:]:
    download(sheet.rstrip('~'),sheet.endswith('~'),tuple(filter(None,os.environ.get('EDGE_MODELS','').split(','))))
