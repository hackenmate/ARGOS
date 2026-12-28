// Worker. Coordinates are pixel edges in the source, never inferred planetary footprints.
function measure(frames,w,h,x0,y0,x1,y1){
 let valid=0,count=0,total=0
 const temporal=frames.length>1
 for(let y=y0+1;y<y1-1;y++)for(let x=x0+1;x<x1-1;x++){
  const i=(y*w+x)*4
  if(!temporal){
   const a=frames[0]
   total+=Math.abs(4*a[i+1]-a[i-3]-a[i+5]-a[i+1-4*w]-a[i+1+4*w])/4
   valid++;continue
  }
  if(frames.length===4&&frames.some(f=>f[i-4]+f[i-3]+f[i-2]<42||f[i+4]+f[i+5]+f[i+6]<42||f[i]+f[i+1]+f[i+2]<42||Math.min(f[i],f[i+1],f[i+2])>165))continue
  valid++
  let d=0,e=0,dot=0
  for(let c=i;c<i+3;c++){
   let a=0,b=0
   for(const j of [c,c-4,c+4,c-w*4,c+w*4]){
    a+=frames[1][j]-frames[0][j]
    if(frames.length===4)b+=frames[3][j]-frames[2][j]
   }
   d+=a*a;e+=b*b;dot+=a*b
  }
  if(d>120000&&(frames.length===2||e>120000&&dot>0))count++
 }
 const coverage=valid/((x1-x0-2)*(y1-y0-2))
 return {coverage,value:coverage<.20?null:(temporal?100*count:total)/valid}
}
onmessage=({data:{frames,w,h,n,m}})=>{
 const cells=[]
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  const x=Math.floor(w*i/n),y=Math.floor(h*j/m),right=Math.floor(w*(i+1)/n),bottom=Math.floor(h*(j+1)/m)
  cells.push({i,j,x,y,right,bottom,...measure(frames,w,h,x,y,right,bottom)})
  if(i===n-1)postMessage({progress:(j+1)/m})
 }
 if(frames.length===1){
  // Compare texture with the median of nearby cells, wrapping longitude.
  for(const c of cells){
   const neighbors=[]
   for(let j=Math.max(0,c.j-2);j<=Math.min(m-1,c.j+2);j++)for(let i=-2;i<=2;i++)
    if(j!==c.j||i)neighbors.push(cells[j*n+(c.i+i+n)%n].value)
   neighbors.sort((a,b)=>a-b)
   c.value=Math.abs(c.value-neighbors[Math.floor(neighbors.length/2)])
  }
 }
 postMessage({cells})
}
