// Distancia de vecinos para rareza. Preferencia estimada por regresión de núcleo sobre las revisiones.
function rankVisual({items,marks,ref,custom,scope}){
 const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return Math.max(-1,Math.min(s,1))}
 const sample=(a,n)=>a.length<=n?a:Array.from({length:n},(_,i)=>a[Math.floor(a.length*i/n)])
 const folders={},out=[]
 for(let a of items){(folders[a.g]??=[]).push(a)}
 const train=sample(items.filter(x=>marks[x.i]),256)
 for(let group of Object.values(folders)){
  if(scope>=0&&group[0].g!==scope)continue
  const pool=sample(group,128)
  for(let x of group){
   let near=[]
   if(!ref){
    for(let y of pool)if(y.i!==x.i){
     let s=dot(x.v,y.v)
     if(near.length<5||s>near[near.length-1]){near.push(s);near.sort((a,b)=>b-a);if(near.length>5)near.pop()}
    }
   }
   let base=ref?Math.max(0,dot(x.v,ref)):near.length?1-near.reduce((a,b)=>a+b,0)/near.length:0
   let num=0,den=.12
   if(custom)for(let y of train){
    if(x.i===y.i)continue
    const weight=Math.exp(9*(dot(x.v,y.v)-1))
    num+=weight*marks[y.i];den+=weight
   }
   out.push({i:x.i,base,bias:num/den})
  }
 }
 out.sort((a,b)=>a.base-b.base)
 let j=0
 for(let k=0;k<out.length;k++){
  let r=out[k];if(k&&out[k-1].base!==r.base)j=k
  r.raw=ref?r.base:out.length>1?j/(out.length-1):0
  r.score=r.raw+(.24*r.bias)
 }
 return out.sort((a,b)=>b.score-a.score||a.i-b.i)
}
onmessage=e=>postMessage({seq:e.data.seq,list:rankVisual(e.data)})
