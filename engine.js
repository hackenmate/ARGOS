// Detector de candidatos sin modelos externos. Las coordenadas se devuelven en píxeles de análisis.
function analyze({rgba,w,h,depth}){
 const n=w*h,L=new Float32Array(n),key=new Uint16Array(n),freq=new Uint32Array(512),sat=new Float32Array(n)
 for(let i=0;i<n;i++){
  const r=rgba[i*4],g=rgba[i*4+1],b=rgba[i*4+2]
  L[i]=.299*r+.587*g+.114*b
  sat[i]=Math.max(r,g,b)-Math.min(r,g,b)
  key[i]=(r>>5)*64+(g>>5)*8+(b>>5);freq[key[i]]++
 }
 // Integral de luminancia para contrastar pares de ojos, nariz y boca con su contorno.
 const W=w+1,S=new Float64Array(W*(h+1))
 for(let y=0;y<h;y++){let sum=0;for(let x=0;x<w;x++){sum+=L[y*w+x];S[(y+1)*W+x+1]=S[y*W+x+1]+sum}}
 function avg(x,y,a,b){let p=y*W+x;return (S[p+b*W+a]-S[p+a]-S[p+b*W]+S[p])/(a*b)}
 const best=[null,null,null],hist=new Uint32Array(512)
 let regions=0
 function keep(k,v,t,x,y,s,extra){if(v>0&&(!best[k]||v>best[k].raw))best[k]={k,t,x,y,s,raw:v,score:Math.min(99,Math.round(v)),extra}}
 function inspect(x,y,s){
  regions++
  let a=Math.max(1,Math.floor(s/22)),m=0,c=0,ss=0,rare=0,tone=0
  hist.fill(0)
  for(let j=y;j<y+s;j+=a)for(let i=x;i<x+s;i+=a){
   const p=j*w+i,v=L[p],b=key[p];m+=v;ss+=v*v;c++
   if(sat[p]>48&&freq[b]<n*.05){
    let ct=++hist[b],value=ct*Math.log2(n/freq[b])*Math.min(1,sat[p]/105)
    if(value>rare){rare=value;tone=p}
   }
  }
  let sd=Math.sqrt(Math.max(0,ss/c-(m/c)**2))
  if(rare&&hist[key[tone]]>=c*.035){
   const rgb=Array.from(rgba.subarray(4*tone,4*tone+3)),hex='#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('')
   keep(1,Math.min(97,Math.sqrt(rare/c)*83),'Color inusual',x,y,s,hex+' · '+(100*freq[key[tone]]/n).toFixed(2)+' % de la imagen en ese intervalo RGB')
  }
  if(sd<9)return
  function part(i,j,u,v){return avg(x+Math.floor(s*i),y+Math.floor(s*j),Math.max(1,Math.floor(s*u)),Math.max(1,Math.floor(s*v)))}
  let le=part(.16,.26,.21,.14),re=part(.63,.26,.21,.14),nose=part(.43,.35,.14,.26),mouth=part(.32,.68,.36,.12)
  let lc=(part(.16,.1,.21,.13)+part(.16,.46,.21,.13))/2-le,rc=(part(.63,.1,.21,.13)+part(.63,.46,.21,.13))/2-re
  let mc=(part(.32,.54,.36,.1)+part(.32,.82,.36,.12))/2-mouth
  if(Math.min(lc,rc,mc)>6&&nose>(le+re)/2+4){
   let dif=0
   for(let j=0;j<8;j++)for(let i=0;i<4;i++)dif+=Math.abs(part(i/8,j/8,.12,.12)-part((7-i)/8,j/8,.12,.12))
   let v=(Math.min(lc,rc)*.6+mc*.4)/sd
   keep(2,43+40*v-17*dif/(32*sd)-10*Math.abs(le-re)/sd,'Pareidolia',x,y,s,'Dos zonas oscuras, centro claro y posible boca · simetría bilateral')
  }
  // Muestreo del contraste perpendicular al perímetro, por sectores. Evita puntuar un borde aislado.
  for(let shape=0;shape<5;shape++){
   let signed=0,hit=0,total=0,parts=0
   const sides=[8,4,3,8,8][shape]
   for(let j=0;j<sides;j++){
    let segment=0
    for(let i=0;i<6;i++){
     let u=(i+.5)/6,dx,dy
     if(!shape||shape>=3){let angle=2*Math.PI*(j+u)/8,r=shape===3?.45:shape===4?.475:.4;dx=r*Math.cos(angle);dy=r*Math.sin(angle)}
     else if(shape===1){dx=[u-.5,.5,.5-u,-.5][j]*.8;dy=[-.5,u-.5,.5,.5-u][j]*.8}
     else {dx=[u*.4,.4-.8*u,-.4+.4*u][j];dy=[-.4+.75*u,.35,.35-.75*u][j]}
     const at=f=>L[(y+Math.min(s-1,Math.max(0,Math.floor((.5+dy*f)*s))))*w+x+Math.min(s-1,Math.max(0,Math.floor((.5+dx*f)*s)))]
     let d=at(.92)-at(1.08)
     if(Math.abs(d)>Math.max(15,sd*.62)){segment++;hit++;signed+=Math.sign(d)}
     total++
    }
    if(segment>=3)parts++
   }
   if(parts===sides&&hit>=.54*total)keep(0,(hit*.72+Math.abs(signed)*.28)*100/total,['Círculo','Cuadrilátero','Triángulo','Círculo','Círculo'][shape],x,y,s,'Contraste en '+hit+' de '+total+' puntos del contorno')
  }
 }
 // Escalas recursivas con ventanas que cruzan las fronteras de regiones vecinas.
 function walk(s,d){
  const step=Math.max(1,Math.floor(s/3)),cols=Math.ceil((w-s)/step),rows=Math.ceil((h-s)/step)
  inspect(Math.floor((w-s)/2),Math.floor((h-s)/2),s)
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++)inspect(Math.min(w-s,i*step),Math.min(h-s,j*step),s)
  if(d<depth&&Math.floor(s*.64)>=18)walk(Math.floor(s*.64),d+1)
 }
 if(Math.min(w,h)>=18)walk(Math.min(w,h),0)
 return {regions,hits:best.filter(v=>v&&v.score>=40).map(({raw,...o})=>o)}
}
onmessage=e=>{try{postMessage(analyze(e.data))}catch(err){postMessage({error:err.message})}}
