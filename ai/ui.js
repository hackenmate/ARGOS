;(()=>{
 const panel=$('brain'),scope=$('aiScope'),button=$('buildIndex'),msg=$('aiFeedback')
 let entries=new Map(),previews={},db,model,ranker,loading,base,ref,refId,blobURL,active=false,pause=false,votes={},ratings={},list=[],selected,seq=0,job=0,failed=0,saveOK=true,loaded=false,pending=new Map(),turn=0
 names.forEach((name,i)=>scope.add(new Option(name,i)))
 try{votes=JSON.parse(localStorage.argosVotes5||'{}')}catch{}
 const imageURL=i=>cache[i]||previews[i]||cat[i][4]
 const announce=s=>msg.textContent=s
 function storeVotes(){
  try{localStorage.argosVotes5=JSON.stringify(votes)}catch{announce('Votos temporales. El navegador no permitió guardarlos.')}
 }
 function dbAction(mode,cb){return new Promise((resolve,reject)=>{
  let tx=db.transaction('features',mode),req=cb(tx.objectStore('features'))
  tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error)
 })}
 async function load(){
  if(!await ready)throw Error('No se pudo cargar el catálogo.')
  const file=async n=>{let r=await fetch('ai/'+n+'.json');if(!r.ok)throw Error('Índice no disponible');return r.json()}
  const [seed,pics]=await Promise.all([file('seed'),file('previews').catch(()=>({}))])
  previews=pics;window.argosPreviews=pics
  for(let [k,v] of Object.entries(seed))entries.set(+k,Float32Array.from(v))
  base=entries.size
  try{
   db=await new Promise((ok,fail)=>{let r=indexedDB.open('argos-vectors-5',1);r.onupgradeneeded=()=>r.result.createObjectStore('features',{keyPath:'i'});r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})
   for(let row of await dbAction('readonly',s=>s.getAll()))if(cat[row.i]?.[0]===row.id)entries.set(row.i,row.v)
  }catch{saveOK=false}
  ranker=new Worker('ai/rank.js')
  ranker.onmessage=e=>{if(e.data.seq!==seq)return;list=e.data.list;paint()}
  ranker.onerror=()=>announce('Error de cálculo. Recarga para reintentar.')
  loaded=true
 }
 function tally(){
  let g=+scope.value,total=g<0?cat.length:start[g+1]-start[g],n=g<0?entries.size:[...entries.keys()].filter(i=>group(i)===g).length
  $('coverage').textContent=fmt(n)+' de '+fmt(total)+' vistas indexadas · '+fmt(Object.keys(ratings).length)+(Object.keys(ratings).length===1?' revisión aplicable':' revisiones aplicables')+(failed?' · '+failed+' fallos':'')+(saveOK?'':' · Sin persistencia del índice')
  scope.disabled=active;button.disabled=pause||(!active&&n===total)
  button.textContent=pause?'Pausando…':active?'Pausar':n===total?'Índice completo':entries.size>base?'Continuar índice':'Ampliar índice'
 }
 function order(keep=false){
  if(!loaded)return
  ratings={}
  for(const [i,marks] of window.argosReviews||[]){
   let value=marks.reduce((a,t)=>a+(t==='saved'?1:t==='discarded'?-1:0),0)
   if(value&&entries.has(i))ratings[i]=Math.sign(value)
  }
  for(const [i,value] of Object.entries(votes))if(entries.has(+i))ratings[i]=value
  if(!keep)selected=null
  tally()
  $('strange').classList.toggle('chosen',!ref)
  $('reference').hidden=!ref
  $('compare').classList.toggle('paired',!!ref)
  let items=Array.from(entries,([i,v])=>({i,v,g:group(i)})).sort((a,b)=>a.i-b.i)
  ranker.postMessage({seq:++seq,items,marks:ratings,ref,scope:+scope.value,custom:$('personal').checked})
 }
 function paint(){
  let f=$('aiFilter').value
  const results=list.filter(({i})=>i!==refId&&(f==='all'||(f==='pending'?!ratings[i]:ratings[i]===(f==='yes'?1:-1))))
  const n=Math.max(0,results.findIndex(x=>x.i===selected)),row=results[n],hits=$('aiHits')
  hits.replaceChildren()
  $('aiCount').textContent=fmt(results.length)+(ref?' por parecido':' por rareza')
  $('position').textContent=row?fmt(n+1)+' / '+fmt(results.length):'Sin resultados'
  $('aPrev').disabled=n===0;$('aNext').disabled=n>=results.length-1
  const move=k=>{if(results[k]){selected=results[k].i;paint()}}
  $('aPrev').onclick=()=>move(n-1);$('aNext').onclick=()=>move(n+1)
  for(let id of ['decisions','similar','aiOpen'])$(id).hidden=!row
  if(!row){$('aiTitle').textContent='No hay coincidencias en esta selección';$('aiReason').textContent='Prueba otra colección o cambia el filtro de revisión.';$('aiDetails').textContent=$('aiRank').textContent='';return}
  selected=row.i
  let a=cat[selected]
  $('aiImage').src=imageURL(selected);$('aiImage').alt=a[1]
  $('aiTitle').textContent=a[1]
  $('aiDetails').textContent=names[group(selected)]+' · '+a[0]+(selected>=10000?' · Portada de video':'')
  $('aiRank').textContent=(ref?'Similitud visual · ':'Rareza · percentil ')+Math.round(100*row.raw)+(ref?'/100':'')
  $('aiReason').textContent=(ref?'Comparación de rasgos visuales y color. ':'Distancia media a vecinos de la colección: '+row.base.toFixed(3)+'. ')+(row.bias?'Afinidad aprendida '+(row.bias>0?'+':'')+Math.round(24*row.bias)+' puntos.':'')+(ratings[selected]===1?' · Interesante':ratings[selected]===-1?' · Descartado':'')
  $('yes').classList.toggle('voted',ratings[selected]===1);$('no').classList.toggle('voted',ratings[selected]===-1)
  $('neutral').hidden=!votes[selected]
  $('aiOpen').onclick=()=>{ids=results.map(x=>x.i);show(n);}
  const left=Math.max(0,Math.min(n-5,results.length-16))
  for(let j=left;j<Math.min(results.length,left+16);j++){
   let r=results[j],b=el('button'),im=new Image(),tag=el('span')
   im.src=imageURL(r.i);im.alt='';b.title=cat[r.i][1];tag.textContent=(ratings[r.i]===1?'★ ':ratings[r.i]===-1?'× ':'')+(ref?'Sim. ':'P ')+Math.round(r.raw*100)
   b.append(im,tag);b.onclick=()=>move(j);if(j===n)b.className='picked';hits.append(b)
  }
  let picked=hits.querySelector('.picked');hits.scrollLeft=picked.offsetLeft-hits.firstChild.offsetLeft-(hits.clientWidth-picked.offsetWidth)/2
 }
 async function open(){
  try{await (loading??=load());order(true)}catch(e){loading=null;announce(e.message)}
 }
 window.addEventListener('openAIpanel',open)
 window.addEventListener('visualVote',()=>{if(loaded&&!panel.hidden)order(true)})
 $('aiTab').onclick=()=>go(-4)
 scope.onchange=()=>{failed=0;order()}
 $('aiFilter').onchange=()=>{selected=null;paint()}
 $('personal').onchange=()=>order()
 function vote(v){
  if(selected==null)return
  if(v)votes[selected]=v;else delete votes[selected]
  storeVotes();order(true)
 }
 $('yes').onclick=()=>vote(1);$('no').onclick=()=>vote(-1);$('neutral').onclick=()=>vote(0)
 $('eraseAI').onclick=()=>{if(confirm('¿Borrar los votos de IA? Se conservan las revisiones de Barrido.')){votes={};storeVotes();order()}}
 function encode(bitmap){
  if(!model){
   model=new Worker('ai/embed.js')
   model.onmessage=({data})=>{let task=pending.get(data.id);if(!task)return;pending.delete(data.id);clearTimeout(task.timer);if(data.error)task.fail(Error(data.error));else task.ok(Float32Array.from(data.v))}
   model.onerror=()=>{for(const task of pending.values()){clearTimeout(task.timer);task.fail(Error('Error al cargar MobileNet'))}pending.clear();model.terminate();model=null}
  }
  const id=++job
  return new Promise((ok,fail)=>{const timer=setTimeout(()=>{pending.delete(id);fail(Error('Se agotó el tiempo de cálculo'))},60000);pending.set(id,{ok,fail,timer});model.postMessage({bitmap,id},[bitmap])})
 }
 async function indexOne(i){
  if(entries.has(i))return entries.get(i)
  const resp=await fetch(imageURL(i),{signal:AbortSignal.timeout(18000)})
  if(!resp.ok)throw Error('Imagen no disponible')
  const v=await encode(await createImageBitmap(await resp.blob()))
  entries.set(i,v)
  if(saveOK)try{await dbAction('readwrite',s=>s.put({i,id:cat[i][0],v}))}catch{saveOK=false}
  return v
 }
 function setReference(v,src,id){
  if(blobURL)URL.revokeObjectURL(blobURL)
  blobURL=src.startsWith('blob:')?src:null
  if(src)$('refImg').src=src;else $('refImg').removeAttribute('src');ref=v;refId=id;$('aiFilter').value='all';announce('');order()
 }
 $('strange').onclick=()=>{turn++;setReference(null,'',null)}
 $('pick').onclick=()=>$('localPic').click()
 $('localPic').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;e.target.value=''
  const id=++turn
  try{
   if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>30*1024**2)throw Error('Usa JPG, PNG o WebP de hasta 30 MB.')
   announce('Calculando la referencia en este dispositivo…')
   await (loading??=load())
   const v=await encode(await createImageBitmap(file))
   if(id===turn)setReference(v,URL.createObjectURL(file),null)
  }catch(e){announce('No se pudo comparar. '+e.message)}
 }
 async function reference(i){
  let id=++turn;announce('Preparando referencia…')
  try{await(loading??=load());let v=await indexOne(i);if(id===turn)setReference(v,imageURL(i),i)}catch(e){announce(e.message)}
 }
 $('similar').onclick=()=>reference(selected)
 $('match').onclick=()=>{let i=ids[at];closeView();if(!active)scope.value='-1';go(-4);reference(i)}
 button.onclick=async()=>{
  if(active){pause=true;tally();return}
  active=true;failed=0;let g=+scope.value,completed=0,consecutive=0;tally()
  const queue=cat.map((_,i)=>i).filter(i=>(g<0||group(i)===g)&&!entries.has(i))
  for(const i of queue){
   if(pause)break
   announce('Indexando '+names[group(i)]+' · '+cat[i][0])
   try{await indexOne(i);consecutive=0;completed++}catch(e){failed++;if(++consecutive>=5){announce('Pausa tras cinco fallos consecutivos. '+e.message);break}}
   if(completed&&completed%50===0)order(true);else tally()
   await new Promise(r=>setTimeout(r,80))
  }
  if(consecutive<5)announce((pause?'En pausa. ':'Lote terminado. ')+completed+' vistas nuevas.')
  active=false;pause=false;order(true)
 }
})()
