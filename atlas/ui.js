;(()=>{
const sites=[
 ['earth','Mar de Aral',45.1,59.75,'2004-08-18','2025-08-23','NASA GIBS · Blue Marble','NASA GIBS · MODIS Terra','https://worldview.earthdata.nasa.gov/'],
 ['mars','Hielo en un cráter',46.16,-171.49,'2008-11-19','2009-01-08','NASA Trek · Viking MDIM 2.1','NASA/JPL/University of Arizona · HiRISE','https://science.nasa.gov/photojournal/twelve-meter-wide-crater-excavates-ice-on-mars/'],
 ['moon','Impacto del 17 de marzo',20.7135,-24.3302,'2012-02-12','2013-07-28','NASA Trek · LRO WAC','NASA/GSFC/Arizona State University · LROC','https://lroc.im-ldi.com/images/770']
]
const map=$('map7'),ctx=map.getContext('2d'),tabs=[...$('world7').children],dates=[$('start7'),$('end7')],review=$('review7'),status=$('status7'),wrap=x=>((x+180)%360+360)%360-180,limit=y=>Math.max(-90,Math.min(90,y))
let id,s,texture,lon,lat,cx,cy,z,unit,drag,run=0,worker,pair
function draw(){
 if(!s||!map.clientWidth)return
 const w=map.width=map.clientWidth,h=map.height=map.clientHeight
 unit=Math.max(w/360,h/180)*z
 const cap=90-h/(2*unit);cy=Math.min(cap,Math.max(-cap,cy))
 const x=l=>w/2+wrap(l-cx)*unit,y=l=>h/2+(cy-l)*unit
 if(texture.naturalWidth)for(let k=-1;k<=1;k++)ctx.drawImage(texture,w/2+(-180-cx+k*360)*unit,y(90),360*unit,180*unit)
 ctx.strokeStyle='#ffffff28';ctx.beginPath()
 for(let i=-180;i<180;i+=30){ctx.moveTo(x(i),y(90));ctx.lineTo(x(i),y(-90))}
 for(let i=-90;i<=90;i+=30){ctx.moveTo(0,y(i));ctx.lineTo(w,y(i))}
 ctx.stroke()
 ctx.beginPath();ctx.arc(x(s[3]),y(s[2]),5,0,7);ctx.fillStyle='#ffcd69';ctx.fill()
 ctx.beginPath();ctx.arc(x(lon),y(lat),13,0,7);ctx.strokeStyle='#66ffdf';ctx.lineWidth=2;ctx.stroke()
 ctx.fillStyle='#08121ae6';ctx.fillRect(10,10,215,30);ctx.fillStyle='#fff';ctx.font='13px monospace';ctx.fillText(lat.toFixed(4)+'° / '+lon.toFixed(4)+'°',20,30)
}
function zoom(f){z=Math.min(16,Math.max(1,z*f));draw()}
$('more7').onclick=()=>zoom(1.5);$('less7').onclick=()=>zoom(1/1.5)
map.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.25:.8)}
map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,cx,cy]}
map.onpointermove=e=>{if(!drag)return;cx=wrap(drag[2]+(drag[0]-e.clientX)/unit);cy=limit(drag[3]+(e.clientY-drag[1])/unit);draw()}
map.onpointercancel=()=>drag=null
map.onpointerup=e=>{
 if(!drag)return
 if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])<6){
 const a=limit(cy+(map.height/2-e.offsetY)/unit),b=wrap(cx+(e.offsetX-map.width/2)/unit)
 if(Math.hypot(a-s[2],wrap(b-s[3]))*unit<13)select(id)
 else locate(a,b)
 }
 drag=null
}
function select(i){
 id=i;s=sites[i];z=1
 tabs.forEach((b,j)=>b.classList.toggle('chosen',i===j))
 dates.forEach((d,j)=>{d.value=s[4+j];d.disabled=i!==0;d.min='2000-02-24';d.max=new Date().toISOString().slice(0,10)})
 $('credit7').textContent=s[6]+'　·　Proyección equirectangular　·　● Sitio con imágenes'
 $('source7').href=s[8];$('source7').textContent=s[7]+' ↗'
 $('reset7').textContent='Volver a '+s[1]
 texture=new Image();texture.onload=draw;texture.onerror=()=>$('credit7').textContent='No se pudo cargar el mapa.'
 texture.src='atlas/'+s[0]+'.jpg'
 locate(s[2],s[3]);survey.change(i)
}
function locate(a,b){
 lat=cy=+a.toFixed(5);lon=cx=+wrap(b).toFixed(5)
 $('lat7').value=lat;$('lon7').value=lon;draw();compare()
}
$('find7').onsubmit=e=>{e.preventDefault();z=Math.max(2,z);locate(+$('lat7').value,+$('lon7').value)}
tabs.forEach((b,i)=>b.onclick=()=>select(i))
$('reset7').onclick=()=>select(id)
dates.forEach(d=>d.onchange=compare)
async function compare(){
 const token=++run,local=lat===s[2]&&lon===s[3],earth=id===0
 worker?.terminate();review.disabled=true;$('views7').replaceChildren()
 $('site7').textContent=local?s[1]:'Punto seleccionado'
 if(!earth&&!local){status.textContent='Sin par fechado en estas coordenadas. El punto dorado indica el sitio disponible.';return}
 if(dates.some(d=>!d.value||!d.validity.valid)||dates[0].value>=dates[1].value){status.textContent='Selecciona dos fechas válidas en orden cronológico.';return}
 const bounds=local?[57.5,43.3,62,46.9]:[lon-1,lat-1,lon+1,lat+1].map(n=>+n.toFixed(6))
 const [w,h,e,n]=bounds
 if(earth&&(w< -180||e>180||h< -90||n>90)){status.textContent='El recorte de 2° cruza un polo o el antimeridiano. Desplaza el punto 1° hacia el interior.';return}
 status.textContent='Cargando las dos observaciones…'
 try{
 const results=await Promise.all(dates.map(async(d,j)=>{
 const date=d.value,origin=s[7],name=$('site7').textContent
 const source=earth?'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=MODIS_Terra_CorrectedReflectance_TrueColor&STYLES=&FORMAT=image/jpeg&CRS=EPSG:4326&BBOX='+[h,w,n,e].join(',')+(local?'&WIDTH=800&HEIGHT=896':'&WIDTH=512&HEIGHT=512')+'&TIME='+date:s[8]
 const meta={name,origin,date,source,id:origin+' · '+date,...(earth?{bounds,crs:'EPSG:4326'}:{pairCode:s[0],site:tabs[id].textContent+' · sitio aproximado '+lat+'°, '+lon+'°'})}
 const mars=id===1,im=new Image();im.crossOrigin='anonymous'
 im.src=earth?(local&&date===s[j+4]?'lab/'+date+'.jpg':source):mars?'atlas/pair.jpg':'atlas/l'+(j+1)+'.jpg'
 await im.decode()
 const c=el('canvas'),g=c.getContext('2d'),k=Math.min(1,512/Math.max(im.width,im.height))
 c.width=mars?278:Math.round(im.width*k);c.height=mars?280:Math.round(im.height*k)
 if(mars)g.drawImage(im,j*292,0,278,280,0,0,278,280)
 else g.drawImage(im,0,0,c.width,c.height)
 const pixels=g.getImageData(0,0,c.width,c.height)
 if(earth){let black=0;for(let i=0;i<pixels.data.length;i+=4)if(pixels.data[i]+pixels.data[i+1]+pixels.data[i+2]<15)black++
 if(black>c.width*c.height*.2)throw Error('coverage')}
 return {c,pixels,meta,src:c.toDataURL()}
 }))
 if(token!==run)return
 pair=results.map(({meta,src})=>({meta,src}))
 $('views7').append(...results.map(r=>r.c))
 worker=new Worker('lab/motor.js')
 worker.onerror=()=>{if(run===token)status.textContent='No se pudo ejecutar el detector.'}
 worker.onmessage=({data:r})=>{
 if(run!==token)return
 worker.terminate()
 if(r.error){status.textContent=r.error;return}
 status.textContent=(100*r.count/r.valid).toFixed(2)+' % de píxeles con cambios · '+r.items.length+' regiones para revisar'+(earth?'':'. '+pair[0].meta.site)
 review.disabled=false
 }
 worker.postMessage({mode:'time',a:results[0].pixels,b:results[1].pixels,t:40})
 }catch(err){if(token===run)status.textContent=err.message==='coverage'?'Cobertura insuficiente. Cambia las fechas.':'No se pudieron leer ambas imágenes. Comprueba la conexión o prueba otras fechas.'}
}
review.onclick=()=>window.dispatchEvent(new CustomEvent('atlasCompare',{detail:pair}))
$('atlasTab').onclick=()=>go(-6)
const survey=window.createSurvey(sites,()=>id,(a,b)=>{z=4;locate(a,b)})
new ResizeObserver(draw).observe(map)
window.addEventListener('atlas',()=>s?draw():select(0))
if(location.hash==='#atlas')select(0)
})()
