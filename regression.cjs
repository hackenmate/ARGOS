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
for(const [shapeName,mask] of Object.entries({
 'Rectángulo':(x,y)=>Math.abs(x)<80&&Math.abs(y)<44,
 'Elipse':(x,y)=>x*x/2500+y*y/7396<1,
 'Hexágono':(x,y)=>Math.abs(y)<74.48&&Math.sqrt(3)*Math.abs(x)+Math.abs(y)<Math.sqrt(3)*86,
 'Cuadrilátero':(x,y)=>Math.abs(x)+Math.abs(y)<92
})){
 const rgba=new Uint8ClampedArray(200*200*4)
 for(let i=0;i<40000;i++){let v=mask(i%200-100,Math.floor(i/200)-100)?240:15;rgba.set([v,v,v,255],4*i)}
 let r=e.analyze({w:200,h:200,rgba,depth:4,mode:'geometry',shapeName})
 console.log(shapeName,r.hits[0]?.extra);assert(r.hits[0]?.t===shapeName)
}
const rgba=new Uint8ClampedArray(160000)
for(let i=0;i<40000;i++)rgba.set([240,0,0,255],4*i)
const target=tolerance=>e.analyze({w:200,h:200,rgba,depth:2,mode:'color',color:'#ff0000',tolerance})
assert(!target(14).hits.length);assert(target(15).hits[0].k===3)
for(let i=0;i<40000;i++){
 const y=i%200-100,x=Math.floor(i/200)-100
 const v=((Math.abs(Math.abs(x)-47)<18&&Math.abs(y+34)<15)||(Math.abs(x)<36&&Math.abs(y-48)<12))?10:215
 rgba.set([v,v,v,255],4*i)
}
assert(e.analyze({w:200,h:200,rgba,depth:2,mode:'face'}).hits[0].k===2)
