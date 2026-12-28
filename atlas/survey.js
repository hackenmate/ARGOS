window.createSurvey=(sites,current,locate)=>{
const dates=['2004-08-18','2025-08-23','2004-08-22','2025-08-27']
const jobs=sites.flatMap((s,id)=>[false,true].map(local=>({
 id,s,local,dates:local?s.slice(4,6):id?[]:dates,n:local?8:32,m:local?8:16,
 files:local?[['lab/2004-08-18.jpg','lab/2025-08-23.jpg'],['atlas/pair.jpg','atlas/pair.jpg'],['atlas/l1.jpg','atlas/l2.jpg']][id]:id?['atlas/'+s[0]+'.jpg']:dates.map(d=>'atlas/'+d+'.jpg')
})))
const heat=$('heat8'),ctx=heat.getContext('2d'),caption=c=>String.fromCharCode(65+c.j)+(c.i+1)
let local=false,busy=false,active=false
const selected=()=>jobs[2*current()+Number(local)]
function crop(im,x,y,w,h){
 const c=el('canvas');c.width=w;c.height=h
 c.getContext('2d').drawImage(im,x,y,w,h,0,0,w,h);return c
}
async function scan(job){
 const {files,id,local,n,m}=job
 const images=await Promise.all(files.map(async(file,i)=>{
  const im=new Image();im.src=file;await im.decode()
  return local&&id===1?crop(im,i*292,0,278,280):im
 }))
 const {width:w,height:h}=images[0]
 if(images.some(a=>a.width!==w||a.height!==h))throw Error()
 job.images=images
 const frames=images.map(a=>crop(a,0,0,w,h).getContext('2d').getImageData(0,0,w,h).data)
 await new Promise((resolve,reject)=>{
  const worker=new Worker('atlas/grid.js')
  worker.onerror=()=>{worker.terminate();reject(Error())}
  worker.onmessage=({data})=>{
   if(data.cells){
    job.cells=data.cells;job.rank=data.cells.filter(c=>c.value!==null).sort((a,b)=>b.value-a.value)
    job.focus=job.rank[0]||data.cells[0];worker.terminate();resolve()
   }else if(selected()===job)$('state8').textContent='Barrido en curso · '+Math.round(100*data.progress)+' %'
  }
  worker.postMessage({frames,w,h,n,m},frames.map(f=>f.buffer))
 })
}
async function queue(){
 if(busy)return
 busy=true
 try{
  for(;;){
   const job=[selected(),...jobs].find(j=>!j.cells&&!j.error)
   if(!job)break
   try{await scan(job)}catch{job.error=true}
   if(active)render()
  }
 }finally{busy=false}
}
const metric=(job,c)=>c.value===null?'Sin datos':c.value.toFixed(2)+(job.dates.length?' %':' niveles')
function render(){
 const job=selected(),{s,n,m,cells,rank,id,dates:ds}=job
 $('local8').classList.toggle('chosen',local);$('global8').classList.toggle('chosen',!local)
 $('global8').textContent=id===2?'Luna completa':'Planeta completo'
 $('local8').textContent=s[1]
 $('info8').textContent=n+' × '+m+' · '+(local?s[7]+' · '+ds.join(' → '):id?s[6]+' · Contraste de textura con el entorno':'MODIS Terra · Cambios repetidos entre agosto de 2004 y agosto de 2025')
 $('queue8').textContent=jobs.filter(j=>j.cells).length+' / 6 barridos completos · '+jobs.reduce((a,j)=>a+(j.cells?.length||0),0)+' celdas procesadas'
 $('retry8').hidden=!jobs.some(j=>j.error)
 $('note8').textContent=local?'Cuadrícula del recorte. El color indica el porcentaje de píxeles que cambiaron. La iluminación y el encuadre pueden influir.':id?'Se mide cuánto difiere la textura de las celdas vecinas en un único mosaico. Para comparar fechas, selecciona el sitio histórico.':'Se exige cambio RGB en la misma dirección en ambos pares y al menos 20 % de cobertura común. Se excluyen píxeles oscuros o muy claros. Pueden quedar nubes. El laboratorio mide cada par sin este filtro.'
 $('rank8').replaceChildren();$('proof8').replaceChildren()
 $('point8').hidden=$('review8').hidden=heat.hidden=!cells
 $('detail8').textContent='';$('title8').textContent='Preparando cuadrícula'
 if(!cells){$('state8').textContent=job.error?'No se pudo procesar este conjunto. Reintenta con conexión.':'Leyendo imágenes…';return}
 $('state8').textContent=rank.length+' de '+cells.length+' celdas válidas · '+(rank.length?'Mayor puntuación primero':'Cobertura insuficiente')
 for(const c of rank.slice(0,16)){
  const button=el('button');button.textContent=caption(c)+' · '+metric(job,c);button.onclick=()=>focus(job,c)
  $('rank8').append(button)
 }
 focus(job,job.focus)
}
function focus(job,c){
 const {images,n,m,s,id,dates:ds,rank}=job
 job.focus=c
 const unit=local?64:38
 heat.width=unit*n;heat.height=unit*m
 ctx.drawImage(images[1]||images[0],0,0,heat.width,heat.height)
 const colors=['#176085','#28cab8','#fed35e','#ff563b']
 const scale=Math.max(.01,rank[Math.floor(rank.length*.05)]?.value||rank[0]?.value||0)
 for(const cell of job.cells){
  const x=cell.i*unit,y=cell.j*unit
  ctx.globalAlpha=.58
  ctx.fillStyle=cell.value===null?'#141822':colors[Math.min(3,Math.floor(4*cell.value/scale))]
  ctx.fillRect(x,y,unit,unit);ctx.globalAlpha=1;ctx.strokeStyle='#09132155';ctx.strokeRect(x,y,unit,unit)
  if(cell.value===null){ctx.strokeStyle='#b6c3cd';ctx.beginPath();ctx.moveTo(x,y+unit);ctx.lineTo(x+unit,y);ctx.stroke()}
 }
 ctx.lineWidth=4;ctx.strokeStyle='white';ctx.strokeRect(c.i*unit+2,c.j*unit+2,unit-4,unit-4)
 ;[...$('rank8').children].forEach((b,i)=>b.classList.toggle('chosen',rank[i]===c))
 $('title8').textContent=caption(c)+' · '+metric(job,c)
 const x0=local?57.5:-180,y1=local?46.9:90,dx=(local?4.5:360)/n,dy=(local?3.6:180)/m
 const bounds=[x0+c.i*dx,y1-(c.j+1)*dy,x0+(c.i+1)*dx,y1-c.j*dy]
 const lat=local&&id?s[2]:y1-(c.j+.5)*dy,lon=local&&id?s[3]:x0+(c.i+.5)*dx
 $('detail8').textContent=(local&&id?'Sitio aproximado · ':'Centro · ')+lat.toFixed(4)+'°, '+lon.toFixed(4)+'°'+(ds.length?' · Cobertura '+Math.round(c.coverage*100)+' %':'')
 $('proof8').replaceChildren()
 const evidence=images.map((im,k)=>{
  const canvas=crop(im,c.x,c.y,c.right-c.x,c.bottom-c.y),fig=el('figure'),label=el('figcaption')
  label.textContent=ds[k]||s[6];fig.append(canvas,label);$('proof8').append(fig)
  const meta={name:(local?s[1]:['Tierra','Marte','Luna'][id])+' · '+caption(c),date:ds[k],id:s[0]+'-'+caption(c)+'-'+ds[k],origin:s[7],source:s[8],pixelWindow:[c.x,c.y,c.right,c.bottom],surveyDates:ds,...(id?{site:$('detail8').textContent,pairCode:s[0]+caption(c)}:{bounds,crs:'EPSG:4326'})}
  return {meta,src:canvas.toDataURL()}
 })
 $('review8').hidden=!ds.length||c.value===null
 $('review8').textContent=ds.length===4?'Revisar primer par →':'Revisar en laboratorio →'
 const inspect=k=>window.dispatchEvent(new CustomEvent('atlasCompare',{detail:evidence.slice(k,k+2)}))
 $('review8').onclick=()=>inspect(0)
 $('second8').hidden=ds.length!==4||c.value===null
 $('second8').onclick=()=>inspect(2)
 $('point8').onclick=()=>{mode(false);locate(lat,lon)}
}
const second=el('button');second.id='second8';second.textContent='Revisar segundo par →';$('review8').after(second)
heat.onclick=e=>{
 const job=selected()
 focus(job,job.cells[Math.min(job.m-1,Math.floor(e.offsetY*job.m/heat.clientHeight))*job.n+Math.min(job.n-1,Math.floor(e.offsetX*job.n/heat.clientWidth))])
}
function mode(on){
 active=on;$('grid8').hidden=!on;$('single8').hidden=on
 $('auto8').classList.toggle('chosen',on);$('manual8').classList.toggle('chosen',!on)
 if(on){$('second8').hidden=true;render();queue()}
}
$('auto8').onclick=()=>mode(true);$('manual8').onclick=()=>mode(false)
$('local8').onclick=()=>{local=true;mode(true)}
$('global8').onclick=()=>{local=false;mode(true)}
$('retry8').onclick=()=>{jobs.forEach(j=>j.error=false);mode(true)}
let first=true;return {change(){if(active||first&&new URLSearchParams(location.search).get('modo')==='auto')mode(true);first=false}}
}
