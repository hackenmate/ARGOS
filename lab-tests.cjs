const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const ctx={};vm.runInNewContext(fs.readFileSync('lab/motor.js','utf8'),ctx)
const img=()=>({width:120,height:96,data:new Uint8ClampedArray(120*96*4)})
function fill(im,x,y,w,h,fn){for(let j=0;j<h;j++)for(let i=0;i<w;i++)im.data.set([fn(i,j),150,50,255],4*((j+y)*120+i+x))}
let a=img(),b=img()
fill(a,12,14,20,24,()=>200)
let region=ctx.regions(a,300).items[0]
assert.equal(region.n,480);assert.equal(region.x,12);assert.equal(region.y,14)
assert.equal(ctx.change(a,a,40).count,0)
assert(ctx.change(a,b,40).count>=480)
let fn=(x,y)=>(x*32+y*13)%255
fill(a,12,14,20,24,fn);fill(b,69,39,20,24,fn)
let top=ctx.match(a,b,{x:12,y:14,w:20,h:24}).items[0]
assert.equal(top.x,69);assert.equal(top.y,39);assert.equal(top.score,100)
console.log('Región exacta, diferencia nula, cambio conocido y fragmento desplazado correctos.')
