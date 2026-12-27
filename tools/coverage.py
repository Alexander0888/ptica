"""Count placed models and remaining simplified footprints in the drawn area.
A building can consist of several parts. Areas use unions at street-plan level.
"""
from match import Path,json,blocks,region,footprints,shp

entries=json.loads(Path('public/models.json').read_text())
owner={key:e['name'] for e in entries for key in e['replace']}
area=[];rich=[];missing=[];detail=0;total=0
for q,(_,b,h,k,n,levels,key) in zip(footprints,blocks):
    if not q.intersects(region):continue
    footprint=q.intersection(region)
    area.append(footprint)
    if key in owner:rich.append(footprint)
    if not region.covers(q.centroid):continue
    total+=1
    if key in owner:detail+=1
    else:missing.append([round((h-b)*q.area),n,round(q.centroid.x),round(q.centroid.y),b,h,key])
coverage=round(100*shp.union_all(rich).area/shp.union_all(area).area,2)
report={'models':len(entries),'inside':total,'replaced':detail,'areaPercent':coverage,'missing':sorted(missing,reverse=True)}
print('Models',len(entries),'detailed building parts',detail,'of',total,'area',coverage,'%')
print('Largest simplified sections by volume')
for it in report['missing'][:10]:print(it)
Path('previews/coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=1))
