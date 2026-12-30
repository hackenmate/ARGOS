from collect import *
import collect as c
import tempfile
with tempfile.TemporaryDirectory() as d:
    c.OUT=Path(d)
    def sample(v):
        a=np.zeros((1280,1280,3),np.uint8)
        a[100:1200,100:1200]=v
        buf=io.BytesIO()
        Image.fromarray(a).save(buf,'PNG')
        return buf.getvalue()
    try: validate(sample(0),'171')
    except ValueError: pass
    else: raise AssertionError('Imagen vacía aceptada')
    c.candidates=lambda key:[('2026-01-02','a'),('2026-01-01','b')]
    c.fetch=lambda url:sample(160 if url=='a' else 60)
    a=collect('171',[])
    assert a['added']==2 and a['result']['percent']>95
    b=collect('171',a['items'])
    assert b['added']==0 and len(b['items'])==2
    c.candidates=lambda key:[]
    assert not collect('171',b['items'])['checked']
print('Validación, diferencia, duplicados y fuente caída correctos')
import archive,zipfile
orig=c.analyze
entries=[dict(date=str(i),hash=str(i)) for i in range(6)]
series=dict(key='goes',items=entries)
def fake(k,items):
    grid=np.zeros((16,16))
    grid[3,4]=45
    grid[0,int(items[0]['date'])]=90
    return dict(grid=grid.tolist())
c.analyze=fake
assert persistence(series)==[dict(row=3,col=4,scores=[45.0]*3)]
entries[0]=entries[1]
assert not persistence(series)
c.analyze=orig
with tempfile.TemporaryDirectory() as folder:
    path=Path(folder)
    (path/'sample').write_bytes(b'argos')
    hashval=hashlib.sha256(b'argos').hexdigest()
    doc=dict(series=[dict(items=[dict(hash=hashval,file='sample')])])
    name=path/'out.zip'
    assert archive.package(path,doc,{},name)
    assert zipfile.ZipFile(name).read('sample')==b'argos'
    assert not archive.package(path,doc,{hashval:'old'},name)
print('Persistencia, archivo y deduplicación correctos')
from revisit import register,features,cv
rng=np.random.default_rng(120)
ref=cv.GaussianBlur(rng.integers(0,255,(600,600),np.uint8),(5,5),1)
base=features(ref)
test=cv.warpAffine(ref,np.float32([[1,0,15],[0,1,-9]]),(600,600))
fit=register(ref,test,base)
assert fit and fit[2]['medianError']<.5
assert not register(ref,rng.integers(0,255,ref.shape,np.uint8),base)
assert not register(ref,np.zeros_like(ref),base)
assert not register(ref,cv.warpAffine(ref,np.float32([[1,0,210],[0,1,0]]),(600,600)),base)
print('Registro, terreno distinto, falta de textura y cobertura insuficiente correctos')
