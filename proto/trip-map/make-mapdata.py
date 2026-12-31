import json,math
def dp(p,e):
    if len(p)<3:return p
    st=[(0,len(p)-1)];keep={0,len(p)-1}
    while st:
        a,b=st.pop();ax,ay=p[a];bx,by=p[b];L=math.hypot(bx-ax,by-ay);m=0;k=-1
        for i in range(a+1,b):
            x,y=p[i];d=abs((bx-ax)*(ay-y)-(ax-x)*(by-ay))/L if L else math.hypot(x-ax,y-ay)
            if d>m:m=d;k=i
        if m>e:keep.add(k);st+=[(a,k),(k,b)]
    return [p[i] for i in sorted(keep)]
def polys(g):return [g['coordinates']] if g['type']=='Polygon' else g['coordinates']
def box(r):xs=[c[0] for c in r];ys=[c[1] for c in r];return min(xs),min(ys),max(xs),max(ys)
rd=lambda r,n:[round(v,n) for c in r for v in c[:2]]
EA=(123.5,32.5,132.5,43)
world=[]
for f in json.load(open('land50.geojson'))['features']:
    for p in polys(f['geometry']):
        r=[c[:2] for c in p[0]];b=box(r)
        if (b[2]-b[0])*(b[3]-b[1])<.08:continue
        r=dp(r,.05)
        if len(r)>3:world.append(rd(r,2))
near=[]
for f in json.load(open('ne_10m_land.geojson'))['features']:
    for p in polys(f['geometry']):
        r=[c[:2] for c in p[0]];b=box(r)
        if b[2]<EA[0] or b[0]>EA[2] or b[3]<EA[1] or b[1]>EA[3]:continue
        if (b[2]-b[0])*(b[3]-b[1])<.0006:continue
        if b[2]-b[0]>30:  # clip the continent roughly to the window
            r=[[max(EA[0]-4,min(EA[2]+4,x)),max(EA[1]-3,min(EA[3]+3,y))] for x,y in r]
        r=dp(r,.006)
        if len(r)>3:near.append(rd(r,3))
bord=[]
for f in json.load(open('b50.geojson'))['features']:
    g=f['geometry']
    if not g:continue
    for l in ([g['coordinates']] if g['type']=='LineString' else g['coordinates']):bord.append(rd(dp([c[:2] for c in l],.05),2))
metro={'11':'서울','21':'부산','22':'대구','23':'인천','24':'광주','25':'대전','26':'울산','29':'세종'}
import collections
kr=[];pts=collections.defaultdict(list)
for f in json.load(open('muni.json'))['features']:
    n=f['properties']['name'];c=f['properties']['code'];best=max(polys(f['geometry']),key=lambda p:abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p[0],p[0][1:]))))
    r=best[0];A=cx=cy=0
    for a,b in zip(r,r[1:]):k=a[0]*b[1]-b[0]*a[1];A+=k;cx+=(a[0]+b[0])*k;cy+=(a[1]+b[1])*k
    x,y=cx/3/A,cy/3/A
    own={'기장군':'부산 기장','강화군':'강화','옹진군':'옹진','울주군':'울주'}
    if c[:2] in metro and n not in own:nm=metro[c[:2]]
    elif n in own:nm=own[n]
    else:
        nm=n
        if '시' in nm[1:-1] and nm.endswith('구'):nm=nm[:nm.index('시',1)]
        elif nm[-1] in '시군':nm=nm[:-1]
    if c[:2]=='39' :nm={'제주':'제주','서귀포':'서귀포'}.get(nm,nm)
    pts[(nm,c[:2])].append((x,y))
out=[]
for (nm,c),l in pts.items():
    for x,y in l:out.append([('광주(경기)' if nm=='광주' and c=='31' else nm)+('(강원)' if nm=='고성' and c=='32' else '(경남)' if nm=='고성' else ''),round(y,3),round(x,3)])
center={'서울':(37.566,126.978),'부산':(35.16,129.07),'대구':(35.87,128.60),'인천':(37.456,126.705),'광주':(35.16,126.85),'대전':(36.35,127.385),'울산':(35.54,129.31),'세종':(36.48,127.29)}
w=[]
for f in json.load(open('places.geojson'))['features']:
    p=f['properties']
    if p['ADM0_A3']=='KOR' or not p.get('NAME_KO'):continue
    if p['SCALERANK']<=6 or p['POP_MAX']>250000:w.append([p['NAME_KO'],round(p['LATITUDE'],2),round(p['LONGITUDE'],2),p['ADM0_A3'],p['POP_MAX']])
w=[x[:4] for x in sorted(w,key=lambda x:-x[4])]
fix=lambda n,a:n[:-1] if a in('JPN','VNM','CHN','TWN') and n.endswith('시') and len(n)>1 else n
w=[[fix(a,c0),b,c,c0] for a,b,c,c0 in w]
ex=[('오키나와',26.33,127.8,'JPN'),('대마도',34.2,129.29,'JPN'),('하와이',21.31,-157.86,'USA'),('호치민',10.78,106.7,'VNM'),('도쿄',35.68,139.76,'JPN'),('인터라켄',46.69,7.86,'CHE'),('유후인',33.27,131.36,'JPN'),('벳푸',33.28,131.5,'JPN'),('후지산',35.36,138.73,'JPN'),('하코네',35.23,139.1,'JPN'),('다낭',16.05,108.2,'VNM'),('호이안',15.88,108.33,'VNM'),('나트랑',12.24,109.19,'VNM'),('푸꾸옥',10.22,103.97,'VNM'),('하롱',20.95,107.07,'VNM'),('사파',22.34,103.84,'VNM'),('발리',-8.65,115.2,'IDN'),('세부',10.31,123.89,'PHL'),('보라카이',11.97,121.92,'PHL'),('보홀',9.65,123.85,'PHL'),('괌',13.47,144.78,'GUM'),('사이판',15.19,145.75,'MNP'),('코타키나발루',5.98,116.07,'MYS'),('푸껫',7.89,98.39,'THA'),('치앙마이',18.79,98.98,'THA'),('파타야',12.93,100.88,'THA'),('호놀룰루',21.31,-157.86,'USA'),('몰디브',4.18,73.51,'MDV'),('칸쿤',21.16,-86.85,'MEX'),('산토리니',36.4,25.46,'GRC'),('장자제',29.12,110.48,'CHN')]
w=[x for x in w if x[0] not in('도쿄도','호찌민')]
exn={e[0] for e in ex};w=[x for x in w if x[0] not in exn]+[list(e) for e in ex]
d=dict(world=world,near=near,bord=bord,kr=out,center=center,places=w)
s='window.MAPDATA='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';'
open('mapdata.js','w').write(s);print(len(s),len(world),len(near),len(out),len(w),sorted({o[0] for o in out})[:200])
print([x for x in w if x[3] in('FRA','CHE','JPN','VNM')][:60])
