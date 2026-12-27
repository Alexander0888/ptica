"""Prepare local metric layers. No network access during build or play."""
import sys, json, math, os
sys.path.insert(0,'data/python')
from shapely import Polygon,Point,LineString,box,MultiPolygon
from shapely.ops import linemerge, polygonize, unary_union
from area import outline
zone=Polygon(outline)
bounds=box(-5300,-4650,5300,5300)
near=zone.buffer(410)
def write(file,obj):
    with open('public/'+file+'.json','w') as f:
        json.dump(obj,f,separators=(',',':'),ensure_ascii=False)
def flat(coords):
    return [round(n,1) for p in coords for n in p[:2]]
def rings(q):
    return [flat(r.coords[:-1]) for r in [q.exterior,*q.interiors] if len(r.coords)>3]
def chunks(q):
    if q.geom_type=='Polygon':return [q]
    return [t for t in q.geoms if t.geom_type=='Polygon'] if hasattr(q,'geoms') else []
def prepare_buildings():
    core,outer,other=[],[],[]
    inZone=[]
    for l in open('data/local.ndjson'):
        f=json.loads(l)
        a=f['properties']
        if a['Status']!='Active':continue
        co=f['geometry']['coordinates']
        base=a['BaseHeight'] or 0
        top=a['TopHeight'] or base+(a['Storeys'] or 2)*3.25
        if top<=0 or top<base:continue
        name=a['BuildingNameEN'] or ''
        for poly in ([co] if f['geometry']['type']=='Polygon' else co):
            paths=[[(round((x-114.1717)*103038,1),round((22.2989-y)*110732,1)) for x,y in loop] for loop in poly]
            x,z=paths[0][0]
            d=math.hypot(x,z)
            if abs(x)>5200 or abs(z)>4900 or (d>3300 and top<35) or (d>2050 and top<13) or (d>1320 and top<6):continue
            q=Polygon(paths[0],paths[1:])
            if not q.is_valid:q=q.buffer(0)
            for shape in chunks(q):
                if shape.area<1: continue
                local=near.intersects(shape)
                if not local and shape.area<30:continue
                if zone.covers(shape.centroid):
                    inZone.append([top,name,round(shape.centroid.x),round(shape.centroid.y),base])
                shape=shape.simplify(.13 if local else (1 if d<2600 else 2.4))
                if not local and d>2600 and shape.area<850:shape=shape.minimum_rotated_rectangle
                if shape.geom_type!='Polygon':continue
                row=[rings(shape),round(base,2),round(top,2),a['BuildingBlockType'],name if local or top>130 else '',a['Storeys'] or 0,a['OBJECTID']]
                (core if local else outer if d<3100 or top>=150 else other).append(row)
    tallest=max(inZone)
    info={'boundary':outline,'count':len(inZone),'tallest':tallest,'area':round(zone.area),'buildings':core}
    print('Height leaders',sorted(inZone,reverse=True)[:6])
    print('Buildings in area / local / bay / far',len(inZone),len(core),len(outer),len(other))
    write('district',info);write('bay',outer);write('distance',other)
def prepare_streets():
    coast=[bounds.boundary]
    roads=[];greens=[];piers=[];ponds=[];decks=[];other=[]
    for tags,pts in map(json.loads,open('data/ways.jsonl')):
        if len(pts)<2:continue
        if tags.get('natural')=='coastline':
            cut=LineString(pts).intersection(bounds)
            if not cut.is_empty:coast.append(cut)
        x,z=pts[0]
        if abs(x)>4100 or abs(z)>3600:continue
        d=math.hypot(x,z)
        if pts[0]==pts[-1] and len(pts)>=4:
            to=None
            if tags.get('man_made')=='pier':to=piers
            elif tags.get('man_made')=='bridge' and d<1300:to=decks
            elif tags.get('natural')=='water' and d<2000:to=ponds
            elif tags.get('leisure') in ['park','garden','playground','pitch'] or tags.get('landuse') in ['grass','forest','village_green','recreation_ground'] or tags.get('natural') in ['wood','scrub','grassland']:to=greens
            if to is not None:
                for p in chunks(Polygon(pts).buffer(0).simplify(.6 if d<1300 else 2)):
                    if p.area>12:to.append(rings(p))
        kind=tags.get('highway')
        if not kind or tags.get('area')=='yes' or tags.get('tunnel','no')!='no' or tags.get('indoor') or tags.get('location') in ['underground','indoor'] or tags.get('covered')=='yes':continue
        try:layer=int(tags.get('layer','0'))
        except:layer=0
        if layer<0 or kind in ['elevator','construction','proposed','corridor','steps','platform','track','raceway']:continue
        kind=kind.split('_')[0]
        width={'motorway':11,'trunk':10,'primary':10,'secondary':8,'tertiary':7,'residential':5.5,'living':4,'service':3.6,'unclassified':5.8,'pedestrian':4.3,'footway':1.9,'path':1.4,'cycleway':1.8}.get(kind,2)
        bridge=tags.get('bridge','no')!='no'
        if d>1550 and width<6 or d>2950 and width<8:continue
        if kind in ['footway','path','cycleway'] and d>1120:continue
        if tags.get('lanes','').isdigit():width=max(3.4,int(tags['lanes'])*3.2)
        if bridge:layer=max(1,layer)
        line=LineString(pts).simplify(.22 if d<1250 else .85)
        if line.length<.1:continue
        roads.append([flat(line.coords),width,layer,kind,tags.get('name:en','') if d<1300 else '',int(tags.get('oneway')=='yes')])
    land=[]
    for surface in polygonize(unary_union(coast)):
        if surface.contains(Point(0,1120)) or surface.area<350:continue
        land.append(rings(surface.simplify(.45)))
    print('land / roads / parks / piers / bridges',len(land),len(roads),len(greens),len(piers),len(decks))
    write('streets',dict(land=land,roads=roads,greens=greens,piers=piers,ponds=ponds,decks=decks))
if __name__=='__main__':
    if 'roads' not in sys.argv:prepare_buildings()
    if 'buildings' not in sys.argv:prepare_streets()
