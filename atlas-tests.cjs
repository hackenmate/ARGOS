const vm=require('node:vm'),assert=require('node:assert/strict')
const env={postMessage:r=>{if(r.cells)env.cells=r.cells}}
vm.runInNewContext(require('fs').readFileSync('atlas/grid.js','utf8'),env)
function score(...levels){
 const frames=levels.map(v=>new Uint8Array(16*16*4).fill(v))
 env.onmessage({data:{frames,w:16,h:16,n:1,m:1}})
 return env.cells[0].value
}
assert.equal(score(50,50),0)
assert.equal(score(50,120),100)
assert.equal(score(50,120,50,130),100)
assert.equal(score(50,120,120,50),0)
assert.equal(score(50,120,50,50),0)
assert.equal(score(50,120,50,255),null)
assert.equal(score(0,120,50,120),null)
assert.equal(score(80),0)
console.log('8 comprobaciones de barrido correctas')
