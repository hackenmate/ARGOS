from catalogo import *
import hashlib,io,sys,os,threading,sqlite3
from PIL import Image
from itertools import zip_longest
lock=threading.Lock()
db=sqlite3.connect('argos.db',check_same_thread=False)
db.execute('create table if not exists medios(id text primary key,grupo text,titulo text,fecha text,credito text,fuente text,url text,ruta text,sha text unique,bytes integer,detalle text)')
def build():
 seen=set()
 for g,(n,qs) in groups.items():
  rows=[]
  for i in range(1,28):
   lists=[]
   for q in qs.split():
    f=P('cache')/f'{q}_{g}_{i}.json'
    if f.exists():lists.append(json.loads(f.read_text()))
   for batch in zip_longest(*lists):
    for a in batch:
     if not a:continue
     d=a['data'][0];k=d['nasa_id']
     if k in seen:continue
     url=next((x['href'] for x in a.get('links',[]) if x['rel']=='preview'),'')
     if not url:continue
     seen.add(k)
     rows.append([k,g,d['title'],d.get('date_created',''),d.get('secondary_creator',d.get('center','')),a['href'],url])
  if g=="Webb":
   for file in sorted(P("cache").glob("esa*.json")):
    for row in json.loads(file.read_text()):
     if row[0] not in seen:rows.append(row);seen.add(row[0])
  print(g,len(rows))
  P(g).mkdir(exist_ok=True)
  P(g,'cola.json').write_text(json.dumps(rows))
def fetch(r):
 k,g,*_=r
 video=g=='Videos'
 try:
  url=r[-1]
  if video:
   links=json.loads(get(r[-2].replace(' ','%20')))
   url=next(x for t in ['~mobile.mp4','~small.mp4','~medium.mp4','~orig.mp4'] for x in links if x.endswith(t))
  url=url.replace(' ','%20')
  data=get(url,180 if video else 30)
  h=hashlib.sha256(data).hexdigest()
  path=P(g,h[:20]+('.mp4' if video else '.jpg'))
  if video:
   tmp=path.with_suffix('.part');tmp.write_bytes(data)
   try:
    info=subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=p=0',str(tmp)]).decode().strip()
    if not info:raise ValueError()
   finally:tmp.unlink(missing_ok=True)
  else:
   im=Image.open(io.BytesIO(data));im.load();info=str(im.size)
   if im.format!='JPEG':path=path.with_suffix('.'+im.format.lower())
  with lock:
   if db.execute('select count(*) from medios where grupo=?',(g,)).fetchone()[0]>=groups[g][0]:return
   db.execute('insert into medios values(?,?,?,?,?,?,?,?,?,?,?)',(*r[:-1],url,path.as_posix(),h,len(data),info))
   try:path.write_bytes(data);db.commit()
   except:db.rollback();raise
 except Exception as e:
  with lock:
   with open("fallos.txt","a") as f:print(k,file=f)
   with open('errores.log','a') as f:print(g,k,type(e).__name__,file=f)
if __name__=='__main__':
 if 'build' in sys.argv:build()
 else:
  done={x[0] for x in db.execute('select id from medios')}
  queues=[]
  failed=set(P("fallos.txt").read_text().splitlines()) if P("fallos.txt").exists() else set()
  for g,(n,_) in groups.items():
   if not P(g,'cola.json').exists():continue
   count=db.execute('select count(*) from medios where grupo=?',(g,)).fetchone()[0]
   if count<n:queues.append([r for r in json.loads(P(g,'cola.json').read_text()) if r[0] not in done and r[0] not in failed][:int(sys.argv[1]) if len(sys.argv)>1 else n-count])
  with ThreadPoolExecutor(6) as pool:list(pool.map(fetch,(r for batch in zip_longest(*queues) for r in batch if r)))
