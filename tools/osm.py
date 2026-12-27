import sys, json, os
sys.path.insert(0,'data/python')
import osmium as osm
def xy(lo,la):return [round((lo-114.1717)*103038,1),round((22.2989-la)*110732,1)]
class Extract(osm.SimpleHandler):
 def __init__(self):
    super().__init__()
    self.f=open('data/ways.jsonl','w')
 def way(self,w):
    t=w.tags
    if not ('highway' in t or 'natural' in t or 'leisure' in t or 'man_made' in t or 'landuse' in t or 'water' in t or 'bridge' in t or 'railway' in t):return
    try:
        lo,la=w.nodes[0].lon,w.nodes[0].lat
        coast=t.get('natural')=='coastline'
        if not coast and not (114.12<lo<114.22 and 22.26<la<22.34):return
        points=[xy(n.lon,n.lat) for n in w.nodes]
        self.f.write(json.dumps([dict(t),points],ensure_ascii=False)+'\n')
    except (osm.InvalidLocationError,IndexError):pass
Extract().apply_file('data/hk.pbf',locations=True)
