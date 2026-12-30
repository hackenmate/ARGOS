;(()=>{
const names={moon:'Chang’e 3',mars:'Cráter Gale',earth:'Volcán Misti'},model=$('mesh13'),worker=new Worker('terrain/solar.js')
let id,t,m,seq=0,loadId=0,frame=0,yaw,pitch,drag,hits,selected,exact
const val=k=>+$(k+'13').value,txt=(k,v)=>$(k+'13').textContent=v
function camera(){
 yaw=-.45;pitch=.88
 $('boost13').value=id==='moon'?10:id==='mars'?2:1.5
 $('zoom13').value=1
 render()
}
function render(){
 $('boostOut').value=val('boost')+'×'
 $('zoomOut').value=val('zoom').toFixed(2)+'×'
 if(!t||!m||frame)return
 frame=requestAnimationFrame(()=>{
  frame=0
  if(t&&m)hits=terrainView(model,t,m.light,yaw,pitch,val('boost'),val('zoom'),id)
 })
}
function angles(reset=false){
 if(!t)return
 if(reset){$('az13').value=t.az;$('el13').value=t.el}
 const az=reset?t.az:val('az'),el=reset?t.el:val('el')
 exact=!!t.obs&&Math.abs(t.az-az)<.006&&Math.abs(t.el-el)<.006
 $('azOut').value=az.toFixed(2)+'°';$('elOut').value=el.toFixed(2)+'°'
 txt('lighting','Calculando luz y sombras…')
 $('compare13').hidden=true
 const ticket=++seq
 clearTimeout(angles.timer)
 angles.timer=setTimeout(()=>{if(seq===ticket)worker.postMessage({seq:ticket,t,az,el})},50)
}
worker.onmessage=({data})=>{
 if(data.seq!==seq||!t)return
 m=data;render()
 txt('lighting',exact?'Geometría solar de referencia · '+t.time+' UTC':t.obs?'Sol manual · Clasificación suspendida. Restaura el Sol de la toma para filtrar.':'Simulación libre · Sin fotografía vinculada para el descarte.')
 txt('shade',(m.count/655.36).toFixed(2)+' % del terreno sin luz directa')
 $('compare13').hidden=!t.obs
 if(t.obs)review()
}
worker.onerror=()=>txt('lighting','Error al calcular las sombras. Vuelve a cargar la página.')
async function open(key){
 const ticket=++loadId
 seq++;t=m=selected=hits=null
 id=key;txt('title',names[id]);txt('lighting','Cargando elevaciones…')
 for(const b of $('bodies13').children)b.classList.toggle('on',b.dataset.id===key)
 $('compare13').hidden=true
 model.getContext('2d').clearRect(0,0,model.width,model.height)
 for(const k of ['range','shade','scale','credits','links','point'])txt(k,'')
 try{
  const response=await fetch('terrain/'+id+'.json')
  if(!response.ok)throw Error()
  const data=await response.json()
  if(ticket!==loadId)return
  t=decode(data)
  t.lo=Math.min(...t.z);t.hi=Math.max(...t.z);t.mid=(t.lo+t.hi)/2
  txt('range',t.lo.toFixed(1)+' a '+t.hi.toFixed(1)+' m')
  txt('scale',(t.dx*256/1000).toFixed(2)+' × '+(t.dy*256/1000).toFixed(2)+' km · '+Math.round(t.dx)+' m por celda')
  txt('point',t.lat+'° / '+t.lon+'°')
  txt('credits',t.credit)
  for(const [label,url] of [['Elevación',t.dem],['Fotografía',t.photo],['JPL Horizons',t.sun]]){
   if(!url)continue
   const a=el('a');a.href=url;a.target='_blank';a.rel='noopener';a.textContent=label+' ↗';$('links13').append(a)
  }
  txt('sun',t.obs?'Restaurar Sol de la toma':'Restaurar iluminación')
  camera();angles(true)
 }catch{if(ticket===loadId)txt('lighting','No se pudo cargar el relieve. Selecciona el sitio para reintentar.')}
}
const label=c=>String.fromCharCode(65+c.y/16)+(c.x/16+1)
function drawLayer(canvas,sim,overlay=true){
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(256,256)
 for(let i=0;i<65536;i++){
  const v=sim?m.light[i]*255:t.obs[i]
  img.data.set([v,v,v,255],4*i)
 }
 ctx.putImageData(img,0,0)
 if(!overlay)return
 for(const c of m.cells){
  if(exact&&c.candidate&&!(c.explained&&$('filter13').checked)){
   ctx.fillStyle=c.explained?'#32f3c7':'#ffad56cc';ctx.fillRect(c.x+6,c.y+6,3,3)
  }
 }
 if(selected){ctx.strokeStyle='white';ctx.lineWidth=2;ctx.strokeRect(selected.x+1,selected.y+1,14,14)}
}
function review(){
 const all=m.cells.filter(c=>c.candidate),away=all.filter(c=>c.explained)
 const visible=all.filter(c=>!c.explained||!$('filter13').checked)
 $('filter13').disabled=!exact
 txt('total',exact?visible.length+' zonas visibles':'Simulación manual')
 txt('details',exact?all.length+' zonas oscuras · '+away.length+' compatibles con relieve. Naranja para revisar, verde para las explicables al desactivar el filtro.':'Las dos vistas tienen distinta iluminación. El filtro queda desactivado.')
 const menu=$('list13');menu.replaceChildren()
 for(const c of exact?visible:m.cells)menu.add(new Option(label(c)+' · '+(exact?(c.explained?'Relieve probable':'Revisar'):'Explorar'),m.cells.indexOf(c)))
 choose(exact?visible[0]||m.cells[0]:m.cells[136])
}
function choose(c){
 selected=c
 const menu=$('list13'),i=m.cells.indexOf(c)
 if(![...menu.options].some(a=>+a.value===i))menu.add(new Option(label(c)+' · Selección manual',i))
 menu.value=i
 const summary=!exact?'Solo simulación':!c.candidate?'Contraste insuficiente':c.explained?'Compatible con el relieve':'Conservar para revisión'
 txt('cell',summary+' · Correlación '+c.r.toFixed(2)+' · '+c.match+' de '+c.dark+' píxeles oscuros coinciden. '+c.cast+' sin luz directa.')
 drawLayer($('real13'),false);drawLayer($('sim13'),true)
 $('study13').disabled=!exact
}
$('list13').onchange=e=>choose(m.cells[+e.target.value])
$('filter13').onchange=review
for(const canvas of [$('real13'),$('sim13')])canvas.onclick=e=>{
 const x=Math.min(15,Math.floor(16*e.offsetX/canvas.clientWidth)),y=Math.min(15,Math.floor(16*e.offsetY/canvas.clientHeight))
 choose(m.cells[16*y+x])
}
$('study13').onclick=()=>{
 if(!exact||!selected)return
 const x=Math.max(0,Math.min(208,selected.x-16)),y=Math.max(0,Math.min(208,selected.y-16))
 for(const sim of [false,true]){
  const layer=el('canvas'),crop=$(sim?'lightCrop13':'photoCrop13')
  layer.width=layer.height=256;drawLayer(layer,sim,false)
  const ctx=crop.getContext('2d')
  ctx.drawImage(layer,x,y,48,48,0,0,48,48)
  ctx.strokeStyle='#7effe1';ctx.lineWidth=.28;ctx.strokeRect(selected.x-x+.25,selected.y-y+.25,15.5,15.5)
 }
 txt('pairName',names[id]+' · '+label(selected))
 $('zoomPair13').showModal()
}
$('close13').onclick=()=>$('zoomPair13').close()
model.onpointerdown=e=>{if(!t)return;model.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]}
model.onpointermove=e=>{
 if(!drag)return
 yaw=drag[2]+(e.clientX-drag[0])*.009
 pitch=Math.min(1.57,Math.max(.18,drag[3]+(e.clientY-drag[1])*.007));render()
}
model.onpointercancel=()=>drag=null
model.onpointerup=e=>{
 if(drag&&hits&&Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<5){
  const i=hits[Math.floor(e.offsetY*model.height/model.clientHeight)*model.width+Math.floor(e.offsetX*model.width/model.clientWidth)]
  if(i>=0){
   const x=i%256,y=i>>8
   txt('point',t.z[i].toFixed(1)+' m · '+(m.shadow[i]===2?'Sombra proyectada':m.shadow[i]?'Ladera en sombra':'Iluminado'))
   if(t.obs)choose(m.cells[(y>>4)*16+(x>>4)])
  }
 }
 drag=null
}
model.onkeydown=e=>{
 if(!e.key.startsWith('Arrow')||!t)return
 e.preventDefault();yaw+=e.key==='ArrowLeft'?-.12:e.key==='ArrowRight'?.12:0
 pitch=Math.max(.18,Math.min(1.57,pitch+(e.key==='ArrowUp'?.09:e.key==='ArrowDown'?-.09:0)));render()
}
for(const k of ['az','el'])$(k+'13').oninput=()=>angles()
for(const k of ['boost','zoom'])$(k+'13').oninput=render
$('reset13').onclick=camera;$('sun13').onclick=()=>angles(true)
for(const b of $('bodies13').children)b.onclick=()=>open(b.dataset.id)
$('exit13').onclick=()=>go(-6)
$('goto13').onclick=$('watch13').onclick=()=>go(-13)
function start(){const key=new URLSearchParams(location.search).get('terreno');if(!t)open(Object.hasOwn(names,key)?key:'moon')}
window.addEventListener('relieve',start)
if(location.hash==='#relieve')start()
})()
