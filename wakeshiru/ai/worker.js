import * as ort from './ort.wasm.min.mjs'
ort.env.wasm.numThreads=1
ort.env.wasm.proxy=false
ort.env.wasm.wasmPaths=new URL('./',self.location.href).href
let session,names,labels
async function load(){
 const runtime=await join("runtime",11210254,4);
 const model=await join("model",89117001,30);
 const files=await Promise.all(['names.json','labels.bin'].map(async url=>{
  const r=await fetch(url,{credentials:'same-origin'})
  if(!r.ok)throw Error('asset failure')
  return url.endsWith('json')?r.json():r.arrayBuffer()
 }))
 ort.env.wasm.wasmBinary=runtime
 names=files[0];labels=new Float32Array(files[1])
 if(labels.length!==names.length*512)throw Error('label count')
 session=await ort.InferenceSession.create(model,{executionProviders:['wasm']})
}
async function predict(rgba,containers){
 const N=224*224, pixels=new Float32Array(3*N)
 const mean=[0.48145466,0.4578275,0.40821073],std=[0.26862954,0.26130258,0.27577711]
 for(let i=0;i<N;i++)for(let j=0;j<3;j++)pixels[j*N+i]=(rgba[i*4+j]/255-mean[j])/std[j]
 const out=await session.run({pixel_values:new ort.Tensor('float32',pixels,[1,3,224,224])})
 const f=out.image_embeds.data, norm=Math.hypot(...f)
 const scores=new Map()
 names.forEach((name,i)=>{
  let dot=0
  for(let j=0;j<512;j++)dot+=f[j]*labels[i*512+j]
  scores.set(name,Math.max(scores.get(name)??-1,dot/norm))
 })
 
 return [...scores].sort((a,b)=>b[1]-a[1])
}
self.onmessage=async({data})=>{
 try{
  if(!session){await load();postMessage({ready:true})}
  if(data.pixels)postMessage({scores:await predict(data.pixels,data.containers)})
 }catch(e){console.error(e.message);postMessage({failed:true})}
}

async function join(key,size,n){
 const bytes=new Uint8Array(size)
 for(let i=0;i<n;i+=4)await Promise.all(Array.from({length:Math.min(4,n-i)},async(_,j)=>{
 const r=await fetch(key+(i+j)+'.bin')
 if(!r.ok)throw Error('model unavailable')
 bytes.set(new Uint8Array(await r.arrayBuffer()),(i+j)*3000000)
 }))
 return bytes
}
