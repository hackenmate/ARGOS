// Orthographic terrain mesh. The depth buffer also records the selected DEM cell.
function terrainView(canvas,t,light,yaw,pitch,boost,zoom,id){
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height
 const image=ctx.createImageData(w,h),buf=image.data
 const depth=new Float32Array(w*h).fill(-Infinity),hits=new Int32Array(w*h).fill(-1)
 const X=new Float32Array(65536),Y=X.slice(),Z=X.slice(),C=new Float32Array(65536*3)
 const co=Math.cos(yaw),si=Math.sin(yaw),up=Math.sin(pitch),front=Math.cos(pitch)
 const size=1
 const palettes={moon:[[60,75,99],[219,229,240]],mars:[[132,65,49],[255,201,134]],earth:[[33,104,111],[240,224,187]]}
 const [base,peak]=palettes[id]
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity
 const mean=light.reduce((a,b)=>a+b,0)/light.length
 for(let i=0;i<t.z.length;i++){
  const x=(i%256-127.5)*t.dx/t.dy,y=(Math.floor(i/256)-127.5)
  const v=si*x+co*y,r=(t.z[i]-t.mid)*boost/t.dy
  X[i]=w/2+(co*x-si*y)*size
  Y[i]=h*.51+(v*up-r*front)*size
  Z[i]=v*front+r*up
  minX=Math.min(minX,X[i]);maxX=Math.max(maxX,X[i]);minY=Math.min(minY,Y[i]);maxY=Math.max(maxY,Y[i])
  const q=(t.z[i]-t.lo)/(t.hi-t.lo)
  const f=.18+.91*Math.sqrt(Math.max(0,light[i]+(light[i]-mean)*(id==="earth"?0:1.6)))
  for(let j=0;j<3;j++)C[i*3+j]=(peak[j]*q+base[j]*(1-q))*f
 }
 const fit=.91*Math.min(w/(maxX-minX),h/(maxY-minY))*zoom
 for(let i=0;i<X.length;i++){
  X[i]=w/2+(X[i]-(minX+maxX)/2)*fit
  Y[i]=h/2+(Y[i]-(minY+maxY)/2)*fit
 }
 function triangle(a,b,c){
  const ax=X[a],ay=Y[a],ux=X[b]-ax,uy=Y[b]-ay,vx=X[c]-ax,vy=Y[c]-ay
  const det=ux*vy-uy*vx
  if(Math.abs(det)<1e-5)return
  const x0=Math.max(0,Math.ceil(Math.min(ax,X[b],X[c]))),x1=Math.min(w-1,Math.floor(Math.max(ax,X[b],X[c])))
  const y0=Math.max(0,Math.ceil(Math.min(ay,Y[b],Y[c]))),y1=Math.min(h-1,Math.floor(Math.max(ay,Y[b],Y[c])))
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const j=((x-ax)*vy-(y-ay)*vx)/det,k=(ux*(y-ay)-uy*(x-ax))/det,i=1-j-k
   if(i<-.0001||j<-.0001||k<-.0001)continue
   const p=y*w+x,z=Z[a]*i+Z[b]*j+Z[c]*k
   if(z<=depth[p])continue
   depth[p]=z;hits[p]=i>j&&i>k?a:j>k?b:c
   for(let l=0;l<3;l++)buf[p*4+l]=C[a*3+l]*i+C[b*3+l]*j+C[c*3+l]*k
   buf[p*4+3]=255
  }
 }
 for(let y=0;y<255;y++)for(let x=0;x<255;x++){
  const i=y*256+x
  triangle(i,i+1,i+256);triangle(i+257,i+256,i+1)
 }
 ctx.putImageData(image,0,0)
 return hits
}
