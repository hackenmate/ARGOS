from motor import *
import csv,html
def export():
 with open('inventario.csv','w',encoding='utf-8-sig',newline='') as out,open('Galeria.html','w',encoding='utf8') as page:
  w=csv.writer(out);w.writerow(['Grupo','ID','Título','Fecha de archivo','Crédito','Estado','Ruta','SHA256','Bytes','Dimensiones','Fuente','Vista'])
  page.write("""<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>ARGOS</title><style>body{background:#091422;color:#e4f2ff;font:16px system-ui;margin:4%}a{color:#76dfdd}input{padding:12px;width:80%}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:20px}article{background:#12253a;padding:14px;border-radius:12px}img,video{width:100%;height:200px;object-fit:contain;background:black}small{color:#76dfdd}</style><h1>ARGOS / 01</h1><p>Biblioteca local · NASA · ESA Webb</p><input placeholder="Buscar por grupo, título o identificador" oninput="for(let a of document.querySelectorAll('article'))a.hidden=!a.textContent.toLowerCase().includes(this.value.toLowerCase())"><p></p><main>""")
  for g,(n,_) in groups.items():
   found=set()
   for k,_,title,date,credit,source,url,path,h,b,detail in db.execute('select * from medios where grupo=?',(g,)):
    assert hashlib.sha256(P(path).read_bytes()).hexdigest()==h,path
    w.writerow([g,k,title,date,credit,'Local',path,h,b,detail,source,url]);found.add(k)
    tag=f'<video controls preload="none" src="{path}"></video>' if g=='Videos' else f'<a href="{path}"><img loading="lazy" src="{path}"></a>'
    page.write(f'<article>{tag}<p><small>{g} · {date[:10]}</small></p>{html.escape(title)}<p><a href="{html.escape(source)}">{html.escape(k)}</a></p></article>')
   m=len(found)
   reserved={x[0] for x in db.execute("select id from medios")}
   for k,_,title,date,credit,source,url in json.loads(P(g,'cola.json').read_text()):
    if m>=n:break
    if k not in reserved:
     w.writerow([g,k,title,date,credit,'Pendiente','','','','',source,url]);m+=1
   print(g,len(found),m)
  page.write('</main>')
if __name__=='__main__':export()
