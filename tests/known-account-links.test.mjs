import {test} from 'node:test';
import assert from 'node:assert/strict';
import {knownAccountResults,knownProfileHref,knownAccountPage} from '../src/lib/known-account-links.js';

test('known-account results reuse the profile and return only to their source lookup',()=>{
 const label='ቡድን & Broker #2';
 const href=knownProfileHref('partner-123',2,label);
 const url=new URL(href,'https://loadgistic.com');
 assert.equal(url.pathname,'/for-transporters/logistics-providers/partner-123');
 const back=knownAccountResults(Object.fromEntries(url.searchParams));
 const destination=new URL(back,'https://loadgistic.com');
 assert.equal(destination.pathname,'/app/network');
 assert.deepEqual(Object.fromEntries(destination.searchParams),{partners:'find',partnerQuery:label,knownPage:'2'});
 assert.equal(knownAccountResults({knownPage:'1'}),'/app/network?partners=find');
 assert.equal(knownProfileHref('../hidden',1,'unsafe'),null);
});
test('unexpected origins cannot select another workspace or arbitrary return target',()=>{
 for(const knownPage of ['0','-1','15.5','10000',undefined,['1','2'],'//example.com']){
  assert.equal(knownAccountPage(knownPage),null);
  assert.equal(knownAccountResults({knownPage}),null);
 }
 for(const knownQuery of [['q'],'x'.repeat(121),'a\nb'])assert.equal(knownAccountResults({knownPage:'1',knownQuery}),null);
 assert.equal(knownAccountResults({knownPage:'1',knownQuery:'&view=vehicles'}),'/app/network?partners=find&partnerQuery=%26view%3Dvehicles');
});
