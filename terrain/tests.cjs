const {decode,illuminate,assess}=require('./solar.js'),assert=require('node:assert/strict')
let t={dx:1,dy:1,z:new Float32Array(256*256)}
const flat=illuminate(t,90,30)
assert.equal(flat.count,0);assert(Math.abs(flat.light[20]-.5)<1e-5)
for(let y=0;y<256;y++)t.z[y*256+128]=13.5
let a=illuminate(t,90,20),b=illuminate(t,270,20),c=illuminate(t,90,65)
assert.equal(a.shadow[128*256+110],2);assert.equal(b.shadow[128*256+110],0)
assert(a.count>c.count);assert.equal(b.shadow[128*256+140],2)
const artificial=Uint8Array.from(a.light,x=>x*200)
assert(assess(artificial,a).some(x=>x.explained))
assert(!assess(artificial,flat).some(x=>x.explained))
assert(!assess(artificial.map(x=>255-x),a).some(x=>x.explained))
for(const id of ['earth','mars','moon']){
 const t=decode(require('./'+id+'.json')),m=illuminate(t,t.az,t.el)
 assert.equal(t.z.length,65536);assert(t.z.every(Number.isFinite))
 if(id==="moon"){assert(Math.abs(Math.max(...t.z)+2619.55)<.02);assert(Math.abs(Math.min(...t.z)+2686.12)<.02)}
 const cells=t.obs?assess(t.obs,m):[]
 console.log(id,m.count,cells.filter(c=>c.candidate).length,cells.filter(c=>c.explained).length)
}
