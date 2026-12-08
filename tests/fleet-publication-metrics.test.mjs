import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFleetPublicationMetrics} from '../scripts/lib/fleet-publication-metrics.mjs';
test('fixed Fleet publication phases preserve only elapsed budget, exact transport counts/status and state',()=>{
 const value=parseFleetPublicationMetrics({phase:'DRAFT_ACK',elapsedMs:420000,phaseElapsedMs:1900,requestCount:1,responseCount:1,responseStatus:303,transportFailed:false,buttonVisible:true,buttonEnabled:true,publication:'DRAFT'});
 assert.equal(value.responseStatus,303);assert.equal(value.publication,'DRAFT');assert.equal(value.elapsedMs,420000);
});
test('Fleet metadata rejects unbounded or private labels and drops raw request material',()=>{
 for(const phase of ['https://private.invalid','person@example.com','DRAFT_READY secret'])assert.equal(parseFleetPublicationMetrics({phase}),null);
 const value=parseFleetPublicationMetrics({phase:'DRAFT_FINALLY',elapsedMs:Infinity,phaseElapsedMs:-1,requestCount:123456,responseCount:654321,responseStatus:'303',publication:'PRIVATE_ID',url:'https://private.invalid',token:'SECRET_TOKEN',error:'raw private failure',buttonVisible:'secret'});
 assert.equal(value.requestCount,null);assert.equal(value.responseCount,null);assert.equal(value.publication,'UNAVAILABLE');assert.equal(value.buttonVisible,null);assert.doesNotMatch(JSON.stringify(value),/private|SECRET|raw|123456|654321|https/);
});
