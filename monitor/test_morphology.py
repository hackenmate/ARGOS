from morphology import *
def blank():return np.full((320,320),180,np.uint8)
def kinds(a):return {i['kind'] for i in analyze_image(a)['items']}
a=blank()
assert not kinds(a)
cv.circle(a,(140,140),40,95,-1)
assert 'geometry' in kinds(a) and 'artificial' not in kinds(a)
a=blank()
for x in (110,210):cv.circle(a,(x,100),16+5,65,-1)
cv.ellipse(a,(160,190),(46,10),0,0,360,65,-1)
assert 'face' in kinds(a)
a=blank()
for x in (40,125,210):cv.rectangle(a,(x,100),(x+45,135),85,-1)
assert 'artificial' in kinds(a)
a=blank()
cv.fillPoly(a,[np.int32([(55,55),(120,90),(180,38),(160,126),(217,177),(106,148),(46,220),(70,112)])],100)
assert 'natural' in kinds(a)
assert hazards(blank()//8)[0]
assert hazards(np.tile(np.arange(30,220,dtype=np.uint8),(160,1)))[1]
assert not any(hazards(blank()))
print('Controles de textura, geometría, simetría, repetición, oscuridad y pendiente correctos')
stripe=np.tile(np.arange(96)%12<5,(96,1)).astype(np.uint8)*120
assert regular(stripe) and not regular(blank())
assert not regular(np.tile(np.arange(96,dtype=np.uint8),(96,1)))
print('Repetición periódica y controles negativos correctos')
