"""Resumable partial source download using the official published GLTF table."""
import sys,struct,subprocess,json,os,zipfile,io,collections
def get(url,span,file):
    if os.path.exists(file):return open(file,'rb').read()
    subprocess.run(['curl','-fsSL','--retry','2','--max-time','600','-r',span,url,'-o',file+'.part'],check=True)
    os.replace(file+'.part',file)
    return open(file,'rb').read()
for feature in json.load(open('data/sheets.json'))['features']:
    sheet=feature['properties']['SHEETNO'];url=feature['properties']['Format_glTF']
    if sheet not in sys.argv or not url.startswith('https://download.map.gov.hk/api/3d-zip/GLTF/11-'):continue
    base='data/'+sheet
    if os.path.isfile(base+'.zip'):
        z=zipfile.ZipFile(base+'.zip')
    else:
        tail=get(url,'-65536',base+'.tail')
        _,_,_,_,count,n,at,_=struct.unpack('<4s4H2IH',tail[-22:])
        a=get(url,str(at)+'-',base+'.directory') if n+22>len(tail) else tail[-n-22:]
        z=zipfile.ZipFile(io.BytesIO(a[:-6]+bytes(4)+a[-2:]))
    files={}
    for i in z.infolist():
        name=i.filename.split('/')
        if len(name)<2:continue
        key='/'.join(name[:2])
        file=files.setdefault(key,[i.header_offset,i.header_offset,0,0])
        file[1]=max(file[1],i.header_offset+30+len(i.filename)+len(i.extra)+i.compress_size)
        file[2]+=i.compress_size
        file[3]+=1
    print(sheet,len(files),collections.Counter(k.split('/')[0] for k in files),flush=True)
    print(sorted(files.items(),key=lambda f:-f[1][2])[:4],flush=True)
    json.dump(files,open(base+'.catalog','w'))
