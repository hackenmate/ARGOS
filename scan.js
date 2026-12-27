window.argosReviews=new Map();
(()=>{
const link=$('scanLink')
link.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15M2 12H22"/><circle cx="12" cy="12" r="5"/></svg><span>Barrido</span>'
link.onclick=()=>{location.hash='barrido'}
names.forEach((n,i)=>$('scope').add(new Option(n,i)))
const state=$('status'),run=$('runScan'),rail=$('hits'),canvas=$('focus'),types=['Geometría','Color','Pareidolia']
let db,worker,rows=[],visible=[],current=null,queue=[],cursor=0,done=new Set(),fails=new Map(),areas=0,frames=0,active=false,stopping=false,zoomed=false,version=0,busy=false
let cfg,sessionOnly=false,mode='all'
const hints={
 all:'Compara seis formas, tonos poco frecuentes y semejanzas faciales.',
 geometry:'Compara contornos a distintas escalas y ángulos. Selecciona una forma para buscarla de manera independiente.',
 color:'Elige un tono o escribe su código HEX. Cuanto mayor sea la tolerancia, más tonos cercanos se admiten.',
 rare:'Localiza concentraciones de colores saturados poco frecuentes dentro de cada imagen.',
 face:'Busca patrones de ojos, nariz y boca en cuatro orientaciones. La semejanza requiere revisión humana.'
}
function options(){
 for(let b of document.querySelectorAll('#modes button')){
  b.setAttribute('aria-pressed',String(b.dataset.mode===mode));b.disabled=!!cfg||active||busy
 }
 for(let k of ['shapeName','targetColor','hex','tol'])$(k).disabled=!!cfg||active||busy
 $('colorOptions').hidden=mode!=='color';$('shapeOptions').hidden=mode!=='geometry'
 $('hint').textContent=hints[mode]+(cfg?' Para cambiar el objetivo, pulsa Nuevo.':'')
 $('tolVal').textContent=$('tol').value
}
for(let b of document.querySelectorAll('#modes button'))b.onclick=()=>{mode=b.dataset.mode;options()}
$('targetColor').oninput=()=>$('hex').value=$('targetColor').value
$('hex').oninput=()=>{if(/^#?[0-9a-f]{6}$/i.test($('hex').value))$('targetColor').value='#'+$('hex').value.slice(-6)}
$('hex').onchange=()=>$('hex').value=$('targetColor').value
$('tol').oninput=()=>$('tolVal').textContent=$('tol').value
const storage=(op,fn)=>new Promise((ok,fail)=>{
 let t=db.transaction('scan',op),s=t.objectStore('scan'),result=fn(s)
 t.oncomplete=()=>ok(result?.result);t.onabort=()=>fail(t.error)
})
const write=(key,obj)=>storage('readwrite',s=>s.put(obj,key)),read=k=>storage('readonly',s=>s.get(k))
async function connect(){
 db=await new Promise((ok,fail)=>{let r=indexedDB.open('argos-visual-3',1);r.onupgradeneeded=()=>r.result.createObjectStore('scan');r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})
 cfg=await read('config')
 if(!cfg)return
 mode=cfg.mode||'all';$('shapeName').value=cfg.shapeName||'*';$('targetColor').value=$('hex').value=cfg.color||'#db916a';$('tol').value=cfg.tolerance??48
 $('scope').value=cfg.scope;$('depth').value=cfg.depth
 await new Promise((resolve,reject)=>{
 const t=db.transaction('scan'),rq=t.objectStore('scan').openCursor()
 rq.onsuccess=()=>{let c=rq.result;if(!c)return;let k=c.key;if(typeof k==='number')record(k,c.value);c.continue()}
 t.oncomplete=resolve;t.onabort=reject
 })
}
function record(i,rec){
 if(rec.hits?.length)window.argosReviews.set(i,rec.hits.map(h=>h.mark))
 done.add(i);if(rec.error)fails.set(i,rec.error);else fails.delete(i)
 areas+=rec.regions||0;frames+=rec.frames||0
 for(let h of rec.hits||[])rows.push(h)
}
function order(){
 let f=+$('scope').value,lists=names.map((_,j)=>f!==-1&&j!==f?[]:Array.from({length:start[j+1]-start[j]},(_,i)=>start[j]+i).sort((a,b)=>rank(a)-rank(b)))
 const out=[]
 function visit(i){if(i===lists.length)return;let a=lists[i];if(a.length)out.push(a.shift());visit(i+1)}
 while(lists.some(a=>a.length))visit(0)
 // Primero los archivos locales de todas las colecciones.
 return out.sort((a,b)=>Number(!(a===10007||a<10000&&cache[a]))-Number(!(b===10007||b<10000&&cache[b])))
}
function metrics(){
 const total=+$('scope').value===-1?10100:start[+$('scope').value+1]-start[+$('scope').value]
 let n=done.size
 $('metrics').innerHTML=[fmt(n)+' / '+fmt(total)+' procesados',fmt(areas)+' regiones',fmt(frames)+' fotogramas',fails.size+' fallos'].map(v=>'<span>'+v+'</span>').join('')
 $('fill').style.width=(n*100/total)+'%'
 run.textContent=active?(stopping?'Pausando…':'Pausar'):n===total?'Finalizado':cfg?'Reanudar':'Iniciar barrido'
 run.disabled=busy||stopping||(!active&&n===total)
 $('scope').disabled=$('depth').disabled=!!cfg||active
 $('resetScan').disabled=active||busy
 $('retry').hidden=!fails.size;$('retry').disabled=active||busy
 $('failList').textContent=[...fails].slice(-8).map(([i,e])=>cat[i][0]+' · '+e).join(' / ')
}
function getImage(src){
 return new Promise((ok,fail)=>{let im=new Image();im.crossOrigin='anonymous';let id=setTimeout(()=>{im.src='';fail(Error('Tiempo de espera'))},16000)
 im.onload=()=>{clearTimeout(id);ok(im)};im.onerror=()=>{clearTimeout(id);fail(Error('Imagen inaccesible'))};im.src=src})
}
async function photo(i){
 try{return await getImage(cache[i]||cat[i][4])}
 catch(e){let src=cat[i][4].replace('~thumb.','~small.');if(src===cat[i][4])throw e;return getImage(src)}
}
function wait(v,event){
 return new Promise((ok,fail)=>{const end=()=>{clearTimeout(t);v.removeEventListener(event,on);v.removeEventListener('error',off)},on=()=>{end();ok()},off=()=>{end();fail(Error('Video inaccesible o sin búsqueda temporal'))},t=setTimeout(off,19000);v.addEventListener(event,on);v.addEventListener('error',off)})
}
function detect(rgba,w,h,depth){
 return new Promise((ok,fail)=>{
 if(!worker)worker=new Worker('engine.js')
 const abort=()=>{clearTimeout(t);worker.terminate();worker=null;fail(Error('Error del motor'))},t=setTimeout(abort,30000)
 worker.onmessage=e=>{clearTimeout(t);if(e.data.error)fail(Error(e.data.error));else ok(e.data)}
 worker.onerror=abort;worker.postMessage({...cfg,rgba,w,h,depth},[rgba.buffer])
 })
}
async function examine(src,i,time){
 let w=src.videoWidth||src.naturalWidth,h=src.videoHeight||src.naturalHeight
 let ratio=Math.min(1,({2:256,4:384,6:640})[cfg.depth]/Math.max(w,h))
 w=Math.max(1,Math.round(w*ratio));h=Math.max(1,Math.round(h*ratio))
 if(Math.min(w,h)<18)throw Error('Resolución insuficiente')
 const c=el('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.drawImage(src,0,0,w,h)
 let res=await detect(ctx.getImageData(0,0,w,h).data,w,h,+cfg.depth)
 for(let hit of res.hits){
 Object.assign(hit,{i,w,h,time,mark:'pending'})
 let thumb=el('canvas');thumb.width=thumb.height=112;thumb.getContext('2d').drawImage(c,hit.x,hit.y,hit.s,hit.s,0,0,112,112)
 hit.thumb=thumb.toDataURL('image/jpeg',.75)
 }
 return {...res,snapshot:res.hits.length?c.toDataURL('image/jpeg',.88):null}
}
async function file(i){
 let rec={hits:[],frames:0,regions:0,images:{}}
 async function add(src,time){
 let r=await examine(src,i,time);rec.regions+=r.regions
 if(time>=0)rec.frames++
 if(r.snapshot)rec.images[time]=r.snapshot
 rec.hits.push(...r.hits)
 }
 if(i<10000){await add(await photo(i),-1);return rec}
 let v=el('video');v.muted=true;v.playsInline=true;v.preload='auto';v.crossOrigin='anonymous'
 try{
 let urls=i===10007?['data/10007.mp4','data/10007.webm',...cat[i][6]]:cat[i][6]
 for(let src of urls){
 try{
 let p=wait(v,'loadedmetadata');v.src=src;await p
 if(!(v.duration>0&&isFinite(v.duration)))throw Error('Duración no disponible')
 for(let frac of [.15,.5,.85]){
 if(stopping)throw Error('Pausa')
 let t=v.duration*frac,p=wait(v,'seeked');v.currentTime=t;await p;await add(v,+t.toFixed(3))
 }
 return rec
 }catch(e){if(stopping||src===urls.at(-1))throw e;rec={hits:[],frames:0,regions:0,images:{}}}
 }
 throw Error('Video sin fuente')
 }finally{v.removeAttribute('src');v.load()}
}
let transient=new Map()
async function commit(i,rec){
 if(!sessionOnly)try{await write(i,rec)}catch(e){sessionOnly=true;stopping=true}
 if(sessionOnly)transient.set(i,rec)
 record(i,rec)
}
async function startScan(retry=false){
 if(active||busy)return
 active=true;stopping=false
 if(!cfg){cfg={mode,shapeName:$('shapeName').value,color:$('targetColor').value,tolerance:+$('tol').value,scope:$('scope').value,depth:$('depth').value};if(!sessionOnly)try{await write('config',cfg)}catch{sessionOnly=true}}
 queue=retry?[...fails.keys()]:order().filter(i=>!done.has(i));cursor=0;options();metrics()
 async function process(){
 while(!stopping&&cursor<queue.length){
 let i=queue[cursor++];state.textContent=names[group(i)]+' · '+cat[i][0]
 let rec
 try{rec=await file(i)}catch(e){if(stopping)break;rec={error:e.message,hits:[]}}
 await commit(i,rec);metrics()
 if(rec.hits.length)refresh()
 await new Promise(r=>setTimeout(r,55))
 }}
 try{await process()}finally{
 active=false;stopping=false;metrics();refresh();message()
 }
}
function message(){
 let n=done.size
 state.textContent=(n?(run.textContent==='Finalizado'?'Barrido terminado':'En pausa')+' · '+fmt(n-fails.size)+' archivos analizados':'Busca patrones en imágenes y fotogramas.')+(sessionOnly?' · Sin almacenamiento persistente':'')
}
run.onclick=()=>{if(active){stopping=true;metrics()}else startScan()}
$('retry').onclick=()=>startScan(true)
$('scope').onchange=metrics
$('resetScan').onclick=async()=>{
 if(cfg&&!confirm('¿Borrar este barrido y sus revisiones? Exporta el CSV antes de continuar si deseas conservarlos.'))return
 if(db)await storage('readwrite',s=>s.clear())
 window.argosReviews.clear();window.dispatchEvent(new Event('visualVote'));cfg=null;done.clear();fails.clear();rows=[];areas=frames=0;current=null;transient.clear();$('type').value='-1';$('reviewFilter').value='active';options();metrics();refresh();message()
}
function refresh(){
 let k=Number($('type').value),m=$('reviewFilter').value,cut=+$('threshold').value
 $('scoreLabel').textContent=cut
 visible=rows.filter(h=>h.score>=cut&&(k<0||h.k===k||h.t===$('type').value)&&(m==='active'?h.mark!=='discarded':h.mark===m))
 $('totals').textContent=fmt(visible.length)+' resultados'
 if(!current||!visible.includes(current))select(visible[0])
 else belt()
}
function belt(){
 let n=visible.indexOf(current),left=Math.max(0,n-10),right=Math.min(visible.length,left+32)
 $('left').disabled=n<=0;$('right').disabled=n>=visible.length-1
 $('exportScan').disabled=!rows.length
 if(!visible.length){rail.innerHTML='<small>Sin coincidencias con estos filtros</small>';return}
 if(right-left===32&&rail.childElementCount===right-left&&rail.querySelector('.picked')?.dataset.key===String(n)&&rail.dataset.first===String(left))return
 rail.dataset.last=String(visible.length);rail.dataset.first=String(left)
 let pos=rail.scrollLeft
 rail.replaceChildren()
 for(let j=left;j<right;j++){
 let h=visible[j],b=el('button'),im=new Image(),s=el('span')
 im.src=h.thumb;im.alt='';s.textContent=(h.mark==='saved'?'★ ':'')+h.t+' · '+h.score
 b.dataset.key=j;b.title=cat[h.i][1];b.append(im,s);if(j===n)b.className='picked'
 b.onclick=()=>select(h);rail.append(b)
 }
 rail.scrollLeft=pos
}
async function select(h){
 let token=++version;rail.dataset.last='';current=h;zoomed=false;belt()
 $('guide').hidden=!!h;$('selected').hidden=!h;canvas.hidden=true;$('blank').hidden=false
 $('blank').textContent=h?'Abriendo región…':'Selecciona un resultado para examinarlo'
 if(!h)return
 let pick=rail.querySelector('.picked');rail.scrollLeft=pick.offsetLeft-rail.firstChild.offsetLeft-(rail.clientWidth-pick.offsetWidth)/2
 $('hitType').textContent=h.t+' · '+h.score+'/100'+(h.mark==='saved'?' · Guardado':h.mark==='discarded'?' · Descartado':'')
 $('label').value=h.label||'';$('hitTitle').textContent=cat[h.i][1];$('explain').textContent=h.extra
 $('ref').textContent=names[group(h.i)]+' · '+cat[h.i][0]+(h.time>=0?' · '+h.time.toFixed(1)+' s':'')+' · '+h.s+' × '+h.s+' px'
 $('undo').hidden=h.mark==='pending';$('keep').hidden=h.mark==='saved';$('reject').hidden=h.mark==='discarded'
 $('crop').textContent='Ver recorte'
 const rec=transient.get(h.i)||await read(h.i)
 const im=await getImage(rec.images[h.time])
 if(token!==version)return
 function paint(){
 canvas.width=zoomed?h.s:h.w;canvas.height=zoomed?h.s:h.h;let ctx=canvas.getContext('2d')
 if(zoomed)ctx.drawImage(im,h.x,h.y,h.s,h.s,0,0,h.s,h.s)
 else{ctx.drawImage(im,0,0);ctx.lineWidth=3;ctx.strokeStyle='#001114';ctx.strokeRect(h.x+1.5,h.y+1.5,h.s-3,h.s-3);ctx.strokeStyle='#73ffdb';ctx.lineWidth=1.5;ctx.strokeRect(h.x+1.5,h.y+1.5,h.s-3,h.s-3)}
 canvas.hidden=false;$('blank').hidden=true;$('crop').textContent=zoomed?'Ver contexto':'Ver recorte'
 }
 paint();$('crop').onclick=()=>{zoomed=!zoomed;paint()}
}
async function mark(value){
 let h=current;if(!h)return
 const manual=$('label').value
 const rec=transient.get(h.i)||await read(h.i)
 h.mark=value;h.label=manual;Object.assign(rec.hits.find(a=>a.k===h.k&&a.time===h.time),{mark:value,label:h.label})
 if(transient.has(h.i))transient.set(h.i,rec);else await write(h.i,rec)
 window.argosReviews.set(h.i,rec.hits.map(x=>x.mark));window.dispatchEvent(new Event('visualVote'));refresh();select(current)
}
$('label').onchange=()=>mark('saved');$('keep').onclick=()=>mark('saved');$('reject').onclick=()=>mark('discarded');$('undo').onclick=()=>mark('pending')
$('study6').onclick=async()=>{
 const h=current;if(!h)return
 const record=transient.get(h.i)||await read(h.i)
 if(record?.images[h.time])window.dispatchEvent(new CustomEvent('studyHit',{detail:{h,src:record.images[h.time]}}))
}
$('original').onclick=()=>{
 let h=current;if(!h)return
 ids=[...new Set(visible.map(a=>a.i))];show(ids.indexOf(h.i))
 if(h.time>=0){let v=media;v.addEventListener('loadedmetadata',()=>v.currentTime=h.time,{once:true})}
}
function step(d){let h=visible[visible.indexOf(current)+d];if(h)select(h)}
$('left').onclick=()=>step(-1);$('right').onclick=()=>step(1)
addEventListener('keydown',e=>{if($('lab').hidden||view.open||['INPUT','SELECT'].includes(e.target.tagName))return;if(e.key==='ArrowRight')step(1);if(e.key==='ArrowLeft')step(-1)})
for(let k of ['threshold','type','reviewFilter'])$(k).oninput=refresh
$('exportScan').onclick=()=>{
 let fields=['ID','Título','Fuente','Tipo','Índice','Detalle','Segundo','X','Y','Lado','Ancho','Alto','Revisión','Clasificación humana']
 let values=rows.map(h=>[cat[h.i][0],cat[h.i][1],cat[h.i][5],h.t,h.score,h.extra,h.time<0?'':h.time,h.x,h.y,h.s,h.w,h.h,h.mark,h.label||''])
 let csv=[fields,...values].map(r=>r.map(x=>'"'+String(x).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 let a=el('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='ARGOS_barrido.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
async function init(){
 if(!await ready){state.textContent='No se pudo abrir el catálogo. Recarga para volver a intentar.';return}
 try{await connect()}catch{sessionOnly=true}
 options();metrics();refresh();message();window.dispatchEvent(new Event('visualVote'))
}
init()
})()
