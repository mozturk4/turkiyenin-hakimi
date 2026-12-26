"""Harita verisini üretir. Depo kökünden çalıştırılır: python3 tools/build_map.py

Gerekenler: pip install shapely ve geo/ klasöründe iki dosya:
  geo/tr-cities.json  github.com/alpers/Turkey-Maps-GeoJSON (tr-cities.json)
  geo/world.json      npm world-atlas countries-50m.json, topojson-client ile GeoJSON yapılmış, Türkiye çıkarılmış
"""
import json,math
from shapely.geometry import shape,box,LineString
from shapely.ops import unary_union,linemerge,polylabel,transform
F=json.load(open('geo/tr-cities.json'))['features']
K=4000/(44.9-25.6)
def m(la):return math.degrees(math.log(math.tan(math.pi/4+math.radians(la)/2)))
T=m(42.2)
pr=lambda x,y,z=None:([(a-25.6)*K for a in x],[(T-m(b))*K for b in y]) if hasattr(x,'__iter__') else ((x-25.6)*K,(T-m(y))*K)
def polys(g):return [p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon']
def path(cs,close):
  o=[];px=py=None
  for x,y in cs:
    x=round(x);y=round(y)
    if px is None:o.append(f"M{x} {y}l");first=True
    elif (x,y)!=(px,py):
      o.append(('' if first else ' ')+f"{x-px} {y-py}");first=False
    px,py=x,y
  s=''.join(o).replace(' -','-')
  return s+('z' if close else '')
def pg(g,mn=0):return ''.join(path(r.coords[:-1],1) for p in polys(g) if p.area>=mn for r in [p.exterior,*p.interiors])
P={}
for f in F:
  P[f['properties']['number']]=(f['properties']['name'],transform(pr,shape(f['geometry']).buffer(0)))
ids=sorted(P);prov=[];bord=[]
for i in ids:
  n,g=P[i];n={'Afyon':'Afyonkarahisar'}.get(n,n)
  big=max(polys(g),key=lambda p:p.area);c=polylabel(big,2)
  b=big.bounds;c2=big.centroid
  # blend toward centroid if inside
  if big.buffer(-c.distance(big.exterior)*.6).contains(c2):c=c2
  prov.append(dict(id=i,n=n,d=pg(g,8),x=round(c.x),y=round(c.y),b=[round(v) for v in b]))
  for j in ids:
    if j>i and g.distance(P[j][1])<2.1:
      l=g.boundary.intersection(P[j][1].buffer(3))
      ls=[q for q in getattr(l,'geoms',[l]) if q.geom_type=='LineString']
      l=linemerge(ls) if len(ls)>1 else (ls[0] if ls else None)
      bord.append([i,j,''.join(path(q.coords,0) for q in getattr(l,'geoms',[l]) if q.length>2)])
U=unary_union([g.buffer(3) for _,g in P.values()]).buffer(-2.5)
clip=box(-8,8,82,62)
W=[]
for f in json.load(open('geo/world.json'))['features']:
  s=shape(f['geometry']).buffer(0).intersection(clip)
  if not s.is_empty:W.append(transform(pr,s).simplify(2.5).buffer(9))
W=unary_union(W).simplify(2)
o="/* 81 ilin gerçek sınırları (GeoJSON: github.com/alpers/Turkey-Maps-GeoJSON), Mercator izdüşümü.\n   build_map.py ile üretildi. d: SVG yolu, x/y: etiket noktası, b: sınır kutusu. */\nwindow.TH=window.TH||{};\nTH.MAP={w:4000,h:%d,\nprovinces:[\n%s],\n/* [il, il, ortak sınır çizgisi] : komşuluklar buradan türetilir */\nborders:[\n%s],\noutline:%s,\n/* sadeleştirilmiş kıyı: sığ su halkası için */\nhalo:%s,\nland:%s};\n"%(round(max(p['b'][3] for p in prov)),',\n'.join(json.dumps(p,ensure_ascii=False) for p in prov),',\n'.join(json.dumps(b) for b in bord),json.dumps(pg(U,8)),json.dumps(pg(U.simplify(9),400)),json.dumps(pg(W,60)))
open('js/map-data.js','w').write(o);print(len(o),len(prov),len(bord),[b[:2] for b in bord if len(b[2])<20],max(p['b'][3] for p in prov))
