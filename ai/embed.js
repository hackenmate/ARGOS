importScripts('tf.min.js')
let model
async function encode(bitmap){
 if(!model){
  await tf.setBackend('cpu');await tf.ready()
  const base=await tf.loadLayersModel(new URL('mobile.json',self.location.href).href)
  model=tf.model({inputs:base.inputs,outputs:base.getLayer('global_average_pooling2d_1').output})
 }
 const c=new OffscreenCanvas(224,224),ctx=c.getContext('2d')
 ctx.fillStyle='#000';ctx.fillRect(0,0,224,224);ctx.drawImage(bitmap,0,0,224,224);bitmap.close()
 return tf.tidy(()=>{
  const rgb=tf.browser.fromPixels(ctx.getImageData(0,0,224,224)).toFloat().div(127.5).sub(1)
  const v=model.predict(rgb.expandDims(0)).flatten()
  const small=tf.avgPool(rgb,56,56,'valid').flatten()
  const norm=t=>t.div(tf.maximum(tf.norm(t),1e-6))
  return Array.from(norm(tf.concat([norm(v),norm(small).mul(.43)])).dataSync(),x=>Math.round(x*100000)/100000)
 })
}
let chain=Promise.resolve()
onmessage=({data:{id,bitmap}})=>{chain=chain.then(async()=>{try{postMessage({id,v:await encode(bitmap)})}catch(e){postMessage({id,error:e.message})}})}
