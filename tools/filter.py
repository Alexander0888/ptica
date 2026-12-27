import sys,os,json,zipfile,re,math
sys.path.insert(0,'data/python')
z=zipfile.ZipFile('data/buildings.zip')
with z.open('Building.geojson') as f,open('data/local.ndjson','w') as out:
    data=f.read()
    for a in re.split(rb'\n\t\t\},?\r?\n\t\t\{',data):
        if len(a)>50000 and len(a)>len(data)/2: print('format');break
        if b'coordinates' not in a:continue
        x,y=map(float,re.findall(rb'\d+\.\d+',a.split(b'coordinates')[1])[:2])
        if 114.11<x<114.23 and 22.245<y<22.345:out.write(json.dumps(json.loads(b'{'+a.strip().removeprefix(b'{')+b'}'),ensure_ascii=False)+'\n')
