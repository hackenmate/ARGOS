// Los rectángulos se expresan en píxeles, con origen en la esquina superior izquierda.
function regions(a,k,mask=null){
 const {width:w,height:h,data:d}=a,N=w*h
 let parent=Int32Array.from({length:N},(_,i)=>i),size=new Int32Array(N).fill(1),last=new Float32Array(N)
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 function join(i,j,c){
  i=root(i);j=root(j);if(i===j)return
  if(!mask&&(c>last[i]+k/size[i]||c>last[j]+k/size[j]))return
  if(size[i]<size[j])[i,j]=[j,i]
  parent[j]=i;size[i]+=size[j];last[i]=c
 }
 if(mask){
  for(let i=0;i<N;i++)if(mask[i]){
   if(i%w&&mask[i-1])join(i,i-1,0)
   if(i>=w&&mask[i-w])join(i,i-w,0)
  }
 }else{
  const buckets=Array.from({length:256},()=>[])
  function edge(i,j,dir){
   let p=i*4,q=j*4
   const c=Math.max(Math.abs(d[p]-d[q]),Math.abs(d[p+1]-d[q+1]),Math.abs(d[p+2]-d[q+2]))
   buckets[c].push(2*i+dir)
  }
  for(let i=0;i<N;i++){if(i%w)edge(i,i-1,0);if(i>=w)edge(i,i-w,1)}
  buckets.forEach((es,c)=>{for(let code of es){let i=code>>1;join(i,i-(code%2?w:1),c)}})
 }
 const boxes=new Map(),min=Math.max(12,Math.round(N*.0006))
 for(let i=0;i<N;i++){
  if(mask&&!mask[i])continue
  let j=root(i);if(size[j]<min||(!mask&&size[j]>N*.78))continue
  let x=i%w,y=Math.floor(i/w)
  if(!boxes.has(j))boxes.set(j,{id:j,x,y,r:x,b:y,n:size[j],sx:0,sy:0})
  let b=boxes.get(j);b.x=Math.min(x,b.x);b.y=Math.min(y,b.y);b.r=Math.max(x,b.r);b.b=Math.max(y,b.b);b.sx+=x;b.sy+=y
 }
 let items=Array.from(boxes.values()).sort((a,b)=>b.n-a.n).slice(0,60)
 let labels=new Uint8Array(N),ids=new Map()
 items.forEach((b,i)=>{b.w=b.r-b.x+1;b.h=b.b-b.y+1;b.cx=b.sx/b.n;b.cy=b.sy/b.n;ids.set(b.id,i+1)})
 for(let i=0;i<N;i++)if(!mask||mask[i])labels[i]=ids.get(root(i))||0
 return {items,labels}
}
function change(a,b,t){
 if(a.width!==b.width||a.height!==b.height)throw Error('Se requieren dos cuadrículas iguales.')
 const {width:w,height:h}=a,mask=new Uint8Array(w*h)
 let count=0
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  let i=y*w+x,sum=0
  for(let ch=0;ch<3;ch++){
   let diff=0
   for(let j of [i,i-1,i+1,i-w,i+w])diff+=a.data[4*j+ch]-b.data[4*j+ch]
   sum+=diff*diff
  }
  if(sum>t*t*75){mask[i]=1;count++}
 }
 return {...regions(a,0,mask),mask,count,valid:(w-2)*(h-2)}
}
function match(a,b,box){
 const samples=14,len=samples*samples*3
 function descriptor(src,r,out){
  let sum=0,p=0
  for(let y=0;y<samples;y++)for(let x=0;x<samples;x++){
   let j=(Math.floor(r.y+(y+.5)*r.h/samples)*src.width+Math.floor(r.x+(x+.5)*r.w/samples))*4
   for(let c=0;c<3;c++){out[p++]=src.data[j+c];sum+=out[p-1]}
  }
  return sum/len
 }
 let ref=new Float32Array(len),v=new Float32Array(len),m=descriptor(a,box,ref)
 function score(r){
  let n=descriptor(b,r,v),diff=0
  for(let i=0;i<len;i++){let d=ref[i]-v[i]-.7*(m-n);diff+=d*d}
  return 100*Math.exp(-Math.sqrt(diff/len)/60)
 }
 const out=[]
 function test(x,y,w,h){let r={x,y,w,h,cx:x+(w-1)/2,cy:y+(h-1)/2};r.score=score(r);return r}
 for(let f of [.5,.75,1,1.25,1.5,2]){
  let w=Math.round(box.w*f),h=Math.round(box.h*f)
  if(w>b.width||h>b.height||Math.min(w,h)<5)continue
  let step=Math.max(3,Math.round(Math.min(w,h)/7)),top=[]
  for(let y=0;y<=b.height-h+step-1;y+=step)for(let x=0;x<=b.width-w+step-1;x+=step){
   let r=test(Math.min(x,b.width-w),Math.min(y,b.height-h),w,h)
   if(top.length<10||r.score>top[9].score){top.push(r);top.sort((u,v)=>v.score-u.score);top.length=Math.min(top.length,10)}
  }
  for(let best of top){
   for(let d=Math.ceil(step/2);d>=1;d=Math.floor(d/2)){
    let r=best
    for(let y=r.y-d;y<=r.y+d;y+=d)for(let x=r.x-d;x<=r.x+d;x+=d)
     if(x>=0&&y>=0&&x+w<=b.width&&y+h<=b.height){let c=test(x,y,w,h);if(c.score>best.score)best=c}
   }
   out.push(best)
  }
 }
 let items=[]
 for(let r of out.sort((u,v)=>v.score-u.score)){
  if(items.every(s=>Math.abs(s.cx-r.cx)>(s.w+r.w)/4||Math.abs(s.cy-r.cy)>(s.h+r.h)/4))items.push(r)
  if(items.length===12)break
 }
 return {items}
}
onmessage=({data:{mode,a,b,t,box}})=>{try{postMessage(mode==='seg'?regions(a,t):mode==='time'?change(a,b,t):match(a,b,box))}catch(e){postMessage({error:e.message})}}
