from collect import *
import collect as c
import tempfile
with tempfile.TemporaryDirectory() as d:
    c.OUT=Path(d)
    def sample(v):
        a=np.zeros((1024,1024,3),np.uint8)
        a[100:900,100:900]=v
        buf=io.BytesIO()
        Image.fromarray(a).save(buf,'JPEG')
        return buf.getvalue()
    try: validate(sample(0),'0171')
    except ValueError: pass
    else: raise AssertionError('Imagen vacía aceptada')
    c.candidates=lambda key:[('2026-01-02','a'),('2026-01-01','b')]
    c.fetch=lambda url:sample(160 if url=='a' else 60)
    a=collect('0171',[])
    assert a['added']==2 and a['result']['percent']>95
    b=collect('0171',a['items'])
    assert b['added']==0 and len(b['items'])==2
    c.candidates=lambda key:[]
    assert not collect('0171',b['items'])['checked']
print('Validación, diferencia, duplicados y fuente caída correctos')
