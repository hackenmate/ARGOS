from concurrent.futures import ThreadPoolExecutor
import json,subprocess,pathlib,urllib.parse
P=pathlib.Path
groups={'Marte':(2000,'mars'),'Tierra':(2000,'earth'),'Luna':(1000,'moon'),'Webb':(1000,'webb jwst nircam miri'),'Hubble':(1000,'hubble'),'Planetas':(1000,'jupiter saturn venus mercury neptune uranus'),'Sol':(1000,'sun'),'Asteroides_cometas':(1000,'asteroid comet bennu vesta ceres'),'Videos':(100,'earth mars moon sun webb')}
def get(url,t=22):
 return subprocess.check_output(['curl','-fsSL','--max-time',str(t),url],stderr=subprocess.DEVNULL)
def page(job):
 g,q,i=job
 f=P('cache')/f'{q}_{g}_{i}.json'
 if f.exists():return
 url='https://images-api.nasa.gov/search?q='+q+'&media_type='+('video' if g=='Videos' else 'image')
 if i>1:url+='&page='+str(i)
 try:
  a=json.loads(get(url))['collection']['items']
  f.write_text(json.dumps(a))
 except Exception:print('pendiente',f,flush=True)
if __name__=='__main__':
 P('cache').mkdir(exist_ok=True)
 jobs=[(g,q,i) for i in range(1,28) for g,(n,qs) in groups.items() for q in qs.split() if i<= (1 if g=='Videos' else n//100//len(qs.split())+5)]
 with ThreadPoolExecutor(10) as pool:list(pool.map(page,jobs))
