const base='http://127.0.0.1:3011';
const routes=[
  '/category/glass-bangles?cpu_probe=1',
  '/category/metal-bangles?cpu_probe=1',
  '/category/stainless-steel-bangles?cpu_probe=1',
  '/product/avxPhvhmgJ9BxOXQsYwF?cpu_probe=1',
];
(async()=>{
  for(const route of routes){
    const start=Date.now();
    try{
      const r=await fetch(base+route,{headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(25000)});
      const body=await r.text();
      console.log('PROBE '+JSON.stringify({route,status:r.status,ms:Date.now()-start,bytes:Buffer.byteLength(body),ray:r.headers.get('cf-ray'),cache:r.headers.get('cf-cache-status'),body:r.status>=500?body.slice(0,300):undefined}));
    }catch(e){console.log('PROBE_ERR '+route+' '+e.name+': '+e.message)}
  }
})().catch(console.error);
