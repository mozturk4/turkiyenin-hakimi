"""Gerçek arazi kabartması: Natural Earth gölgeli rölyefinden yarı saydam ışık/gölge katmanı üretir."""
import numpy as np,cv2,json,math,re
src=cv2.imread('geo/shadedrelief.jpg').astype(np.float32)
SH,SW=src.shape[:2];print(SW,SH)
def make(inv,x0,y0,x1,y1,W,out,blur,gain,land):
  H=round(W*(y1-y0)/(x1-x0));X,Y=np.meshgrid(np.linspace(x0,x1,W),np.linspace(y0,y1,H))
  lo,la=inv(X,Y);mx=((lo+180)/360*SW).astype(np.float32);my=((90-la)/180*SH).astype(np.float32)
  im=cv2.remap(src,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
  g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)
  m=land(W,H);w=cv2.GaussianBlur(m,(0,0),blur)+1e-3
  d=(g-cv2.GaussianBlur(g*m,(0,0),blur)/w)
  # ince doku: yüksek geçiren bileşen güçlendirilir
  d=cv2.GaussianBlur(d,(0,0),1.1)+0.35*(g-cv2.GaussianBlur(g,(0,0),2.2))
  a=np.clip(np.abs(d)*gain,0,np.where(d<0,150,120));a*=m
  o=np.zeros((H,W,4),np.uint8);o[...,3]=a
  o[d>=0,:3]=(225,248,255);o[d<0,:3]=(70,18,40)
  e=int(W*.07);rx=np.clip(np.minimum(np.arange(W),np.arange(W)[::-1])/e,0,1);ry=np.clip(np.minimum(np.arange(H),np.arange(H)[::-1])/e,0,1)
  o[...,3]=(np.round(o[...,3]*rx[None]*ry[:,None]/6)*6).astype(np.uint8)
  from PIL import Image
  Image.fromarray(o[...,[2,1,0,3]]).save(out,quality=30,alpha_quality=40,method=6)
import cairosvg
def raster(paths,vb):
  def f(W,H):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb[0]} {vb[1]} {vb[2]-vb[0]} {vb[3]-vb[1]}" width="{W}" height="{H}" preserveAspectRatio="none"><rect x="-9999" y="-9999" width="30000" height="30000" fill="#000"/>'+''.join(f'<path fill="#fff" d="{p}"/>' for p in paths)+'</svg>'
    b=np.frombuffer(cairosvg.svg2png(svg.encode()),np.uint8);return cv2.imdecode(b,cv2.IMREAD_GRAYSCALE).astype(np.float32)/255
  return f
def get(f,k):
  s=open('js/'+f).read();return json.loads(re.search(r'^'+k+r':(".*?")[,}]',s,re.M).group(1))
K=4000/(44.9-25.6);mer=lambda la:math.degrees(math.log(math.tan(math.pi/4+math.radians(la)/2)));T=mer(42.2)
i1=lambda X,Y:(X/K+25.6,np.degrees(2*np.arctan(np.exp(np.radians(T-Y/K)))-np.pi/2))
b=(-800,-700,4800,2600);make(i1,*b,1600,'img/kabartma-turkiye.webp',26,2.45,raster([get('map-data.js','outline'),get('map-data.js','land')],b))
P=json.load(open('geo/proj.json'));p0=math.radians(52)
def i2(X,Y):
  x=X/P['K']+P['OX'];y=-(Y/P['K']+P['OY']);r=np.hypot(x,y)+1e-12;c=2*np.arcsin(np.clip(r/2,0,1))
  return 15+np.degrees(np.arctan2(x*np.sin(c),r*np.cos(p0)*np.cos(c)-y*np.sin(p0)*np.sin(c))),np.degrees(np.arcsin(np.cos(c)*np.sin(p0)+y*np.sin(c)*np.cos(p0)/r))
b=(-500,-300,4600,P['H']+400);make(i2,*b,1650,'img/kabartma-avrupa.webp',30,2.5,raster([get('map-europe.js','outline'),get('map-europe.js','land')],b))
