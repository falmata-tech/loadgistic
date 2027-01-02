// Run against the isolated development preview from docs/operations/TRACKING_WIDGET.md.
// The widget, headers, viewport and browser cookies are real. Shipment responses
// and the missing-cookie case use synthetic fixtures. Nothing writes to a DB.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {expect} from '@playwright/test';

const base='http://127.0.0.1:3176',url=base+'/embed/tracking';
const token='a'.repeat(43),code='ABCD-EF23',tag='a'.repeat(64);
const scope='16000000-0000-4000-8000-000000000001',browserTag='x-loadgistic-tracking-browser-grant';
const session={
 id:scope,reference:'LGT-CA66A99D',state:'PENDING_PROVIDER',revision:1,workspaceId:null,shipmentId:null,
 route:[{placeRef:'A',label:'Bishoftu, Ethiopia',coordinate:[38.98,8.7]},{placeRef:'B',label:'Adama, Ethiopia',coordinate:[39.27,8.54]}],
 cargoSummary:'Palletized packaging supplies',pickupDate:'',deliveryDate:'',
 capabilities:{canIssueLink:false,canRevokeLink:false,canAcceptProvider:false},links:[],tracking:null
};
const root=new URL('../.local/tracking-widget/',import.meta.url);
await mkdir(root,{recursive:true});
const host=(request,response)=>{
 const path=request.url;
 const dest=path==='/outer'?'http://localhost:3178/inner':path==='/blank'?url:
  path==='/inner-deny'?'http://localhost:3179/inner':url+'#'+token;
 response.writeHead(200,{'Content-Type':'text/html'});
 response.end(`<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}iframe{width:100vw;height:100vh;border:none}</style>
 <iframe referrerpolicy="no-referrer" title="Shipment tracking"
 sandbox="allow-same-origin allow-forms allow-scripts allow-popups allow-popups-to-escape-sandbox" src="${dest}"></iframe>`);
};
const parents=[];
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 for(const port of [3177,3178,3179]){
  const server=createServer(host).listen(port,'127.0.0.1');
  await once(server,'listening');parents.push(server);
 }
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:720}});
 const page=await context.newPage();
 page.setDefaultTimeout(15000);
 let mode='normal',validReads=0,opens=0,blocked=0;
 const faults=[];
 page.on('console',message=>{if(/frame-ancestors/.test(message.text()))blocked++;});
 page.on('pageerror',error=>faults.push(error.name));
 page.on('request',request=>{
  const address=request.url(),referrer=request.headers().referer;
  if(address.includes(token)||address.includes(code)||referrer&&referrer!==base+'/')faults.push('private request metadata');
 });
 await context.route('https://tile.openstreetmap.org/**',route=>route.abort());
 await context.route(base+'/api/tracking/**',async route=>{
  const request=route.request(),headers=await request.allHeaders(),path=new URL(request.url()).pathname;
  if(request.method()==='DELETE')return route.continue();
  if(headers['x-loadgistic-tracking-widget']!=='1'||headers.referer)faults.push('unexpected headers');
  if(path==='/api/tracking/access'&&request.method()==='POST'){
   const body=request.postDataJSON();
   if(mode==='offline')return route.fulfill({status:503,json:{ok:false}});
   if(body.code!=='ABCDEF23'||body.linkToken!==token)return route.fulfill({status:401,json:{ok:false}});
   const issue={[browserTag]:tag};
   if(mode==='normal')issue['set-cookie']='__Host-lg_tracking_widget=synthetic; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=300';
   return route.fulfill({headers:issue,json:{ok:true,data:{id:scope,expiresAt:new Date(Date.now()+280000).toISOString()}}});
  }
  if(mode==='revoked'||headers[browserTag]!==tag||!headers.cookie?.includes('__Host-lg_tracking_widget=synthetic'))
   return route.fulfill({status:401,json:{ok:false}});
  if(path==='/api/tracking/activity'&&request.postDataJSON().action==='GUEST_OPEN'){
   opens++;return route.fulfill({json:{ok:true}});
  }
  if(path!=='/api/tracking/sessions/'+scope)faults.push('unexpected request');
  validReads++;
  return route.fulfill({json:{ok:true,data:session}});
 });
 const input=frame=>frame.getByLabel('Tracking code');
 const submit=async frame=>{
  await input(frame).fill(code);await frame.getByRole('button',{name:'Open tracking'}).click();
 };
 const shot=async name=>{
  const widget=page.frames().find(frame=>frame.url()===url);
  assert.ok(widget);assert.ok(await widget.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.screenshot({path:new URL(name+'.png',root).pathname});
 };
 const frame=page.frameLocator('iframe');
 await page.goto('http://localhost:3177/blank',{waitUntil:'domcontentloaded',timeout:60000});
 await input(frame).waitFor({timeout:60000});
 // Exercise the real server's same-origin check before using synthetic reads.
 const guard=await page.frames().find(f=>f.url()===url).evaluate(async()=>{
  const response=await fetch('/api/tracking/access',{method:'DELETE',headers:{
   'x-loadgistic-tracking-widget':'1','x-loadgistic-tracking-browser-grant':'stale'
  }});
  return {status:response.status,body:await response.json()};
 });
 assert.deepEqual(guard,{status:200,body:{ok:true,data:{cleared:false}}});
 await shot('entry');
 await frame.getByLabel('Tracking ID').fill(token);
 await input(frame).fill('1111-2222');
 await frame.getByRole('button',{name:'Open tracking'}).click();
 await frame.getByText('This tracking ID or code is unavailable.',{exact:false}).waitFor();
 assert.equal(validReads,0);
 mode='offline';await submit(frame);
 await frame.getByText('Network is temporarily unavailable. Try again.').waitFor();
 assert.equal(validReads,0);assert.equal(opens,0);
 assert.equal(await input(frame).inputValue(),code);
 mode='normal';
 await frame.getByRole('button',{name:'Open tracking'}).click();
 await frame.getByText(session.reference).waitFor();
 await expect.poll(()=>opens).toBe(1);
 assert.ok(validReads>=1);const confirmed=validReads;
 await shot('status');
 mode='revoked';
 await frame.getByRole('button',{name:'Refresh updates'}).click();
 await frame.getByRole('button',{name:'Enter code again'}).waitFor();
 assert.equal(await frame.getByText(session.reference).count(),0);
 await context.clearCookies();
 mode='blocked';
 await page.setViewportSize({width:320,height:640});
 await page.goto('http://localhost:3177/outer',{waitUntil:'domcontentloaded'});
 const nested=frame.frameLocator('iframe');
 await input(nested).waitFor();
 assert.equal(await nested.getByLabel('Tracking ID').count(),0);
 await shot('nested');
 await submit(nested);
 await nested.getByText('Could not open tracking here.',{exact:false}).waitFor();
 await shot('missing-cookie');
 assert.equal(validReads,confirmed);assert.equal(opens,1);
 const popup=context.waitForEvent('page');
 await nested.getByRole('link',{name:'Open in Loadgistic'}).click();
 const standalone=await popup;
 await input(standalone).waitFor();
 assert.equal(await standalone.getByLabel('Tracking ID').count(),0);
 assert.equal(await input(standalone).inputValue(),'');
 assert.equal(await standalone.evaluate(()=>window.opener===null),true);
 await standalone.close();
 for(const outer of ['http://localhost:3179/outer','http://localhost:3177/inner-deny','http://localhost:3179/direct']){
  const before=blocked;
  await page.goto(outer);await expect.poll(()=>blocked).toBeGreaterThan(before);
  assert.ok(!page.frames().some(frame=>frame.url().startsWith(url)));
 }
 assert.deepEqual(faults,[]);
 console.log('Tracking widget passed with one recorded visit and three denied ancestor combinations.');
}finally{
 await browser.close();
 for(const parent of parents)parent.close();
}
