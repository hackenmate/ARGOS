"""Explainable visual hypotheses, not object provenance or elevation estimates."""
import cv2 as cv
import numpy as np
from math import hypot,pi

def load(path):
    a=cv.imread(str(path),cv.IMREAD_GRAYSCALE)
    if a is None:raise ValueError('Imagen ilegible')
    k=min(1,640/max(a.shape))
    return cv.resize(a,None,fx=k,fy=k,interpolation=cv.INTER_AREA)

def overlap(a,b):
    x,y,w,h=a
    u,v,p,q=b
    area=max(0,min(x+w,u+p)-max(x,u))*max(0,min(y+h,v+q)-max(y,v))
    return area/min(w*h,p*q)

def hazards(a):
    # Estimate local shade, and opposed light/dark slopes characteristic of relief.
    patch=cv.resize(a,(40,40),interpolation=cv.INTER_AREA).astype(np.float32)
    low=cv.GaussianBlur(patch,(0,0),5)
    dark=(patch<42)|((patch<100)&(patch<low-32))
    shadow=dark.mean()>.19
    yy,xx=np.mgrid[-1:1:40j,-1:1:40j]
    delta=low-low.mean()
    slope=hypot((delta*xx).mean(),(delta*yy).mean())/(delta.std()+.01)
    relief=delta.std()>9 and slope>.32
    return bool(shadow),bool(relief)

def regular(a):
    # A repeated motif must give autocorrelation peaks at two whole periods,
    # with a clear intervening drop. A plain edge is not a repetition.
    if min(a.shape)<48:return False
    patch=cv.resize(a,(96,96)).astype(np.float32)
    high=patch-cv.GaussianBlur(patch,(0,0),4)
    if high.std()<4:return False
    core=high[30:66,30:66]
    if core.std()<4:return False
    scores=cv.matchTemplate(high,core,cv.TM_CCOEFF_NORMED)
    theta=np.arange(24)*pi/24
    r=np.arange(31)[:,None]
    s=scores[np.rint(30+r*np.sin(theta)).astype(int),np.rint(30+r*np.cos(theta)).astype(int)]
    for period in range(6,16):
        if np.any((s[period]>.47)&(s[2*period]>.37)&(s[period//2]<.12)):return True
    return False

def analyze_image(a,others=()):
    h,w=a.shape
    gray=cv.GaussianBlur(a,(5,5),1)
    edges=cv.Canny(gray,38,95)
    closed=cv.morphologyEx(edges,cv.MORPH_CLOSE,np.ones((3,3),np.uint8))
    candidates=[]
    def add(kind,box,rank,reason):
        x,y,p,q=box
        if p<14 or q<14 or p*q>.78*w*h:return
        pad=max(4,int(max(p,q)*.14))
        l=max(0,x-pad);t=max(0,y-pad);r=min(w,x+p+pad);b=min(h,y+q+pad)
        patch=a[t:b,l:r]
        shade,relief=hazards(patch)
        support=0
        for alt in others:
            if alt.shape!=a.shape:continue
            other=alt[t:b,l:r]
            if patch.std()>5 and other.std()>5 and cv.matchTemplate(patch,other,cv.TM_CCOEFF_NORMED)[0,0]>.65:support+=1
        candidates.append(dict(kind=kind,box=[int(l),int(t),int(r-l),int(b-t)],rank=int(rank),
           reason=reason,shadow=shade,relief=relief,support=support,compared=len(others)))
    # Validate circles against edge samples spread around the full circumference.
    radius=min(h,w)//9
    if radius>12 and (edges>0).mean()<.16:
        circles=cv.HoughCircles(gray,cv.HOUGH_GRADIENT,1.2,26,param1=95,param2=30,minRadius=10,maxRadius=radius)
        if circles is not None:
            gx,gy=(cv.Sobel(gray,cv.CV_32F,i,1-i) for i in (1,0))
            theta=np.linspace(0,2*pi,72,endpoint=False)
            for x,y,r in np.rint(circles[0,:50]).astype(int):
                if x-r<0 or y-r<0 or x+r>=w or y+r>=h:continue
                hits=np.zeros(theta.shape,dtype=bool)
                for delta in (-2,-1,0,1,2):
                    yy=np.clip(np.rint(y+(r+delta)*np.sin(theta)).astype(int),0,h-1)
                    xx=np.clip(np.rint(x+(r+delta)*np.cos(theta)).astype(int),0,w-1)
                    u,v=gx[yy,xx],gy[yy,xx]
                    radial=np.abs(u*np.cos(theta)+v*np.sin(theta))
                    hits|=(edges[yy,xx]>0)&(radial>.88*np.hypot(u,v))
                if hits.mean()>.52 and hits.reshape(4,18).mean(1).min()>.32:
                    add('geometry',(x-r,y-r,2*r,2*r),80*hits.mean(),'Arco circular con apoyo en los cuatro cuadrantes. Origen por verificar')
    rectangles=[]
    for cnt in sorted(cv.findContours(closed,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)[0],key=cv.contourArea,reverse=True)[:350]:
        area=cv.contourArea(cnt)
        if area<220:break
        box=cv.boundingRect(cnt)
        x,y,p,q=box
        if min(p,q)<14 or x<2 or y<2 or x+p>=w-2 or y+q>=h-2:continue
        length=cv.arcLength(cnt,True)
        poly=cv.approxPolyDP(cnt,.025*length,True)
        circ=4*pi*area/(length*length)
        hull=area/max(1,cv.contourArea(cv.convexHull(cnt)))
        rect=cv.minAreaRect(cnt)
        rw,rh=rect[1]
        fill=area/max(1,rw*rh)
        if len(poly)==4 and fill>.88 and cv.isContourConvex(poly):
            add('geometry',box,85,'Cuatro lados y contorno rectangular')
            if min(rw,rh)>14 and not any(overlap(box,b[0])>.65 for b in rectangles):
                rectangles.append((box,rect[2]%90,area))
        elif circ>.76 and hull>.93:
            add('geometry',box,75+15*circ,'Contorno casi circular, compatible también con un cráter')
        elif len(poly) in (3,5,6) and hull>.94 and cv.isContourConvex(poly):
            add('geometry',box,72,'Contorno convexo de '+str(len(poly))+' lados')
        elif hull<.84 and circ<.55 and area>500 and area/(p*q)>.17:
            add('natural',box,62+20*(1-hull),'Borde irregular con entrantes y salientes')
    # A single rectangle is insufficient. Require an aligned triplet at similar spacing.
    for box,angle,area in rectangles[:70]:
        x,y,p,q=box
        pts=[]
        for other,theta,size in rectangles:
            u,v,b,d=other
            dx=u+b/2-x-p/2;dy=v+d/2-y-q/2
            if .68<size/area<1.47 and min(abs(theta-angle),90-abs(theta-angle))<7 and .75*min(p,q)<hypot(dx,dy)<3.8*max(p,q):
                pts.append((dx,dy,other))
        for i,(dx,dy,f) in enumerate(pts):
            for ex,ey,g in pts[:i]:
                if hypot(dx+ex,dy+ey)<.19*hypot(dx,dy):
                    whole=cv.boundingRect(np.int32([(u,v) for u,v,b,d in (box,f,g)]+[(u+b-1,v+d-1) for u,v,b,d in (box,f,g)]))
                    add('artificial',whole,96,'Tres rectángulos alineados de tamaño, giro y separación similares')
    # Dark symmetric spots and a lower horizontal mark.
    spots=[]
    for c in cv.findContours(cv.threshold(gray,0,255,cv.THRESH_BINARY_INV+cv.THRESH_OTSU)[1],cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)[0]:
        x,y,p,q=cv.boundingRect(c)
        if min(p,q)>=5 and max(p,q)<min(w,h)*.38 and cv.contourArea(c)>.44*p*q:
            spots.append((x+p/2,y+q/2,p,q))
    spots=sorted(spots,key=lambda v:-v[2]*v[3])[:100]
    eyes=[s for s in spots if .66<s[2]/s[3]<1.5]
    for x,y,p,q in eyes:
        for u,v,b,d in eyes:
            gap=u-x
            if not 1.7*p<gap<5*p or abs(y-v)>.14*gap or not .7<b/p<1.45 or not .7<d/q<1.45:continue
            for mx,my,mw,mh in spots:
                if abs(mx-(u+x)/2)<.16*gap and .48*gap<my-y<1.35*gap and .55*gap<mw<1.6*gap and mw>1.65*mh:
                    add('face',(int(x-p/2),int(min(y,v)-q/2),int(gap+p),int(my-y+q/2+mh)),88,'Dos manchas simétricas y un trazo inferior similar a una boca')
                    break
    # Irregular terrain without closed outlines.
    step=min(h,w)//4
    if step>=32:
        for y in range(0,h-step+1,step):
            for x in range(0,w-step+1,step):
                tile=edges[y:y+step,x:x+step]
                if .08<(tile>0).mean()<.35:
                    lines=cv.HoughLinesP(tile,1,pi/180,threshold=step//3,minLineLength=step*.56,maxLineGap=3)
                    if lines is None:add('natural',(x,y,step,step),54,'Textura fragmentada sin rectas largas dominantes')
    for v in candidates:
        if v['kind']=='natural':
            x,y,p,q=v['box']
            if regular(a[y:y+q,x:x+p]):
                v.update(kind='geometry',rank=81,reason='Motivo repetido con separación regular, compatible con surcos o huellas')
    selected=[]
    for kind in ['artificial','face','geometry','natural']:
        pool=[v for v in candidates if v['kind']==kind]
        pool.sort(key=lambda v:(v['shadow']+v['relief'],-v['support'],-v['rank']))
        final=[]
        for v in pool:
            if not any(overlap(v['box'],i['box'])>.55 for i in final):final.append(v)
            if len(final)>=10:break
        selected.extend(final)
    return dict(width=w,height=h,items=selected)

def process(series,root):
    cv.setNumThreads(1)
    for s in series:
        signature=','.join(i['hash'] for i in s['items']) if s.get('registered') else 'single'
        if all(r.get('morphology',{}).get('version')=='12.2'+signature for r in s['items']):continue
        frames=[load(root/r['file']) for r in s['items']]
        for j,(item,a) in enumerate(zip(s['items'],frames)):
            peers=[b for k,b in enumerate(frames) if k!=j] if s.get('registered') else []
            item['morphology']=dict(analyze_image(a,peers),version='12.2'+signature)
