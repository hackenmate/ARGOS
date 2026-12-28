;(()=>{
const root='observations/',date=d=>d.length===10?d+' UTC':new Date(d).toLocaleString('es-PE',{timeZone:'America/Lima',hour12:false})+' · Perú'
let active=0,data,request=0
$('open9').onclick=()=>go(-9)
$('back9').onclick=()=>go(-6)
function select(i){
 active=i
 const s=data.series[i],r=s.result
 ;[...$('streams9').children].forEach((b,j)=>b.classList.toggle('on9',i===j))
 $('scene9').hidden=!s.items.length
 if(!s.items.length)return
 $('name9').textContent=s.name
 $('value9').textContent=r?r.percent+' % de píxeles con cambios':'Falta otra observación'
 $('pair9').textContent=r?s.items.slice(0,2).reverse().map(v=>date(v.date)).join(' → '):'Esperando una segunda captura.'
 $('lab9').disabled=!r
 $('lab9').onclick=()=>window.dispatchEvent(new CustomEvent('atlasCompare',{detail:s.items.slice(0,2).reverse().map(v=>({
  src:root+v.file,meta:{name:s.name,id:v.hash,date:v.date,source:v.source,origin:s.name,pairCode:'auto-'+s.key,...(s.key==='viirs'?{bounds:[-180,-90,180,90],crs:'EPSG:4326'}:{})}
 }))}))
 const mask=$('mask9'),ctx=mask.getContext('2d')
 if(r){
  mask.width=512;mask.height=r.grid.length*32
  r.grid.forEach((row,y)=>row.forEach((v,x)=>{
   if(v<=0)return
   ctx.fillStyle='rgba(255,106,34,'+Math.min(.85,v/85)+')'
   ctx.fillRect(x*32,y*32,31,31)
  }))
 }
 const strip=$('strip9')
 strip.replaceChildren()
 function show(j){
  const v=s.items[j]
  $('photo9').src=root+v.file
  $('original9').href=v.source
  $('stamp9').textContent=date(v.date)
  ;[...strip.children].forEach((b,k)=>b.classList.toggle('on9',k===j))
  $('show9').disabled=!r||j>1
  mask.hidden=$('show9').disabled||!$('show9').checked
 }
 s.items.forEach((item,j)=>{
  const b=el('button'),im=el('img')
  im.src=root+item.file;im.loading='lazy';im.alt=date(item.date)
  b.append(im,document.createTextNode(date(item.date).split(' ·')[0]))
  b.onclick=()=>show(j);strip.append(b)
 })
 $('show9').onchange=()=>mask.hidden=!$('show9').checked
 show(0)
}
async function refresh(){
 const n=++request
 try{
  const res=await fetch(root+'latest.json?v='+Date.now(),{cache:'no-store'})
  if(!res.ok)throw Error()
  const json=await res.json()
  if(n!==request)return
  data=json
  $('time9').textContent='Última ejecución · '+date(data.utc)+'　/　'+data.series.reduce((a,s)=>a+s.added,0)+' nuevas imágenes'
  $('streams9').replaceChildren()
  data.series.forEach((s,i)=>{
   const b=el('button'),p=el('span')
   p.textContent=(s.checked?s.items.length+' capturas':'Fuente sin verificar')+(s.added?' · +'+s.added:'')
   b.append(s.name,p);b.onclick=()=>select(i);$('streams9').append(b)
  })
  select(active)
 }catch{$('time9').textContent='No se pudo consultar la última ejecución. Vuelve a actualizar.'}
}
$('refresh9').onclick=refresh
window.addEventListener('observatorio',refresh)
if(location.hash==='#observatorio')refresh()
})()
