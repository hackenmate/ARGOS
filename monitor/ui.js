;(()=>{
const root='observations/',date=d=>d.length===10?d+' UTC':new Date(d).toLocaleString('es-PE',{timeZone:'America/Lima',hour12:false})+' · Perú'
const requested=new URLSearchParams(location.search).get('serie')
let active=0,data,request=0
$('open9').onclick=()=>go(-9)
$('back9').onclick=()=>go(-6)
function select(i){
 active=i
 const s=data.series[i],r=s.result
 ;[...$('streams9').children].forEach((b,j)=>b.classList.toggle('on9',i===j))
 $('morph12').hidden=$('scene9').hidden=!s.items.length
 $('empty11').hidden=!!s.items.length
 $('site11').hidden=!s.registered
 $('pairs11').replaceChildren()
 if(!s.items.length)return
 $('name9').textContent=s.name
 $('label10').textContent=s.catalog?'FICHA DE IMAGEN':'ÚLTIMO PAR PROCESADO'
 $('guide10').hidden=s.catalog||s.registered||false
 $('lab9').hidden=$('show9').parentElement.hidden=!!s.catalog
 const alerts=$('alerts10')
 alerts.replaceChildren()
 alerts.hidden=!!s.catalog
 const signals=s.alerts||[]
 if(!s.catalog){
  const hint=el('p')
  hint.textContent=s.items.length<6?'Se necesitan seis capturas para evaluar persistencia.':signals.length?'Celdas destacadas en tres pares distintos. Pulsa una para ver las seis capturas.':'Sin persistencia en los tres últimos pares.'
  alerts.append(hint)
 }

 $('value9').textContent=r?r.percent+' % de píxeles con cambios':'Falta otra observación'
 $('pair9').textContent=r?s.items.slice(0,2).reverse().map(v=>date(v.date)).join(' → '):'Esperando una segunda captura.'
 $('lab9').disabled=!r
 const compare=offset=>window.dispatchEvent(new CustomEvent('atlasCompare',{detail:s.items.slice(offset,offset+2).reverse().map(v=>({
  src:root+v.file,meta:{name:s.name,id:v.hash,date:v.date,source:v.source,origin:s.name,site:v.site,product:v.product,registration:v.registration,referenceProduct:v.referenceProduct,pairCode:'auto-'+s.key+'-'+s.items[0].hash,...(s.key==='viirs'?{bounds:[-180,-90,180,90],crs:'EPSG:4326'}:{})}
 }))}))
 $('lab9').onclick=()=>compare(0)
 if(s.registered){
  const site=s.items[0].site
  $('site11').textContent=site+' · '+s.items.length+' imágenes alineadas'+(s.checked?' de '+s.candidates+' candidatas':' · Última serie conservada')
  const p=el('p')
  p.textContent='Recortes de la misma zona con brillo normalizado. Las sombras, el polvo o un pequeño desajuste pueden producir cambios aparentes. El mapa naranja corresponde al último par.'
  $('pairs11').append(p)
  for(let j=2;j+1<s.items.length&&j<6;j+=2){
   const btn=el('button')
   btn.textContent='Par '+(1+j/2)+' · '+s.items[j+1].date.slice(0,10)+' → '+s.items[j].date.slice(0,10)
   btn.onclick=()=>compare(j);$('pairs11').append(btn)
  }
 }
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
 function show(j,keep=false){
  if(!keep)clearFocus()
  const v=s.items[j]
  $('photo9').src=root+v.file
  $('original9').href=v.source
  $('stamp9').textContent=(s.key==='moon'?'Publicación · ':'')+date(v.date)+(v.credit?' · '+v.credit:'')
  if(s.registered){
   const fit=v.registration
   $('stamp9').textContent+=' · '+v.product+' · '+(fit.reference?'Referencia de alineación':fit.inliers+' puntos coincidentes · Error mediano de '+fit.medianError.toFixed(2)+' px')
  }
  $('zip10').hidden=!v.archive
  if(v.archive)$('zip10').href='https://github.com/hackenmate/ARGOS/releases/download/'+v.archive
  if(s.catalog){
   $('value9').textContent=v.title
   $('pair9').textContent='Encuadres distintos. Esta serie queda fuera de las alertas temporales.'
  }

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
 function clearFocus(){
  $('box12').hidden=$('focus12').hidden=true
  $('strip12').querySelector('.on9')?.classList.remove('on9')
 }
 function renderShapes(){
  clearFocus()
  const band=$('strip12'),kind=$('kind12').value
  band.replaceChildren()
  const names={natural:'Textura natural',geometry:'Patrón geométrico',face:'Pareidolia facial',artificial:'Posible objeto artificial'}
  let total=0
  const hits=[]
  s.items.forEach((v,j)=>{
   for(const hit of v.morphology?.items||[]){
    if(kind&&hit.kind!==kind)continue
    total++
    if(hit.shadow&&$('shade12').checked||hit.relief&&$('slope12').checked)continue
    hits.push({hit,j,v})
   }
  })
  hits.sort((a,b)=>b.hit.rank-a.hit.rank||b.hit.support-a.hit.support)
  $('summary12').textContent=s.items.length+' imágenes · '+hits.length+(hits.length===1?' región visible':' regiones visibles')+' · '+(total-hits.length)+(total-hits.length===1?' filtrada':' filtradas')+(!hits.length?' · Sin coincidencias con estos criterios':'')
  for(const {hit,j,v} of hits){
   const {width:w,height:h}=v.morphology,[x,y,p,q]=hit.box
   const button=el('button'),preview=el('div'),src=root+v.file
   preview.style.width=Math.min(245,Math.round(92*p/q))+"px";preview.style.height=Math.min(92,245*q/p)+'px';preview.style.marginInline="auto";preview.style.minWidth="0";button.style.minWidth="145px"
   preview.style.backgroundImage='url("'+src+'")'
   preview.style.backgroundSize=(100*w/p)+'% '+(100*h/q)+'%'
   preview.style.backgroundPosition=(100*x/Math.max(1,w-p))+'% '+(100*y/Math.max(1,h-q))+'%'
   button.title=date(v.date)
   button.append(preview,document.createTextNode(names[hit.kind]))
   button.onclick=()=>{
    clearFocus();show(j,true)
    button.classList.add('on9')
    $('box12').hidden=$('focus12').hidden=false
    Object.assign($('box12').style,{left:x/w*100+'%',top:y/h*100+'%',width:p/w*100+'%',height:q/h*100+'%'})
    $('type12').textContent=names[hit.kind]+' · '+date(v.date)
    $('reason12').textContent=[hit.reason,hit.shadow?'Posible sombra':'',hit.relief?'Pendiente aparente':'',hit.compared?'Recorte similar en '+hit.support+' de '+hit.compared+' tomas adicionales':'',hit.kind==='artificial'?'Origen sin confirmar':''].filter(Boolean).join(' · ')
    $('send12').onclick=async()=>{
     const im=new Image();im.src=src
     try{
      await im.decode()
      const c=el('canvas');c.width=Math.max(64,p*2);c.height=Math.max(64,q*2)
      c.getContext('2d').drawImage(im,x*im.width/w,y*im.height/h,p*im.width/w,q*im.height/h,0,0,c.width,c.height)
      window.dispatchEvent(new CustomEvent('region12',{detail:{src:c.toDataURL(),meta:{id:v.hash,source:v.source,date:v.date,name:names[hit.kind],origin:s.name,site:v.site,candidate:{...hit,width:w,height:h}}}}))
     }catch{$('reason12').textContent='No se pudo leer la captura. Actualiza la vista.'}
    }
   }
   band.append(button)
  }
 }
 for(const id of ['kind12','shade12','slope12'])$(id).onchange=renderShapes
 $('toggle12').onclick=()=>{
  const hide=$('tools12').hidden=!$('tools12').hidden
  $('toggle12').textContent=hide?'Mostrar análisis':'Ocultar análisis'
  $('toggle12').setAttribute('aria-expanded',String(!hide));clearFocus()
 }
 show(0);renderShapes()
 for(const hit of signals){
  const b=el('button'),cell=String.fromCharCode(65+hit.row)+(hit.col+1)
  b.textContent=cell+' · '+hit.scores.map(n=>Math.round(n)+'%').join(' / ')
  b.onclick=()=>{
   show(0)
   let box=alerts.querySelector('section')
   if(!box){box=el('section');alerts.append(box)}
   box.replaceChildren()
   const note=el('p')
   note.textContent=cell+' · Del par más reciente al más antiguo. Selecciona un recorte para ver su fuente.'
   box.append(note)
   s.items.slice(0,6).forEach((item,k)=>{
    const btn=el('button'),im=new Image(),c=el('canvas')
    btn.title=date(item.date);btn.setAttribute('aria-label',btn.title)
    c.width=c.height=96;btn.append(c);box.append(btn)
    im.onload=()=>{let w=im.width/16,h=im.height/r.grid.length;c.getContext('2d').drawImage(im,hit.col*w,hit.row*h,w,h,0,0,96,96)}
    im.src=root+item.file;btn.onclick=()=>show(k)
   })
  }
  alerts.append(b)
 }
}
async function refresh(){
 const n=++request
 try{
  const res=await fetch(root+'latest.json?v='+Date.now(),{cache:'no-store'})
  if(!res.ok)throw Error()
  const json=await res.json()
  if(n!==request)return
  if(!data&&requested){const i=json.series.findIndex(s=>s.key===requested);if(i>=0)active=i}
  data=json
  $('count10').textContent=data.series.reduce((a,s)=>a+(s.alerts?.length||0),0)+' celdas persistentes · Revisión pendiente'
  $('time9').textContent='Última ejecución · '+date(data.utc)+'　/　'+data.series.reduce((a,s)=>a+s.added,0)+' nuevas imágenes'
  $('streams9').replaceChildren()
  data.series.forEach((s,i)=>{
   const b=el('button'),p=el('span')
   p.textContent=(s.checked?s.items.length+' capturas':'Fuente sin verificar')+(s.alerts?.length?' · '+s.alerts.length+' alertas':'')
   b.append(s.name,p);b.onclick=()=>select(i);$('streams9').append(b)
  })
  select(active)
 }catch{$('time9').textContent='No se pudo consultar la última ejecución. Vuelve a actualizar.'}
}
$('refresh9').onclick=refresh
window.addEventListener('observatorio',refresh)
if(location.hash==='#observatorio')refresh()
})()
