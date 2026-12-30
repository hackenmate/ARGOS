;(()=>{
const panel=$('lab6'),dialog=$('box6'),body=$('body6'),msg=$('warning6'),strip=$('strip6'),slider=$('range6')
let A,B,mode='time',result,worker,idx=0,box,ticket=0,drag=null,runId=0,stored,previewData,confirmed=false,loading=false
const labels={seg:'Segmentación',match:'Fragmentos',time:'Cambios temporales'}
const range={seg:300,time:40},clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),num=n=>n.toLocaleString('es-PE'),pct=n=>(n*100).toFixed(2)+' %'
function node(tag,text,parent=body){let e=el(tag);e.textContent=text;parent.append(e);return e}
function action(text,fn,parent=body){let e=node('button',text,parent);e.onclick=fn;return e}
function modal(title){$('dialogTitle').textContent=title;body.replaceChildren();if(!dialog.open)dialog.showModal();$('inside6').scrollTop=0}
$('close6').onclick=()=>dialog.close()
function db(){
 if(!stored)stored=new Promise((ok,no)=>{const r=indexedDB.open('argos-cases-v6',1);r.onupgradeneeded=()=>r.result.createObjectStore('cases',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
 return stored
}
async function tx(op,v){
 const d=await db();return new Promise((ok,no)=>{let t=d.transaction('cases',op.startsWith('get')?'readonly':'readwrite'),s=t.objectStore('cases'),r=v===undefined?s[op]():s[op](v);t.oncomplete=()=>ok(r.result);t.onabort=()=>no(t.error)})
}
function cv(w,h){let c=el('canvas');c.width=w;c.height=h;return c}
function decode(src){return new Promise((ok,no)=>{let im=new Image(),timer=setTimeout(()=>no(Error('Tiempo de espera agotado')),16000);im.crossOrigin='anonymous';im.onload=()=>{clearTimeout(timer);ok(im)};im.onerror=()=>{clearTimeout(timer);no(Error('Fuente inaccesible'))};im.src=src})}
async function asset(meta,src){
 const im=await decode(src),k=Math.min(1,512/Math.max(im.width,im.height))
 if(Math.min(im.width,im.height)*k<18)throw Error('Imagen demasiado estrecha para analizar.')
 const w=Math.round(im.width*k),h=Math.round(im.height*k),base=cv(w,h),ctx=base.getContext('2d')
 ctx.drawImage(im,0,0,w,h)
 const pixels=ctx.getImageData(0,0,w,h)
 return {meta:{...meta,w,h,original:[im.width,im.height]},w,h,base,pixels,c:cv(w,h)}
}
function aral(date){
 const source='https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&STYLES=&FORMAT=image/jpeg&CRS=EPSG:4326&BBOX=43.3,57.5,46.9,62.0&WIDTH=800&HEIGHT=896&TIME='+date
 return asset({name:'Mar de Aral',id:'MODIS Terra · '+date,date,source,bounds:[57.5,43.3,62,46.9],crs:'EPSG:4326',origin:'NASA GIBS'},'lab/'+date+'.jpg')
}
async function catalog(i){
 if(!await ready)throw Error('Catálogo inaccesible')
 const a=cat[i],meta={name:a[1],id:a[0],date:a[2],origin:i>=10000?'Portada de video':'Catálogo · fecha de archivo',source:a[5]}
 const src=cache[i]||window.argosPreviews?.[i]||a[4]
 try{return await asset(meta,src)}catch{
  previewData??=await fetch('ai/previews.json').then(r=>r.json())
  if(!previewData[i])throw Error('No se pudo leer la imagen externa. Selecciona otra o usa un archivo local.')
  return asset(meta,previewData[i])
 }
}
function defaultBox(){return {x:Math.floor(A.w*.30),y:Math.floor(A.h*.28),w:Math.floor(A.w*.31),h:Math.floor(A.h*.35)}}
async function load(slot,promise,initialMode="time"){
 const id=++ticket;loading=true;msg.textContent='Cargando evidencia…';$('record6').disabled=true
 try{
  const v=await promise;if(id!==ticket)return
  if(slot==='both'){[A,B]=v;mode=initialMode}
  else if(slot===0){A=v}else B=v
  confirmed=false
 if(slot!==1)box=defaultBox()
 loading=false;setup()
 }catch(e){if(id===ticket){loading=false;msg.textContent=e.message;$('record6').disabled=!result?.items?.length}}
}
async function init(){if(A||loading)return;await load('both',Promise.all([aral('2004-08-18'),aral('2025-08-23')]))}
window.addEventListener('laboratorio',init)
window.addEventListener('atlasCompare',({detail})=>{
 range.time=40
 load('both',Promise.all(detail.map(v=>asset(v.meta,v.src))))
 go(-5)
})
$('tab6').onclick=()=>go(-5)
$('example6').onclick=()=>load('both',Promise.all([aral('2004-08-18'),aral('2025-08-23')]))
async function inspectAsset(promise,hit,i){
 const id=++ticket;loading=true;go(-5)
 msg.textContent='Cargando imagen…';$('record6').disabled=true
 try{
  let alt=Object.keys(cache).map(Number).find(k=>group(k)===group(i)&&k!==i)
  const [a,b]=await Promise.all([promise,alt!=null?catalog(alt):B||aral('2025-08-23')])
  if(ticket!==id)return
  A=a;B=b;mode=hit?'match':'seg';confirmed=false
  box=hit?{x:Math.floor(hit.x*A.w/hit.w),y:Math.floor(hit.y*A.h/hit.h),w:Math.floor(hit.s*A.w/hit.w),h:Math.floor(hit.s*A.h/hit.h)}:defaultBox()
  loading=false;setup()
 }catch(e){if(ticket===id){loading=false;msg.textContent=e.message}}
}
$('send6').onclick=()=>{const i=ids[at];closeView();inspectAsset(catalog(i),null,i)}
window.addEventListener('region12',({detail})=>{
 const a=asset(detail.meta,detail.src)
 load('both',Promise.all([a,B||aral('2025-08-23')]),'seg')
 go(-5)
})
window.addEventListener('studyHit',({detail:{h,src}})=>{
 let a=cat[h.i]
 inspectAsset(asset({name:a[1],id:a[0],date:a[2],source:a[5],origin:'Barrido · '+h.t+(h.time>=0?' · '+h.time+' s':''),candidate:{type:h.t,time:h.time,score:h.score,label:h.label||'',x:h.x,y:h.y,side:h.s,width:h.w,height:h.h}},src),h,h.i)
})
function picker(slot){
 modal('Cambiar imagen '+(slot?'B':'A'))
 node('p','Busca por ID, año o título original. También puedes cargar una imagen de tu dispositivo.')
 const local=el('input');local.type='file';local.accept='image/jpeg,image/png,image/webp';body.append(local)
 local.onchange=async()=>{const f=local.files[0];if(!f)return;if(f.size>30*1024**2||!['image/jpeg','image/png','image/webp'].includes(f.type)){node('p','Selecciona JPG, PNG o WebP de hasta 30 MB.');return}
 let url=URL.createObjectURL(f);dialog.close();await load(slot,asset({id:f.name,name:f.name,origin:'Archivo local',date:'',source:''},url));URL.revokeObjectURL(url)}
 let input=node('input','');input.placeholder='Ej. Mars 2003 o PIA04591'
 let list=node('div','');list.className='list6'
 function search(){
 list.replaceChildren();if(!cat)return
 let q=norm(input.value.trim()),found=q?cat.map((a,i)=>i).filter(i=>norm(cat[i].slice(0,3).join(' ')).includes(q)).slice(0,30):covers
 if(!found.length)node('p','Sin coincidencias.',list)
 for(let i of found){let b=action(cat[i][1]+' · '+cat[i][0],()=>{dialog.close();load(slot,catalog(i))},list);b.prepend(picture(i))}
 }
 input.oninput=search;ready.then(search)
}
function point(ev,a){
 const r=a.c.getBoundingClientRect(),f=Math.min(r.width/a.w,r.height/a.h)
 return [clamp(Math.floor((ev.clientX-r.left-(r.width-a.w*f)/2)/f),0,a.w-1),clamp(Math.floor((ev.clientY-r.top-(r.height-a.h*f)/2)/f),0,a.h-1)]
}
function mount(a,j){
 const d=node('div','',$('pairs6'));d.className='pair6'
 const line=node('div','',d);line.className='line6'
 node('b',(j?'B':'A')+' · '+(a.meta.date||a.meta.name),line).title=a.meta.name
 action('Cambiar',()=>picker(j),line)
 const base=node('div','',d);base.className='base6';base.append(a.c)
 const info=node(a.meta.source?'a':'small',a.meta.name+' · '+a.meta.origin,d)
 if(a.meta.source){info.href=a.meta.source;info.target='_blank';info.rel='noopener'}
 a.c.onpointerdown=e=>{
 if(loading)return
 let [x,y]=point(e,a)
 if(mode==='match'&&!j){$('overlay6').checked=true;drag=[x,y];a.c.setPointerCapture(e.pointerId);return}
 if(!result)return
 const at=y*a.w+x
 let n=result.labels?result.labels[at]-1:result.items.findIndex(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h)
 if(n>=0)choose(n)
 }
 a.c.onpointermove=e=>{if(!drag||j||mode!=='match')return
 const [x,y]=point(e,a),[u,v]=drag
 if(Math.abs(u-x)<8||Math.abs(v-y)<8)return
 box={x:Math.min(x,u),y:Math.min(y,v),w:Math.abs(x-u)+1,h:Math.abs(y-v)+1}
 $('record6').disabled=true;draw()
 }
 a.c.onpointerup=a.c.onpointercancel=()=>{if(drag){drag=null;compute()}}
}
function setup(){
 if(!A||!B)return
 drag=null;$('pairs6').replaceChildren();$('pairs6').classList.toggle('single6',mode==='seg')
 mount(A,0);if(mode!=='seg')mount(B,1)
 for(let b of document.querySelectorAll('[data-lab]'))b.classList.toggle('chosen',b.dataset.lab===mode)
 $('adjust6').hidden=mode==='match';$('rangeName').textContent=mode==='seg'?'Unión de regiones':'Umbral RGB'
 slider.min=mode==='seg'?30:5;slider.max=mode==='seg'?1200:150;slider.step=mode==='seg'?10:1
 slider.value=range[mode]||40;$('value6').textContent=slider.value
 $('overlay6').checked=true;compute()
}
for(let b of document.querySelectorAll('[data-lab]'))b.onclick=()=>{if(A&&!loading){mode=b.dataset.lab;setup()}}
slider.oninput=()=>{$('value6').textContent=slider.value;$('record6').disabled=true}
slider.onchange=()=>{range[mode]=+slider.value;compute()}
$('overlay6').onchange=()=>{draw();$('record6').disabled=!result?.items?.length||!$('overlay6').checked}
$('toMatch').onclick=()=>{let b=result.items[idx];box={x:b.x,y:b.y,w:b.w,h:b.h};mode='match';setup()}
function compute(){
 worker?.terminate();const id=++runId
 result=null;idx=0;strip.replaceChildren();$('record6').disabled=true;$('toMatch').hidden=true;msg.replaceChildren();$('stats6').textContent='Procesando…'
 $('category6').textContent=labels[mode];$('heading6').textContent='Analizando…';$('position6').textContent=$('location6').textContent=''
 $('guide6').textContent=mode==='match'?'Arrastra sobre A para elegir un fragmento. Revisa las ubicaciones propuestas en B.':mode==='time'?'Las zonas naranjas indican variación RGB. El borde turquesa señala el componente seleccionado.':'Toca una región o una miniatura. A mayor unión, se agrupan más píxeles.'
 draw()
 if(mode==='time'){
 if(A.w!==B.w||A.h!==B.h){$('stats6').textContent='Cuadrículas distintas';$('heading6').textContent='Se requiere la misma cuadrícula';msg.textContent='Selecciona dos tomas alineadas de las mismas dimensiones o vuelve al ejemplo del mar de Aral.';return}
 if(!(A.meta.bounds&&B.meta.bounds&&String(A.meta.bounds)===String(B.meta.bounds)||A.meta.pairCode&&A.meta.pairCode===B.meta.pairCode)&&!confirmed){
 $('heading6').textContent='Verifica la alineación';$('stats6').textContent='En espera';msg.textContent='Confirma que A y B muestran la misma zona y encuadre. Las fechas de archivo no garantizan el orden temporal. '
 action('Confirmar encuadre y comparar',()=>{confirmed=true;compute()},msg);return}
 }
 worker=new Worker('lab/motor.js')
 worker.onerror=()=>{msg.textContent='No se pudo ejecutar el análisis.';$('stats6').textContent='Error'}
 worker.onmessage=e=>{
 if(id!==runId)return
 result=e.data;worker.terminate()
 if(result.error){msg.textContent=result.error;return}
 let n=result.items.length
 $('stats6').textContent=mode==='time'?pct(result.count/result.valid)+' de píxeles con cambio':n+(mode==='match'?' coincidencias':' regiones')
 if(!n){$('heading6').textContent='Sin regiones destacadas';$('guide6').textContent='Ajusta el umbral o selecciona otra zona.';draw();return}
 result.items.forEach((b,i)=>{
 let button=action('',()=>choose(i),strip),src=mode==='seg'?A:B,c=cv(148,104)
 let f=Math.min(148/b.w,104/b.h)
 c.getContext('2d').drawImage(src.base,b.x,b.y,b.w,b.h,(148-b.w*f)/2,(104-b.h*f)/2,b.w*f,b.h*f)
 button.append(c);node('span',(i+1)+' · '+(mode==='match'?b.score.toFixed(1)+'/100':num(b.n)+' px'),button)
 })
 choose(0)
 }
 worker.postMessage({mode,a:A.pixels,b:mode==='seg'?null:B.pixels,box,t:range[mode]})
}
function rect(ctx,r,color){ctx.strokeStyle='#040912';ctx.lineWidth=3;ctx.strokeRect(r.x,r.y,r.w,r.h);ctx.lineWidth=1.5;ctx.strokeStyle=color;ctx.strokeRect(r.x,r.y,r.w,r.h)}
function draw(){
 for(let [j,a] of [A,B].entries()){
 if(j&&mode==='seg')continue
 const ctx=a.c.getContext('2d');ctx.drawImage(a.base,0,0)
 if(!$('overlay6').checked)continue
 const r=result?.items?.[idx]
 if(mode==='match'){if(!j||r)rect(ctx,j?r:box,j?'#ffbc73':'#77fdd3');continue}
 if(!result?.items||(!j&&mode==='time'))continue
 let pix=ctx.getImageData(0,0,a.w,a.h),d=pix.data,L=result.labels
 for(let i=0;i<L.length;i++){
 let l=L[i],selected=l===idx+1,edge=l&&(i%a.w===0||L[i-1]!==l||L[i+1]!==l||L[i+a.w]!==l||L[i-a.w]!==l)
 let color=selected&&edge?[103,255,223]:result.mask?.[i]?[255,106,23]:edge?[111,207,242]:selected?[42,241,204]:null
 if(color){let f=selected&&edge?1:result.mask?.[i] ? 0.59 : edge ? .54 : .25
 for(let k=0;k<3;k++)d[4*i+k]=d[4*i+k]*(1-f)+color[k]*f}
 }
 ctx.putImageData(pix,0,0);if(r)rect(ctx,r,'#77fdd3')
 }
}
function geo(a,r){if(!a.meta.bounds)return null
 let [x0,y0,x1,y1]=a.meta.bounds
 return {lat:+(y1-(r.cy+.5)/a.h*(y1-y0)).toFixed(5),lon:+(x0+(r.cx+.5)/a.w*(x1-x0)).toFixed(5),crs:'EPSG:4326',source:'Centroide aproximado por extensión WMS'}}
function choose(i){
 idx=i;let r=result.items[i],a=mode==='seg'?A:B,g=geo(a,r)
 $('heading6').textContent=(mode==='match'?'Parecido '+r.score.toFixed(1)+'/100':(mode==='time'?'Cambio ':'Región ')+(i+1)+' · '+num(r.n)+' px')
 $('position6').textContent='Centro X '+Math.round(r.cx)+' · Y '+Math.round(r.cy)+' · '+r.w+' × '+r.h+' px en '+(a===A?'A':'B')
 $('location6').textContent=g?(a===A?'A · ':'B · ')+'Lat. '+g.lat+' · Lon. '+g.lon+' (aprox.)':a.meta.site||'Sin referencia geográfica'
 $('record6').disabled=!$('overlay6').checked||loading;$('toMatch').hidden=mode!=='seg'
 Array.from(strip.children).forEach((b,j)=>b.classList.toggle('chosen',i===j));strip.scrollLeft=strip.children[i].offsetLeft-strip.firstChild.offsetLeft-strip.clientWidth/2+55
 draw()
}
function evidence(a){
 return {meta:a.meta,base:a.base.toDataURL('image/png'),marked:a.c.toDataURL('image/png')}
}
function field(title,value='',kind='input'){
 let label=node('label',title),i=node(kind,'',label);i.value=value;return i
}
function maskRuns(){
 if(!result.labels)return null
 let runs=[],start=-1,L=result.labels
 for(let i=0;i<=L.length;i++){
  if(L[i]===idx+1){if(start<0)start=i}
  else if(start>=0){runs.push([start,i-start]);start=-1}
 }
 return {encoding:'[inicio, longitud], índice = y × ancho + x',width:A.w,height:A.h,runs}
}
function capture(){
 const r=result.items[idx],inputs=mode==='seg'?[A]:[A,B]
 return {id:crypto.randomUUID(),created:new Date().toISOString(),title:$('heading6').textContent+' · '+A.meta.name,notes:'',state:'Pendiente',mode:labels[mode],mask:maskRuns(),rectangle:r,fragment:mode==='match'?box:null,threshold:range[mode]??null,change:result.mask?{pixels:result.count,valid:result.valid,pct:pct(result.count/result.valid)}:null,coordinateImage:inputs.length===1?"A":"B",coordinates:geo(inputs.at(-1),r),evidence:inputs.map(evidence),origin:'Píxeles de la vista analizada con origen superior izquierdo',method:'ARGOS 6 · '+$('guide6').textContent}
}
$('record6').onclick=()=>{if(result?.items?.length)edit(capture(),true)}
function edit(data,fresh=false){
 modal(fresh?'Nuevo expediente':'Revisar expediente')
 const t=field('Título',data.title)
 let shots=node('div','')
 function showImages(marked){
 shots.replaceChildren()
 data.evidence.forEach((ev,i)=>{let im=new Image;im.src=marked?ev.marked:ev.base;im.alt=(i?'B':'A')+' · '+ev.meta.name;shots.append(im)})
 }
 showImages(true)
 let marked=true
 let toggle=action('Ver sin marcas',()=>{marked=!marked;showImages(marked);toggle.textContent=marked?'Ver sin marcas':'Ver con marcas'})
 for(let [i,ev] of data.evidence.entries()){
 let a=ev.meta
 node('p',(i?'B':'A')+' · '+a.name+' · '+a.id+' · '+(a.date||'Fecha desconocida')+' · '+a.w+' × '+a.h+' px')
 if(a.source){let src=node('a','Consultar fuente '+(i?'B':'A')+' ↗');src.href=a.source;src.target='_blank';src.rel='noopener'}
 }
 let r=data.rectangle
 node('p',data.mode+' · X '+r.x+', Y '+r.y+' · '+r.w+' × '+r.h+' px'+(data.change?' · '+data.change.pct+' con variación en el encuadre':'')+(data.threshold!=null?' · Umbral '+data.threshold:''))
 let lat,lon,provenance
 if(data.coordinates?.crs)node('p','Centro aproximado en '+data.coordinateImage+' · '+data.coordinates.lat+', '+data.coordinates.lon+' · EPSG:4326')
 else{
 node('p','Coordenadas opcionales del hallazgo en grados decimales. Indica la fuente si las agregas.')
 lat=field('Latitud',data.coordinates?.lat??'');lon=field('Longitud',data.coordinates?.lon??'');provenance=field('Fuente de las coordenadas',data.coordinates?.source||'')
 }
 let status=field('Estado','','select')
 for(let s of ['Pendiente','En estudio','Explicado','Descartado'])status.add(new Option(s,s))
 status.value=data.state
 let notes=field('Observaciones y contexto',data.notes,'textarea')
 let row=node('div','');row.className='actions'
 let error=node('p','');error.style.color='#ffbf91'
 function collect(){
  if(!t.value.trim())throw Error('Escribe un título.')
  if(lat){
   let x=lat.value.trim().replace(',','.'),y=lon.value.trim().replace(',','.'),src=provenance.value.trim()
   if((x||y||src)&&(!x||!y||!src||!Number.isFinite(+x)||!Number.isFinite(+y)||Math.abs(+x)>90||Math.abs(+y)>180))throw Error('Completa ambas coordenadas válidas y su fuente, o deja los tres campos vacíos.')
   data.coordinates=x?{lat:+x,lon:+y,source:src,manual:true}:null
  }
  return Object.assign(data,{title:t.value.trim(),notes:notes.value,state:status.value,modified:new Date().toISOString()})
 }
 action('Guardar expediente',async()=>{try{collect();await tx('put',data);dialog.close();msg.textContent='Expediente guardado en este navegador.';badge()}catch(e){error.textContent=e.message+' Puedes exportar el JSON para conservar la evidencia.'}},row).className='primary6'
 action('Exportar JSON con imágenes',()=>{try{collect();const a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='ARGOS-'+data.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}catch(e){error.textContent=e.message}},row)
 if(!fresh)action('Eliminar',async()=>{if(confirm('¿Eliminar este expediente local y sus evidencias?')){await tx('delete',data.id);badge();listCases()}},row)
}
async function badge(){try{$('caseList').textContent='Expedientes · '+(await tx('getAllKeys')).length}catch{msg.textContent='Almacenamiento local no disponible. Utiliza Exportar JSON.'}}
async function listCases(){
 modal('Expedientes guardados');node('p','Estos expedientes se conservan en este navegador. Exporta los datos antes de borrar el almacenamiento del sitio.')
 const list=node('div','');list.className='list6'
 try{
 let records=await tx('getAll')
 if(!records.length)node('p','Aún no hay expedientes. Selecciona una región y pulsa Crear expediente.',list)
 for(let item of records.sort((a,b)=>b.modified.localeCompare(a.modified))){
 const b=action(item.state+' · '+item.title+' · '+item.modified.slice(0,10),()=>edit(item),list)
 const im=new Image;im.src=item.evidence.at(-1).marked;im.alt='';b.prepend(im)
 }
 }catch{node('p','No se pudo abrir la base local.',list)}
}
$('caseList').onclick=listCases
badge()
})()
