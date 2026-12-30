"""Co-register same-site observations before measuring change."""
import json,re,math,hashlib,subprocess,concurrent.futures as cf
from collections import defaultdict
import cv2 as cv
import numpy as np
cv.setNumThreads(1)
BASE='https://mars.nasa.gov/msl-raw-images/'
LRO='https://lroc.im-ldi.com'
def mars_group(sols,fetch):
    def read(sol):
        try:return json.loads(fetch(BASE+f'image/images_sol{sol}.json'))['images']
        except Exception:return []
    groups=defaultdict(dict)
    with cf.ThreadPoolExecutor(3) as pool:
        for images in pool.map(read,sols):
            for v in images:
                if not v.get('instrument','').startswith(('FHAZ_LEFT','RHAZ_RIGHT')) or v.get('sampleType')!='full':continue
                try:
                    group=(v['site'],v['drive'],v['instrument'],v['subframeRect'],v['cameraPosition'],v['cameraVector'])
                    src=BASE+v['urlList'].split('/msl-raw-images/')[1]
                    r=dict(source=src,product=v['itemName'],date=v['utc'].rstrip('Z')+'Z',sol=int(v['sol']),site='Curiosity · '+v['site']+' / '+v['drive']+' · '+v['instrument'],geometry=list(group))
                    groups[group].setdefault(r['sol'],r)
                except (KeyError,ValueError,IndexError):continue
    return list(max(groups.values(),key=len,default={}).values())

def lunar(fetch):
    page=LRO+'/featured_sites/chang-e-3-landing-site/flip-book'
    html=fetch(page).decode()
    lat,lon=[float(re.search('"'+field+r'"\s*:\s*([0-9.-]+)',html)[1]) for field in ('latitude','longitude')]
    group=[]
    for raw in re.findall(r'\{"fileName".*?"startTime".*?\}',html):
        a=json.loads(raw)
        if not a['fileName'].startswith('/data/support/') or a['width']!=1300 or not 40<=a['incAngle']<=56:continue
        group.append(dict(source=LRO+a['fileName'],date=a['startTime'].replace(' UTC','Z').replace(' ','T'),product=a['fileName'].split('/')[-1],site=f"Chang’e 3 · {lat}° N, {lon}° E",catalogURL=page,angle=a['incAngle'],resolution=a['res']))
    return sorted(group,key=lambda r:abs(r['angle']-46))

def features(a):
    return cv.SIFT_create(nfeatures=2400,contrastThreshold=.015).detectAndCompute(a,None)

def register(ref,img,base):
    kr,dr=base
    k,d=features(img)
    if d is None or dr is None or len(dr)<2:return
    matches=[m for m,n in cv.BFMatcher().knnMatch(d,dr,k=2) if m.distance<.74*n.distance]
    if len(matches)<15:return
    p=np.float32([k[m.queryIdx].pt for m in matches])
    q=np.float32([kr[m.trainIdx].pt for m in matches])
    mat,mask=cv.estimateAffinePartial2D(p,q,method=cv.RANSAC,ransacReprojThreshold=2)
    if mat is None or mask.sum()<14 or mask.mean()<.4:return
    scale=np.linalg.norm(mat[0,:2])
    if not .76<scale<1.32 or abs(mat[0,1])>.2:return
    h,w=ref.shape
    inside=mask.ravel()>0
    if cv.contourArea(cv.convexHull(q[inside]))<.08*w*h:return
    aligned=cv.warpAffine(img,mat,(w,h))
    valid=cv.warpAffine(np.ones_like(img),mat,(w,h),flags=cv.INTER_NEAREST)
    if valid.mean()<.74:return
    err=np.linalg.norm(p@mat[:,:2].T+mat[:,2]-q,axis=1)
    return aligned,valid,dict(matrix=mat.tolist(),inliers=int(mask.sum()),medianError=round(float(np.median(err[inside])),3),overlap=round(float(valid.mean()),3))

def stack(candidates,fetch,out):
    frames=[];days=set()
    for item in candidates[:12]:
        if len(frames)>=8:break
        if item['date'][:10] in days:continue
        try:
            raw=fetch(item['source'])
            a=cv.imdecode(np.frombuffer(raw,np.uint8),cv.IMREAD_GRAYSCALE)
            if a is None or min(a.shape)<500 or a.std()<5:continue
            if not frames:
                ref=a;base=features(a);res=(a,np.ones_like(a),dict(reference=True))
            else:res=register(ref,a,base)
            if res is None:continue
            item.update(registration=res[2],rawHash=hashlib.sha256(raw).hexdigest())
            days.add(item['date'][:10]);frames.append((item,*res[:2]))
        except Exception as e:print(item['product'],type(e).__name__)
    if len(frames)<2:return []
    h,w=ref.shape
    valid=np.minimum.reduce([v for _,_,v in frames])
    size=min(w,h)//2-4
    while size>=160 and not valid[h//2-size:h//2+size,w//2-size:w//2+size].all():size-=8
    if size<160:return []
    cy=h//2
    if 'sol' in frames[0][0]:
        cy=int(h*.355)
        size=min(size,int(h*.17))
        if not valid[cy-size:cy+size,w//2-size:w//2+size].all():return []
    outitems=[]
    for r,a,_ in frames:
        crop=a[cy-size:cy+size,w//2-size:w//2+size]
        im=cv.resize(crop,(512,512),interpolation=cv.INTER_AREA)
        lo,hi=np.percentile(im,[2,98])
        if hi-lo<10:continue
        norm=np.clip((im.astype(float)-lo)*220/(hi-lo)+15,0,255).astype('uint8')
        raw=cv.imencode('.png',norm)[1].tobytes()
        digest=hashlib.sha256(raw).hexdigest()
        if any(i['hash']==digest for i in outitems):continue
        name='registered-'+digest[:24]+'.png'
        (out/name).write_bytes(raw)
        outitems.append(dict(r,file=name,hash=digest,referenceProduct=frames[0][0]['product'],crop=[w//2-size,cy-size,size*2],stretch=[float(lo),float(hi)]))
    return sorted(outitems,key=lambda a:a['date'],reverse=True)

SITES={'repeat-mars':'Marte · Estación 006','repeat-moon':'Luna · Chang’e 3','repeat-recent':'Marte · Últimas estaciones'}
def revisit(key,old,out,analyze,get=None):
    previous=[r for r in old if (out/r['file']).exists()]
    series=previous
    checked=False
    count=0
    def download(url):
        return subprocess.check_output(['curl','--proto','=https','-fsSL','--connect-timeout','6','--max-time','18','--max-filesize','10000000',url])
    get=get or download
    try:
        if key=='repeat-moon':candidates=lunar(get)
        elif key=='repeat-recent':
            last=int(json.loads(get(BASE+'image/image_manifest.json'))['latest_sol'])
            candidates=mars_group(range(last,last-16,-1),get)
        else:candidates=mars_group(range(180,191),get)
        count=len(candidates)
        if count>=2:
            checked=True
            if len(previous)<8 or any(i['product'] not in {r['product'] for r in previous} for i in candidates[:8]):
                current=stack(candidates,get,out)
                if len(current)>=2 and (key=='repeat-recent' or len(current)>=len(previous)):series=current
                else:checked=False
    except Exception as ex:print(key,type(ex).__name__)
    known={r['hash'] for r in previous}
    return dict(key=key,name=SITES[key],items=series,registered=True,candidates=count,checked=checked,
                added=sum(i['hash'] not in known for i in series),result=analyze(key,series) if len(series)>1 else None)
