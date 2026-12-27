const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert')
const e={};vm.runInNewContext(fs.readFileSync('engine.js','utf8'),e)
for(let [tag,test] of Object.entries({
 'Círculo':(x,y)=>x*x+y*y<80*80,
 'Cuadrilátero':(x,y)=>Math.max(Math.abs(x),Math.abs(y))<80,
 'Triángulo':(x,y)=>y<70&&Math.abs(x)<(y+80)*80/150,
 'Pareidolia':(x,y)=>!((Math.abs(Math.abs(x)-47)<18&&Math.abs(y+34)<15)||(Math.abs(x)<36&&Math.abs(y-48)<12)),
 'Color inusual':(x,y)=>Math.abs(x)<14&&Math.abs(y)<14,
 'Fondo':()=>false})){
 const rgba=new Uint8ClampedArray(200*200*4)
 for(let i=0;i<40000;i++){let v=test(i%200-100,Math.floor(i/200)-100)?240:15;rgba.set(tag==='Color inusual'?[v,10,10,255]:[v,v,v,255],i*4)}
 let r=e.analyze({w:200,h:200,rgba,depth:4});console.log(tag,r.hits.map(h=>h.t+' '+h.score));assert(tag==='Fondo'?!r.hits.length:r.hits.some(h=>h.t===tag))
}
