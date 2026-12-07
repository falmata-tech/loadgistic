import test from 'node:test';
import assert from 'node:assert/strict';
import {businessDocumentTypes,businessDocumentLabel,businessDocumentReview,businessVerificationReview} from '../src/lib/business-directory/client-contract.js';
const today='2026-12-06';
const view=()=>({documents:businessDocumentTypes.map(type=>({type,verified:false,expired:false,reviewedAt:null,expiresOn:null})),requests:[]});
const request=(type,status='PENDING',extra={})=>({type,status,stale:false,expiresOn:null,submittedAt:'2026-12-06T08:00:00Z',...extra});
test('business activation requires each current reviewed document and no single badge grants activation',()=>{
 for(const type of businessDocumentTypes){const data=view();data.documents.find(row=>row.type===type).verified=true;const result=businessVerificationReview(data,today);assert.equal(result.approved,false);assert.deepEqual(result.requirements.map(row=>row.type),businessDocumentTypes);assert.equal(result.requirements.filter(row=>row.label==='Approved').length,1);}
 const data=view();for(const badge of data.documents)badge.verified=true;assert.equal(businessVerificationReview(data,today).approved,true);
 for(const type of businessDocumentTypes){const expired=structuredClone(data);expired.documents.find(row=>row.type===type).expiresOn='2026-12-05';assert.equal(businessVerificationReview(expired,today).approved,false);assert.equal(businessDocumentReview(expired,type,today).label,'Expired');}
});
test('each business requirement preserves pending, rejected, information-requested, expired and stale states',()=>{
 for(const type of businessDocumentTypes){
  const data=view();data.requests=[request(type)];assert.equal(businessDocumentReview(data,type,today).label,'Awaiting review');
  data.requests=[request(type,'MORE_INFO')];assert.equal(businessDocumentReview(data,type,today).label,'More information requested');
  data.requests=[request(type,'REJECTED')];assert.equal(businessDocumentReview(data,type,today).label,'Not approved');
  data.requests=[request(type,'APPROVED',{stale:true})];assert.equal(businessDocumentReview(data,type,today).label,'Account details changed');
  data.requests=[request(type,'APPROVED',{expiresOn:'2026-12-05'})];assert.equal(businessDocumentReview(data,type,today).label,'Expired');
  data.requests=[request(type,'APPROVED')];assert.equal(businessDocumentReview(data,type,today).label,'Required','only authoritative current badge establishes approval');
 }
});
test('business labels describe the existing owner and business evidence without exposing storage enums',()=>{
 assert.equal(businessDocumentLabel('IDENTITY'),'Business owner National ID');assert.equal(businessDocumentLabel('BUSINESS_ADDRESS'),'Business location proof');
});
