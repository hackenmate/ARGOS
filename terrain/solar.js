'use strict'
// East is +x, south is +y. Solar azimuth clockwise from grid north.
function decode(t){
 const bytes=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0))
 const data=new DataView(bytes(t.grid).buffer)
 t.z=Float32Array.from({length:65536},(_,i)=>t.base+t.unit*data.getUint16(i*2,true))
 if(t.image)t.obs=bytes(t.image)
 return t
}
function illuminate({z,dx,dy},az,el,n=256){
 const rad=Math.PI/180,ex=Math.sin(az*rad),ey=-Math.cos(az*rad)
 const se=Math.sin(el*rad),ce=Math.cos(el*rad)
 const step=Math.min(dx,dy),sx=step*ex/dx,sy=step*ey/dy,rise=step*Math.tan(el*rad)
 const light=new Float32Array(z.length),shadow=new Uint8Array(z.length)
 let max=-Infinity,count=0
 for(const h of z)max=Math.max(h,max)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x
  const gx=(z[x===n-1?i:i+1]-z[x?i-1:i])/(x&&x<n-1?2*dx:dx)
  const gy=(z[y===n-1?i:i+n]-z[y?i-n:i])/(y&&y<n-1?2*dy:dy)
  let v=(se-ce*(ex*gx+ey*gy))/Math.sqrt(1+gx*gx+gy*gy)
  if(v>0)for(let k=1;k<=2*n&&z[i]+rise*k<max;k++){
   const u=x+k*sx,w=y+k*sy
   if(u<0||w<0||u>=n-1||w>=n-1)break
   const a=u|0,b=w|0,j=b*n+a,f=u-a,g=w-b
   const height=(1-g)*(z[j]*(1-f)+z[j+1]*f)+g*(z[j+n]*(1-f)+z[j+n+1]*f)
   if(height>z[i]+rise*k+.001){v=0;shadow[i]=2;break}
  }
  if(v<=0){shadow[i]||=1;count++}
  light[i]=Math.max(v,0)
 }
 return {light,shadow,count}
}
// Local correlation requires dark features in both layers. Weak or uniform
// shading cannot justify excluding an observation.
function assess(obs,model){
 const cells=[]
 for(let y=0;y<256;y+=16)for(let x=0;x<256;x+=16){
  let a=0,b=0,aa=0,bb=0,ab=0,dark=0,match=0,cast=0
  for(let k=0;k<256;k++){
   const i=(y+(k>>4))*256+x+(k%16),u=obs[i],v=model.light[i]
   a+=u;b+=v;aa+=u*u;bb+=v*v;ab+=u*v
  }
  const sd=Math.sqrt(Math.max(0,aa/256-(a/256)**2)),sl=Math.sqrt(Math.max(0,bb/256-(b/256)**2))
  const r=sd*sl>1e-6?(ab/256-a*b/65536)/(sd*sl):0
  for(let k=0;k<256;k++){
   const i=(y+(k>>4))*256+x+(k%16)
   if(obs[i]<a/256-Math.max(6,sd)){
    dark++
    if(model.light[i]<b/256-.65*sl){match++;if(model.shadow[i])cast++}
   }
  }
  const candidate=dark>=8&&sd>=5
  const explained=candidate&&sl>=.025&&r>=.65&&match/dark>=.65
  cells.push({x,y,r,sd,sl,dark,match,cast,candidate,explained})
 }
 return cells
}
if(typeof module!=='undefined')module.exports={decode,illuminate,assess}
else if(typeof document==='undefined')self.onmessage=({data:{seq,t,az,el}})=>{
 const m=illuminate(t,az,el)
 postMessage({seq,...m,cells:t.obs?assess(t.obs,m):[]})
}
