"""ARGOS rolling observation window. No credentials or writes to main."""
import concurrent.futures as cf
import hashlib, io, json, os, re, subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
import numpy as np
from PIL import Image
from planet import collect_planet
from morphology import process
from revisit import revisit,SITES

OUT=Path('observations')
NOW=datetime.now(timezone.utc)
NAMES={'goes':'Tierra · GOES-19 GeoColor','viirs':'Tierra · NOAA-20 VIIRS','171':'Sol · GOES-19 SUVI 171 Å','304':'Sol · GOES-19 SUVI 304 Å'}

def fetch(url):
    return subprocess.check_output(['curl','--proto','=https','-fsSL','--max-time','35','--retry','1','--max-filesize','12000000',url])

def candidates(key):
    if key=='viirs':
        for days in range(1,7):
            date=(NOW-timedelta(days=days)).date().isoformat()
            yield date,'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_NOAA20_CorrectedReflectance_TrueColor&STYLES=&FORMAT=image/jpeg&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=2048&HEIGHT=1024&TIME='+date
        return
    if key=='goes':
        base='https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/'
        files=sorted(set(re.findall(r'\d{11}_GOES19-ABI-FD-GEOCOLOR-1808x1808.jpg',fetch(base).decode())),reverse=True)
        for f in files[::36][:4]:
            yield datetime.strptime(f[:11],'%Y%j%H%M').isoformat()+'Z',base+f
    else:
        base='https://services.swpc.noaa.gov'
        feed=json.loads(fetch(base+'/products/animations/suvi-primary-'+key+'.json'))
        for item in reversed(feed):
            url=item['url']
            match=re.fullmatch(r'/images/animations/suvi/primary/'+key+'/or_suvi-l2-ci'+key+r'_g19_s(\d{8}T\d{6})Z_e\d{8}T\d{6}Z_v[0-9-]+\.png',url)
            if match:
                yield datetime.strptime(match[1],'%Y%m%dT%H%M%S').isoformat()+'Z',base+url

def validate(raw,key):
    with Image.open(io.BytesIO(raw)) as im:
        expected={'goes':(1808,1808),'viirs':(2048,1024)}.get(key,(1280,1280))
        if im.format!=('PNG' if key.isdigit() else 'JPEG') or im.size!=expected: raise ValueError('formato')
        a=np.asarray(im.convert('L').resize((256,128)))
        if a.std()<5 or (a>12).mean()<.25: raise ValueError('cobertura')

def analyze(key,entries):
    frames=[]
    for r in entries[:2]:
        with Image.open(OUT/r['file']) as im:
            frames.append(np.asarray(im.convert('RGB').resize((512,256 if key=='viirs' else 512)),dtype=np.float32))
    a,b=frames
    h,w=a.shape[:2]
    y,x=np.ogrid[:h,:w]
    if key in SITES:mask=np.ones((h,w),dtype=bool)
    elif key=='viirs': mask=(a.mean(2)>12)&(b.mean(2)>12)
    else: mask=((y-h/2)**2+(x-w/2)**2)<(w*(.37 if key!='goes' else .46))**2
    changed=(((a-b)**2).mean(2)>40**2)&mask
    def blocks(v): return v.reshape(h//32,32,16,32).sum((1,3))
    count=blocks(mask)
    scores=np.where(count>=512,100*blocks(changed)/np.maximum(count,1),-1)
    return dict(percent=round(float(changed.sum()*100/max(1,mask.sum())),2),grid=scores.round(2).tolist(),valid=int(mask.sum()))

def collect(key,old):
    if key in SITES:return revisit(key,old,OUT,analyze)
    if key in ('mars','moon'): return collect_planet(key,old,fetch,OUT)
    items=[r for r in old if (OUT/r['file']).is_file()]
    seen={r['date'] for r in items}
    hashes={r['hash'] for r in items}
    added=0
    checked=False
    try:
        first=None
        for index,(date,url) in enumerate(candidates(key)):
            if index>=220: break
            stamp=datetime.fromisoformat(date.replace('Z','+00:00')).replace(tzinfo=timezone.utc)
            if first and (first-stamp).total_seconds()<5*3600: continue
            if date in seen:
                checked=True
                if len(items)>=2: break
                first=stamp
                continue
            try:
                raw=fetch(url)
                validate(raw,key)
                digest=hashlib.sha256(raw).hexdigest()
                if digest in hashes:
                    checked=True
                    break
                file=key+'-'+digest[:20]+('.png' if key.isdigit() else '.jpg')
                (OUT/file).write_bytes(raw)
                items.append(dict(date=date,source=url,file=file,hash=digest))
                hashes.add(digest)
                first=stamp
                checked=True
                added+=1
                if len(items)>=2: break
            except Exception as exc:
                print(key,date,type(exc).__name__,flush=True)
                if key.isdigit() and index<2: continue
                if key!='viirs': break
    except Exception as exc:
        print(key,type(exc).__name__,flush=True)
    items=sorted(items,key=lambda r:r['date'],reverse=True)[:12]
    return dict(key=key,name=NAMES[key],items=items,added=added,checked=checked,result=analyze(key,items) if len(items)>1 else None)

def persistence(s):
    # Three non-overlapping pairs. Require the same cell to stand out in every pair.
    entries=s['items'][:6]
    if s.get('catalog') or len(entries)<6 or len({e['hash'] for e in entries})!=6 or len({e['date'] for e in entries})!=6: return []
    grids=[np.array(analyze(s['key'],entries[i:i+2])['grid']) for i in (0,2,4)]
    hits=np.ones_like(grids[0],dtype=bool)
    for grid in grids:
        good=grid[grid>=0]
        if good.size<10:return []
        hits &= (grid>=max(10,np.percentile(good,90))) & (grid>np.median(good)+5)
    cells=[dict(row=int(y),col=int(x),scores=[float(g[y,x]) for g in grids]) for y,x in zip(*np.where(hits))]
    return sorted(cells,key=lambda c:min(c['scores']),reverse=True)

def main():
    OUT.mkdir(exist_ok=True)
    path=OUT/'latest.json'
    old={s['key']:s['items'] for s in json.loads(path.read_text())['series']} if path.exists() else {}
    with cf.ThreadPoolExecutor(4) as pool:
        series=list(pool.map(lambda key:collect(key,old.get(key,[])),[*NAMES,"mars","moon",*SITES]))
    for s in series:
        s['alerts']=persistence(s)
        print(s['name'],len(s['items']),s['added'],s['checked'],[r['date'] for r in s['items'][:2]])
        if not s['checked']: print('::warning::Fuente sin verificar '+s['key'])
    if not any(s['checked'] and s['result'] for s in series): raise RuntimeError('Sin pares verificables. Se conserva el despliegue anterior.')
    process(series,OUT)
    payload=dict(utc=NOW.isoformat(),run=os.environ.get('GITHUB_RUN_ID','local'),series=series)
    path.with_suffix('.tmp').write_text(json.dumps(payload,ensure_ascii=False))
    path.with_suffix('.tmp').replace(path)
    keep={r['file'] for s in series for r in s['items']}
    for f in [*OUT.glob('*.jpg'),*OUT.glob('*.png')]:
        if f.name not in keep: f.unlink()
if __name__=='__main__': main()
