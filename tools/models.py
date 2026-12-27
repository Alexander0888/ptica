"""Inspect or fetch only files selected from the official district GeoJSON query."""
import sys,json,subprocess,os,zipfile
files=json.load(open('data/sheets.json'))['features']
for row in files:
    p=row['properties']
    name=p['SHEETNO']
    if not name.startswith('11-') or not p['Format_glTF'].startswith('https://download.map.gov.hk/api/3d-zip/GLTF/11-'):continue
    if name in sys.argv:
        dest='data/'+name+'.zip'
        if not os.path.exists(dest):
            subprocess.run(['curl','-sSLf','--retry','1','--max-time','390',p['Format_glTF'],'-o',dest+'.part'],check=True)
            with zipfile.ZipFile(dest+'.part') as z:print(name,len(z.namelist()),z.namelist()[:4],flush=True)
            os.rename(dest+'.part',dest)
    elif len(sys.argv)==1:
        response=subprocess.run(['curl','-sSLI','--max-time','15',p['Format_glTF']],capture_output=True)
        print(name,[l for l in response.stdout.decode().splitlines() if 'length' in l.lower() or l.startswith('HTTP') or 'type:' in l.lower()],flush=True)
