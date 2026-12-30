from datetime import datetime
from hashlib import sha256
from io import BytesIO
from PIL import Image
import html,json,re

def catalog(key,fetch):
    if key=='mars':
        url='https://mars.nasa.gov/rss/api/?feed=raw_images&category=mars2020&feedtype=json&num=10&page=0&order=sol%20desc'
        for a in json.loads(fetch(url))['images']:
            src=a['image_files'].get('full_res','')
            if src.startswith('https://mars.nasa.gov/mars2020-raw-images/'):
                yield dict(date=a['date_taken_utc'].rstrip('Z')+'Z',source=src,title=a['title'],credit=a['credit'],product=a['imageid'])
    else:
        host='https://lroc.im-ldi.com'
        page=fetch(host+'/images').decode()
        for number,card in re.findall(r'href="/images/(\d+)">(.*?)</a>',page,re.S):
            match=re.search(r'card-img-top" alt="([^"]*)" src="(/ckeditor_assets/pictures/[^"]+)"',card)
            date=re.search(r'Published on (\d+ \w+ \d{4})',card)
            if match and date and re.search(r'M\d{7,}[LR]',match[2]):
                yield dict(date=datetime.strptime(date[1],'%d %b %Y').date().isoformat(),source=host+'/images/'+number,
                           asset=host+match[2],title=html.unescape(match[1]),credit='NASA/GSFC/LROC · '+host+'/images/'+number,product='LROC-'+number)

def collect_planet(key,old,fetch,out):
    items=[r for r in old if (out/r['file']).is_file()]
    added=0
    checked=False
    try:
        for i,r in enumerate(catalog(key,fetch)):
            if i>=6 or added>=2: break
            if len(items)>=12 and r['date']<=min(v['date'] for v in items): continue
            if any(v['product']==r['product'] for v in items):
                checked=True
                continue
            try:
                raw=fetch(r.get('asset',r['source']))
                with Image.open(BytesIO(raw)) as im:
                    if im.format not in ('JPEG','PNG') or min(im.size)<128 or im.width*im.height>25000000: continue
                    im.load()
                    if im.convert('L').getextrema()[1]<20: continue
                    digest=sha256(raw).hexdigest()
                    if any(v['hash']==digest for v in items): continue
                    name=key+'-'+digest[:20]+('.png' if im.format=='PNG' else '.jpg')
                    (out/name).write_bytes(raw)
                    items.append(dict(r,file=name,hash=digest))
                    added+=1
                    checked=True
            except Exception as ex: print(key,type(ex).__name__)
    except Exception as ex: print(key,type(ex).__name__)
    return dict(key=key,name='Marte · Perseverance' if key=='mars' else 'Luna · LROC',items=sorted(items,key=lambda v:v['date'],reverse=True)[:12],checked=checked,added=added,result=None,catalog=True)
