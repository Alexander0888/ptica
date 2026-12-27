import sys,math,json
sys.path.insert(0,'data/python')
from PIL import Image
# Decode Terrarium numeric elevation values, not RGB imagery.
tiles=[Image.open('data/hill-%d.png'%y) for y in [893,894]]
def sample(x,z):
    lat,lon=22.2989-z/110732,114.1717+x/103038
    i=math.floor(((180+lon)/360*2048-1673)*256)
    j=math.floor(((1-math.asinh(math.tan(math.radians(lat)))/math.pi)*1024-893)*256)
    r,g,b=tiles[j//256].getpixel((i,j%256))[:3]
    return max(0,r*256+g-32768)
vals=[sample(x*70,z*70) for z in range(-104,105) for x in range(-99,100)]
print(max(vals),min(vals))
json.dump(vals,open('public/relief.json','w'),separators=(',',':'))
