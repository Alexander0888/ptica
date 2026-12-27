import sys,zipfile,json,os
sys.path.insert(0,'data/python')
import numpy as np
import shapely as shp
from pathlib import Path
root=Path('data')
def grid():
   cache=root/'elevations.npy'
   if cache.exists():return np.load(cache)
   with zipfile.ZipFile(root/'hk-dtm.zip') as z:
      f=z.open(z.namelist()[0]);header={}
      for i in range(6):
          k,v=f.readline().split()
          header[k]=float(v)
      # Grid centres are at E800000 +5*j, N848000 -5*i (HK1980).
      # Use a local 2 km square around E835735, N817775.
      ar=np.zeros((401,401))
      for i,row in enumerate(f):
         k=i-(848000-817775)//5+200
         if k<0:continue
         if k>400:break
         a=(835735-800000)//5-200
         ar[k]=np.fromstring(row,sep=' ')[a:a+401]
   np.save(cache,ar)
   return ar

if __name__=='__main__':
   q=grid()
   for x,z in [(0,0),(310,297),(330,320),(-214,-112),(-76,-113),(-330,-95),(35,516),(20,420),(277,-230),(-127,266)]:
      print('xy',x,z,q[200+round(z/5),200+round(x/5)])
   print(np.quantile(q,[.1,.2,.3,.4,.5,.6,.7,.8,.9,.95,.99,1]))
   for z in range(-500,650,50):
      print(z,' '.join(str(round(v)).rjust(2) for v in q[200+z//5,90:320:10]))
