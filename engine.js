// Detector de candidatos sin modelos externos. Las coordenadas se devuelven en píxeles de análisis.
function analyze({rgba,w,h,depth,mode="all",shapeName="*",color="#db916a",tolerance=48}){
 const geometry=mode==='all'||mode==='geometry',face=mode==='all'||mode==='face',rareMode=mode==='all'||mode==='rare'
 const templates=[]
 if(geometry){
  for(const [name,sides,rx,ry,angles] of [
    ['Círculo',0,.40,.40,[0]],['Círculo',0,.46,.46,[0]],['Círculo',0,.475,.475,[0]],
    ['Cuadrilátero',4,.4,.4,[0,22.5,45,67.5]],['Rectángulo',4,.4,.22,[0,45,90,135]],
    ['Triángulo',3,.4,.375,[0,30,60,90]],['Hexágono',6,.43,.43,[0,15,30,45]],['Elipse',0,.43,.25,[0,45,90,135]]]){
   if(mode==='geometry'&&shapeName!=='*'&&name!==shapeName)continue
   for(const angle of angles){
    let a=angle*Math.PI/180,co=Math.cos(a),si=Math.sin(a),pts=[]
    for(let j=0;j<(sides||8);j++)for(let i=0;i<6;i++){
     let u=(i+.5)/6,x,y
     if(!sides){let t=2*Math.PI*(j+u)/8;x=rx*Math.cos(t);y=ry*Math.sin(t)}
     if(sides===4){x=[2*u-1,1,1-2*u,-1][j]*rx;y=[-1,2*u-1,1,1-2*u][j]*ry}
     if(sides===3){x=[u*.4,.4-.8*u,-.4+.4*u][j];y=[-.4+.75*u,.35,.35-.75*u][j]}
     if(sides===6){let t=j*Math.PI/3,v=t+Math.PI/3;x=rx*((1-u)*Math.cos(t)+u*Math.cos(v));y=ry*((1-u)*Math.sin(t)+u*Math.sin(v))}
     pts.push([x*co-y*si,x*si+y*co])
    }
    let factor=Math.min(1,.458/Math.max(...pts.flat().map(Math.abs)))
    if(sides===4)factor=Math.min(1,.458/Math.max(Math.abs(rx*co)+Math.abs(ry*si),Math.abs(rx*si)+Math.abs(ry*co)))
    if(name==='Círculo')factor=1
    templates.push({name,angle,pts:pts.map(([x,y])=>[x*factor,y*factor])})
   }
  }
 }
 const target=color.slice(1).match(/../g).map(x=>parseInt(x,16))
 const n=w*h,L=new Float32Array(n),key=new Uint16Array(n),freq=new Uint32Array(512),sat=new Float32Array(n)
 for(let i=0;i<n;i++){
  const r=rgba[i*4],g=rgba[i*4+1],b=rgba[i*4+2]
  L[i]=.299*r+.587*g+.114*b
  sat[i]=Math.max(r,g,b)-Math.min(r,g,b)
  key[i]=(r>>5)*64+(g>>5)*8+(b>>5);freq[key[i]]++
 }
 // Integral de luminancia para contrastar pares de ojos, nariz y boca con su contorno.
 const W=w+1,S=new Float64Array(W*(h+1))
 if(mode==='color'){
  for(let y=0;y<h;y++){let count=0;for(let x=0;x<w;x++){
   const i=(y*w+x)*4
   if((rgba[i]-target[0])**2+(rgba[i+1]-target[1])**2+(rgba[i+2]-target[2])**2<=tolerance**2)count++
   S[(y+1)*W+x+1]=S[y*W+x+1]+count
  }}
 }else
 for(let y=0;y<h;y++){let sum=0;for(let x=0;x<w;x++){sum+=L[y*w+x];S[(y+1)*W+x+1]=S[y*W+x+1]+sum}}
 function avg(x,y,a,b){let p=y*W+x;return (S[p+b*W+a]-S[p+a]-S[p+b*W]+S[p])/(a*b)}
 const best=[null,null,null],hist=new Uint32Array(512)
 let regions=0
 function keep(k,v,t,x,y,s,extra){if(v>0&&(!best[k]||v>best[k].raw))best[k]={k,t,x,y,s,raw:v,score:Math.min(99,Math.round(v)),extra}}
 let patterns
 function inspect(x,y,s){
  regions++
  if(mode==='color'){
   const match=avg(x,y,s,s)
   if(match>=.04)keep(3,100*Math.sqrt(match),'Color elegido',x,y,s,color+' · '+(match*100).toFixed(1)+' % de píxeles dentro de la tolerancia RGB '+tolerance)
   return
  }
  let a=Math.max(1,Math.floor(s/22)),m=0,c=0,ss=0,rare=0,tone=0
  hist.fill(0)
  for(let j=y;j<y+s;j+=a)for(let i=x;i<x+s;i+=a){
   const p=j*w+i,v=L[p],b=key[p];m+=v;ss+=v*v;c++
   if(rareMode&&sat[p]>48&&freq[b]<n*.05){
    let ct=++hist[b],value=ct*Math.log2(n/freq[b])*Math.min(1,sat[p]/105)
    if(value>rare){rare=value;tone=p}
   }
  }
  let sd=Math.sqrt(Math.max(0,ss/c-(m/c)**2))
  if(rare&&hist[key[tone]]>=c*.035){
   const rgb=Array.from(rgba.subarray(4*tone,4*tone+3)),hex='#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('')
   keep(1,Math.min(97,Math.sqrt(rare/c)*83),'Color inusual',x,y,s,hex+' · '+(100*freq[key[tone]]/n).toFixed(2)+' % de la imagen en ese intervalo RGB')
  }
  if(sd<9||mode==="rare")return
  if(face)for(let rotation=0;rotation<4;rotation++){
  function part(i,j,u,v){
   for(let r=0;r<rotation;r++)[i,j,u,v]=[1-j-v,i,v,u]
   i=Math.max(0,i);j=Math.max(0,j)
   return avg(x+Math.floor(s*i),y+Math.floor(s*j),Math.max(1,Math.floor(s*u)),Math.max(1,Math.floor(s*v)))}
  let le=part(.16,.26,.21,.14),re=part(.63,.26,.21,.14),nose=part(.43,.35,.14,.26),mouth=part(.32,.68,.36,.12)
  let lc=(part(.16,.1,.21,.13)+part(.16,.46,.21,.13))/2-le,rc=(part(.63,.1,.21,.13)+part(.63,.46,.21,.13))/2-re
  let mc=(part(.32,.54,.36,.1)+part(.32,.82,.36,.12))/2-mouth
  if(Math.min(lc,rc,mc)>6&&nose>(le+re)/2+4){
   let dif=0
   for(let j=0;j<8;j++)for(let i=0;i<4;i++)dif+=Math.abs(part(i/8,j/8,.12,.12)-part((7-i)/8,j/8,.12,.12))
   let v=(Math.min(lc,rc)*.6+mc*.4)/sd
   keep(2,43+40*v-17*dif/(32*sd)-10*Math.abs(le-re)/sd,'Pareidolia',x,y,s,'Dos zonas oscuras, centro claro y posible boca · giro '+rotation*90+'°')
  }
  }
  for(const {name,angle,offsets} of patterns){
   let signed=0,hit=0,total=offsets.length/2,segment=0,pass=true
   const base=y*w+x
   for(let j=0;j<offsets.length;j+=2){
    const d=L[base+offsets[j]]-L[base+offsets[j+1]]
    if(Math.abs(d)>Math.max(15,sd*.62)){segment++;hit++;signed+=Math.sign(d)}
    if(j%12===10){if(segment<3){pass=false;break}segment=0}
   }
   if(pass&&hit>=.54*total)keep(0,(hit*.72+Math.abs(signed)*.28)*100/total,name,x,y,s,'Contraste en '+hit+' de '+total+' puntos · giro '+angle+'°')
  }
 }
 // Escalas recursivas con ventanas que cruzan las fronteras de regiones vecinas.
 function walk(s,d){
  const loc=v=>Math.min(s-1,Math.max(0,Math.floor((.5+v)*s)))
  patterns=templates.map(({name,angle,pts})=>({name,angle,offsets:Int32Array.from(pts.flatMap(([a,b])=>[.92,1.08].map(f=>loc(a*f)+loc(b*f)*w)))}))
  const step=Math.max(1,Math.floor(s/3)),cols=Math.ceil((w-s)/step),rows=Math.ceil((h-s)/step)
  inspect(Math.floor((w-s)/2),Math.floor((h-s)/2),s)
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)inspect(Math.min(w-s,i*step),Math.min(h-s,j*step),s)
  if(d<depth&&Math.floor(s*.64)>=18)walk(Math.floor(s*.64),d+1)
 }
 if(Math.min(w,h)>=18)walk(Math.min(w,h),0)
 return {regions,hits:best.filter(v=>v&&v.score>=40).map(({raw,...o})=>o)}
}
onmessage=e=>{try{postMessage(analyze(e.data))}catch(err){postMessage({error:err.message})}}
