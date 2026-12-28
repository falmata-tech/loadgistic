// Browser interaction and SQL timing have separate checks. This measures
// response headers, body and page size on the development server only.
import {performance} from 'node:perf_hooks';

const local='http://127.0.0.1:3100';
// A cold Next development server may spend an entire request budget
// compiling a page's dependencies. Compile just the protected handlers
// in sequence, without signing in or reading any records.
const workspace='/api/business-workspaces/00000000-0000-4000-8000-000000000000';
const protectedReads=[
  '/api/mobile/capacity/trip-plan',
  '/api/capacity/cargo-space-photos',
  '/api/tracking/sessions',
  workspace+'/documents?view=summary',
  workspace+'/public-profile?structured=1',
  workspace+'/network-visibility',
];
async function warmHandlers(){
  for(const path of protectedReads){
    const start=performance.now();
    const response=await fetch(local+path,{
      redirect:'error',signal:AbortSignal.timeout(75000),cache:'no-store',
    });
    await response.body?.cancel();
    if(![401,403].includes(response.status))throw Error('Unexpected anonymous response for '+path+' HTTP '+response.status);
    console.log(JSON.stringify({path,status:response.status,headersMs:Math.round(performance.now()-start)}));
  }
}
const entries=[
  ['Sign in','/login'],
  ['Sign up','/signup?audience=BUSINESS'],
  ['Manage fleet','/for-transporters'],
  ['Partners','/?view=partners'],
  ['About','/about'],
];
const endpoints=[
  ['Discovery','/?view=directory'],
  ['Dispatch','/?view=private'],
  ['Transporters','/api/public/transporter-directory'],
  ['Vehicle space','/api/public/capacity?exampleLocations=1'],
  ...(process.argv.includes('--entry')?entries:[]),
];
async function sample([name,path],pass){
  const start=performance.now();
  const response=await fetch(local+path,{
    redirect:'error',signal:AbortSignal.timeout(75000),cache:'no-store',
  });
  const headersMs=Math.round(performance.now()-start);
  const body=await response.text();
  const totalMs=Math.round(performance.now()-start);
  if(!response.ok)throw Error('HTTP '+response.status);
  const json=path.startsWith('/api/');
  if(!(response.headers.get('content-type')||'').includes(json?'application/json':'text/html')){
    throw Error('Unexpected response format');
  }
  const result=json?JSON.parse(body):null;
  if(json&&!Array.isArray(result?.items))throw Error('Missing results');
  return {name,pass,headersMs,totalMs,bytes:Buffer.byteLength(body),firstPageRows:result?.items?.length??null};
}
if(process.argv.includes('--warm-handlers')){
  await warmHandlers();
}else for(const endpoint of endpoints){
  for(const pass of ['initial','repeat']){
    try{console.log(JSON.stringify(await sample(endpoint,pass)));}
    catch(error){
      process.exitCode=1;
      console.error(endpoint[0],pass,error.name,error.message);
    }
  }
}
