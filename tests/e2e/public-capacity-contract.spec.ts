import {test,expect} from './browser-test';
import type {APIRequestContext} from 'playwright-core';

test('guest Dispatch search counts only vehicles on the same map across all cursor pages and groups',async({request})=>{
 test.setTimeout(90_000);
 for(const group of ['','express','freight','depot']){
  const params=new URLSearchParams(group?{exampleGroup:group}:{});
  const profiles=await request.get('/api/capacity-search?'+params);
  expect(profiles.ok()).toBe(true);
  const result=await profiles.json();
  expect(result.hasMore).toBe(false);
  const counts=new Map<string,number>();
  const cursors=new Set<string>();
  for(;;){
   const response=await request.get('/api/public/capacity?'+params);
   expect(response.ok()).toBe(true);
   const page=await response.json();
   for(const item of page.items){
    expect(item.account_is_demo).toBe(true);
    counts.set(item.provider_handle,(counts.get(item.provider_handle)||0)+1);
   }
   if(!page.hasMore)break;
   expect(page.nextCursor).toBeTruthy();
   expect(cursors.has(page.nextCursor)).toBe(false);
   cursors.add(page.nextCursor);
   params.set('cursor',page.nextCursor);
  }
  expect(counts.size).toBeGreaterThan(0);
  expect(result.total).toBe(counts.size);
  expect(result.items).toHaveLength(counts.size);
  for(const profile of result.items){
   expect(profile.example).toBe(true);
   expect(profile.matching_trucks).toBe(counts.get(profile.handle));
   counts.delete(profile.handle);
  }
  expect(counts.size).toBe(0);
  if(!group){
   const mobile=await request.get('/api/mobile/public/discovery');
   expect(mobile.ok()).toBe(true);
   const summary=await mobile.json();
   expect(summary.items.map((p:{handle:string})=>p.handle)).toEqual(result.items.map((p:{handle:string})=>p.handle));
  }
 }
});

test('retired overview input cannot switch public profile search to legacy aggregation',async({request}:{request:APIRequestContext})=>{
 const discovery=await request.get('/api/capacity-search');expect(discovery.status()).toBe(200);
 const profiles=await discovery.json();const company=profiles.items.find((item:{kind:string})=>item.kind==='COMPANY');expect(company).toBeTruthy();
 const query=new URLSearchParams({q:company.title,provider:company.handle,viewport:'30,3,49,15'});
 const response=await request.get('/api/public/capacity?'+query);expect(response.status()).toBe(200);const baseline=await response.json();expect(baseline.items.length).toBeGreaterThan(0);
 query.set('overview','1');const legacy=await request.get('/api/public/capacity?'+query);expect(legacy.status()).toBe(200);const result=await legacy.json();
 expect(result.items.map((item:{id:string})=>item.id)).toEqual(baseline.items.map((item:{id:string})=>item.id));
 expect(result.items.every((item:{provider_handle:string;status:string})=>item.provider_handle===company.handle&&['EMPTY','PARTIAL'].includes(item.status))).toBe(true);
 expect(result.clusters).toBeUndefined();expect(result.hasMore).toBe(baseline.hasMore);expect(result.nextCursor).toBe(baseline.nextCursor);
});
