"""Append a new bundle to a monthly release. Never overwrite a published asset."""
from pathlib import Path
import hashlib,json,os,subprocess,zipfile

def package(root,doc,known,name):
    new={r['hash']:r for s in doc['series'] for r in s['items'] if r['hash'] not in known}
    with zipfile.ZipFile(name,'w') as z:
        for digest,r in new.items():
            raw=(root/r['file']).read_bytes()
            if hashlib.sha256(raw).hexdigest()!=digest: raise ValueError('Integridad')
            z.writestr(r['file'],raw)
        z.writestr('manifest.json',json.dumps(dict(doc,included=list(new)),ensure_ascii=False))
    return new

if __name__=='__main__':
    root=Path('observations')
    index=root/'archive.json'
    doc=json.loads((root/'latest.json').read_text())
    known=json.loads(index.read_text()) if index.exists() else {}
    month=doc['utc'][:7]
    tag='observaciones-'+month
    name='argos-'+doc['run']+'-'+os.getenv('GITHUB_RUN_ATTEMPT','1')+'.zip'
    new=package(root,doc,known,name)
    if new:
        if subprocess.run(['gh','release','view',tag],stdout=subprocess.DEVNULL).returncode:
            subprocess.run(['gh','release','create',tag,'--target',os.environ['GITHUB_SHA'],'--latest=false','--title','ARGOS · '+month,'--notes','Imágenes nuevas y manifest.json con resultados, fechas, fuentes y sumas SHA-256.'],check=True)
        subprocess.run(['gh','release','upload',tag,name],check=True)
        for digest in new: known[digest]=tag+'/'+name
        index.write_text(json.dumps(known))
    for s in doc['series']:
        for item in s['items']: item['archive']=known[item['hash']]
    (root/'latest.json').write_text(json.dumps(doc,ensure_ascii=False))
    with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:
        print('### ARGOS ·',len(new),'imágenes archivadas',file=f)
        for s in doc['series']:
            print('-',s['name'],len(s['alerts']),'alertas de persistencia' if not s.get('catalog') else '· solo catálogo',file=f)
