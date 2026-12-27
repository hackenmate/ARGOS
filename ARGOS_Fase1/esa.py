from catalogo import *
import re,html
def esa(i):
 f=P('cache',f'esa{i}.json')
 if f.exists():return
 s=get(f'https://esawebb.org/images/page/{i}/').decode()
 a=[['ESA-'+k,'Webb',html.unescape(t),'','ESA/Webb · consultar ficha','https://esawebb.org/images/'+k+'/',url] for k,t,url in re.findall(r"id: '([^']+)',\s+title: '(.*?)',\s+width: .*?src: '(https://cdn.esawebb.org/archives/images/thumb300y/[^']+)'",s,re.S)]
 print(i,len(a))
 if a:f.write_text(json.dumps(a))
if __name__=='__main__':
 with ThreadPoolExecutor(5) as pool:list(pool.map(esa,range(1,10)))
