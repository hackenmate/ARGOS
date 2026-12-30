const $=id=>document.getElementById(id), el=t=>document.createElement(t)
const paths={folder:'M2 7V5Q2 3 4 3H10L13 6H20Q22 6 22 8V19Q22 21 20 21H4Q2 21 2 19Z M2 10H22',star:'M12 2L15 9L22 10L17 15L18 22L12 19L6 22L7 15L2 10L9 9Z',download:'M12 3V16M6 10L12 16L18 10M3 16V21H21V16',arrow:'M5 12H19M12 5L19 12L12 19',prev:'M15 5L8 12L15 19',next:'M9 5L16 12L9 19',grid:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',search:'M17 17L22 22M19 11A8 8 0 1 1 3 11A8 8 0 1 1 19 11',full:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',close:'M5 5L19 19M19 5L5 19',video:'M3 6H16V18H3ZM16 10L22 6V18L16 14Z',play:'M6 3L21 12L6 21Z'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
for(let [id,k,t] of [['home','grid','Colecciones'],['favs','star','Favoritos'],['win','download','Windows x64'],['prev','prev'],['next','next'],['save','star'],['full','full'],['close','close']])$(id).innerHTML=icon(k)+(t?'<span>'+t+'</span>':'')
$('query').parentNode.insertAdjacentHTML('afterbegin',icon('search'))
const names=['Marte','Tierra','Luna','James Webb','Hubble','Otros planetas','Sol','Asteroides y cometas','Videos'],start=[0,2000,4000,5000,6000,7000,8000,9000,10000,10100],covers=[60,2001,4008,5800,6000,7011,8002,9006,10010],fmt=n=>n.toLocaleString('de-DE'),group=i=>start.findIndex(x=>x>i)-1
const grid=$('grid'),q=$('query'),view=$('view'),stage=$('stage'),get=async f=>{let r=await fetch('data/'+f+'.json');if(!r.ok)throw Error(f);return r.json()}
let cat,cache={},ids=[],folder=-1,at=0,end=0,media,scale=1,x=0,y=0,fav=new Set(),points=new Map(),dist=0,swipe
try{fav=new Set(JSON.parse(localStorage.argos2||'[]'))}catch{}
const ready=Promise.all([get('catalog'),get('cache').catch(()=>({}))]).then(([c,m])=>{cat=c;Object.assign(cache,m);return true}).catch(()=>false)
function go(f){let h='#'+(f===-13?'relieve':f===-9?'observatorio':f===-6?'atlas':f===-5?'laboratorio':f===-4?'ia':f<0?f===-2?'favoritos':'inicio':'carpeta-'+f);if(location.hash!==h)history.pushState(null,'',h);$('sort').value='';route()}
function route(){if(view.open)closeView();
 const ai=location.hash==='#ia';$('brain').hidden=!ai;$('aiTab').classList.toggle('active',ai);const scan=location.hash==='#barrido';$('lab').hidden=!scan;document.querySelector('main').hidden=scan;$('scanLink').classList.toggle('active',scan)
 let lab6=location.hash==='#laboratorio';$('lab6').hidden=!lab6;$('tab6').classList.toggle('active',lab6)
 const relief=location.hash==="#relieve";$("terrain13").hidden=!relief
 const watch=location.hash==='#observatorio';$('watch9').hidden=!watch
 const atlasOpen=location.hash==='#atlas';$('atlasPanel').hidden=!atlasOpen;$('atlasTab').classList.toggle('active',atlasOpen);if(atlasOpen||watch||relief){folder=relief?-13:watch?-9:-6;document.querySelector('main').hidden=true;$('home').classList.remove('active');$('favs').classList.remove('active');scrollTo(0,0);window.dispatchEvent(new Event(relief?'relieve':watch?'observatorio':'atlas'));return}
 if(lab6){folder=-5;document.querySelector('main').hidden=true;$('home').classList.remove('active');$('favs').classList.remove('active');scrollTo(0,0);window.dispatchEvent(new Event('laboratorio'));return}
 if(ai){folder=-4;document.querySelector('main').hidden=true;$('home').classList.remove('active');$('favs').classList.remove('active');scrollTo(0,0);window.dispatchEvent(new Event('openAIpanel'));return}
 if(scan){folder=-3;$('home').classList.remove('active');$('favs').classList.remove('active');scrollTo(0,0);return}
 let h=location.hash.slice(1);folder=h==='favoritos'?-2:/^carpeta-[0-8]$/.test(h)?+h.slice(-1):-1;q.value='';render();scrollTo(0,0)}
$('logo').onclick=$('home').onclick=$('back').onclick=()=>go(-1);$('favs').onclick=()=>go(-2)
onhashchange=route;q.oninput=render;$('sort').onchange=render
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
let serial=0
async function render(){
 const seq=++serial,word=norm(q.value.trim()),home=folder===-1&&!word
 $('home').classList.toggle('active',folder!==-2);$('favs').classList.toggle('active',folder===-2)
 $('filters').hidden=home;$('more').hidden=true;grid.classList.toggle('gallery',!home);grid.replaceChildren()
 $('title').textContent=folder>=0?names[folder]:folder===-2?'Favoritos':word?'Resultados':'Colecciones'
 if(home){
 $('summary').textContent='10.000 imágenes · 100 videos · NASA y ESA/Webb'
 names.forEach((name,j)=>{let b=el('button');b.className='folder';b.innerHTML=icon(j===8?'video':'folder')+'<b>'+name+'</b><small>'+fmt(start[j+1]-start[j])+(j===8?' videos':' imágenes')+'</small><span>'+icon('arrow')+'</span>'
 let im=new Image;im.alt='';im.src=cache[covers[j]]||cat?.[covers[j]][4]||'';b.prepend(im);b.onclick=()=>go(j);grid.append(b)});return}
 $('summary').textContent='Abriendo archivo…'
 if(!await ready){$('summary').textContent='No se pudo leer el catálogo. Recarga la página.';return}
 if(seq!==serial)return
 ids=cat.map((_,i)=>i).filter(i=>folder>=0?group(i)===folder:folder===-2?fav.has(cat[i][0]):true)
 if(word){let words=word.split(/\s+/);ids=ids.filter(i=>{let s=norm([names[group(i)],...cat[i].slice(0,4)].join(' '));return words.every(w=>s.includes(w))})}
 let order=$('sort').value
 if(order)ids.sort((a,b)=>!cat[a][2]-!cat[b][2]||(order==='desc'?-1:1)*cat[a][2].localeCompare(cat[b][2]))
 else ids.sort((a,b)=>rank(a)-rank(b))
 $('summary').textContent=fmt(ids.length)+(ids.length===1?' archivo · ':' archivos · ')+(folder===-2?'Guardados en este navegador':'Títulos originales del archivo')
 end=0;more()
 if(!ids.length){grid.innerHTML='<p class=empty>'+(folder===-2&&!word?'Pulsa la estrella en el visor para guardar tus favoritos.':'Sin coincidencias. Prueba con un año o un título en inglés.')+'</p>'}
}
function rank(i){return i===10007?-3:covers.includes(i)?-2:cache[i]?-1:0}
function picture(i){
 let im=new Image;im.alt='';im.loading='lazy';im.decoding='async';im.src=cache[i]||window.argosPreviews?.[i]||cat[i][4]
 im.onerror=()=>{im.onerror=()=>im.replaceWith('Vista no disponible');im.src=cat[i][4].replace('~thumb.','~small.').replace('~medium.','~thumb.')}
 return im
}
function more(){
 for(let stop=Math.min(ids.length,end+24);end<stop;end++){
 let n=end,i=ids[n],a=cat[i],b=el('button'),d=el('div'),t=el('strong'),s=el('small')
 b.className='tile';d.className='photo';d.append(picture(i));if(i>=10000)d.insertAdjacentHTML('beforeend',icon('play'))
 t.textContent=a[1];s.textContent=names[group(i)]+' · '+(a[2]||'ESA/Webb');b.title=a[1];b.append(d,t,s);b.onclick=()=>show(n);grid.append(b)
 }
 $('more').hidden=end>=ids.length
}
$('more').onclick=more
function clearMedia(){if(media?.tagName==='VIDEO'){media.pause();media.removeAttribute('src');media.replaceChildren();media.load()}media?.remove();points.clear();swipe=null;x=y=0;scale=1}
function closeView(){clearMedia();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});view.close();document.body.style.overflow='';if(folder===-2)render()}
$('close').onclick=closeView;view.oncancel=e=>{e.preventDefault();closeView()}
function star(){$('save').classList.toggle('chosen',fav.has(cat[ids[at]][0]));$('save').setAttribute('aria-pressed',String(fav.has(cat[ids[at]][0])))}
$('save').onclick=()=>{let id=cat[ids[at]][0];if(fav.has(id))fav.delete(id);else fav.add(id);star();try{localStorage.argos2=JSON.stringify([...fav])}catch{}}
function show(n){
 if(n<0||n>=ids.length)return
 clearMedia();at=n;let i=ids[n],a=cat[i],v=i>=10000
 if(!view.open)view.showModal();document.body.style.overflow='hidden'
 $('caption').textContent=a[1];$('meta').textContent=[a[2],a[3],a[0]].filter(Boolean).join(' · ');$('source').href=a[5];$('pos').textContent=fmt(n+1)+' / '+fmt(ids.length);$('prev').disabled=n===0;$('next').disabled=n===ids.length-1;star()
 $('zoom').hidden=v;$('zoom').classList.toggle('push',!v);$('save').classList.toggle('push',v)
 if(v){
 let video=media=el('video');video.controls=true;video.playsInline=true;video.preload='metadata';video.poster=cache[i]||a[4]
 let list=i===10007?['data/10007.mp4','data/10007.webm',...a[6]]:a[6]
 for(let u of list){let src=el('source');src.src=u;src.type=u.endsWith('webm')?'video/webm':'video/mp4';video.append(src)}
 video.lastChild.onerror=()=>{if(media===video)$('caption').textContent='Video no disponible. Consulta la ficha original.'}
 stage.prepend(video)
 }else{
 let im=media=new Image;im.alt=a[1];im.draggable=false;im.src=cache[i]||window.argosPreviews?.[i]||a[4];stage.prepend(im);transform()
 let hi=new Image;hi.onload=()=>{if(media===im&&hi.naturalWidth>im.naturalWidth)im.src=hi.src}
 hi.src=a[4].replace('~thumb.jpg','~large.jpg').replace('/thumb300y/','/screen/')
 im.onerror=()=>{im.onerror=null;if(media===im)im.src=a[4].replace('~thumb.jpg','~small.jpg')}
 }
 $('strip').replaceChildren();let first=Math.max(0,Math.min(n-3,ids.length-7))
 for(let j=first;j<Math.min(first+7,ids.length);j++){let b=el('button');b.title=cat[ids[j]][1];b.setAttribute('aria-label',b.title);if(j===n)b.className='sel';b.append(picture(ids[j]));b.onclick=()=>show(j);$('strip').append(b)}
}
$('prev').onclick=()=>show(at-1);$('next').onclick=()=>show(at+1)
$('full').hidden=!view.requestFullscreen;$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():view.requestFullscreen().catch(()=>{})
function transform(){
 if(media?.tagName!=='IMG')return
 let dx=stage.clientWidth*(scale-1)/2,dy=stage.clientHeight*(scale-1)/2
 x=Math.max(-dx,Math.min(dx,x));y=Math.max(-dy,Math.min(dy,y))
 media.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';media.style.cursor=scale>1?'grab':'zoom-in'
 $('percent').textContent=Math.round(scale*100)+'%';$('minus').disabled=scale<=1;$('plus').disabled=scale>=8
}
function zoom(z,e){let old=scale;scale=Math.min(8,Math.max(1,z));let r=stage.getBoundingClientRect();if(e){x+=(x-e.clientX+r.left+r.width/2)*(scale/old-1);y+=(y-e.clientY+r.top+r.height/2)*(scale/old-1)}transform()}
$('minus').onclick=()=>zoom(scale/1.5);$('plus').onclick=()=>zoom(scale*1.5);$('percent').onclick=()=>zoom(1)
stage.onwheel=e=>{if(media?.tagName==='IMG'){e.preventDefault();zoom(scale*(e.deltaY<0?1.2:1/1.2),e)}}
stage.ondblclick=e=>{if(e.target.tagName==='IMG')zoom(scale>1?1:2.5,e)}
function distance(){let [a,b]=points.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
stage.onpointerdown=e=>{if(e.target!==media||media.tagName!=='IMG')return;stage.setPointerCapture(e.pointerId);points.set(e.pointerId,e);swipe=points.size===1?e:null;if(points.size===2)dist=distance()}
stage.onpointermove=e=>{let p=points.get(e.pointerId);if(!p)return;points.set(e.pointerId,e);if(points.size===2){let d=distance();if(dist)zoom(scale*d/dist);dist=d}else if(scale>1){x+=e.clientX-p.clientX;y+=e.clientY-p.clientY;transform()}}
stage.onpointerup=e=>{points.delete(e.pointerId);if(swipe&&scale===1&&Math.abs(e.clientX-swipe.clientX)>65)show(at+(e.clientX<swipe.clientX?1:-1));swipe=null}
stage.onpointercancel=()=>{points.clear();swipe=null}
document.onkeydown=e=>{if(!view.open||e.target.tagName==='VIDEO')return;let fn={ArrowLeft:()=>show(at-1),ArrowRight:()=>show(at+1),'+':()=>zoom(scale*1.5),'=':()=>zoom(scale*1.5),'-':()=>zoom(scale/1.5),'0':()=>zoom(1)}[e.key];if(fn){e.preventDefault();fn()}}
get('covers').then(c=>Object.assign(cache,c)).catch(()=>ready).then(route)
