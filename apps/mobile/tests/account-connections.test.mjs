import assert from 'node:assert/strict';
import test from 'node:test';
import {loadAcceptedConnections,parseConnectionsPage} from '../src/api/connections.ts';

function connection(index,status='ACCEPTED'){
 const id=`00000000-0000-4000-8000-${String(index).padStart(12,'0')}`;
 return {
  id,status,direction:'INCOMING',canManage:true,createdAt:'2026-12-05T12:00:00Z',updatedAt:'2026-12-05T12:00:00Z',
  account:{kind:'BUSINESS',id,name:`Broker ${index}`,handle:`broker-${index}`,managerName:null,city:null}
 };
}

test('the mobile sharing chooser loads earlier accepted partners across pages and deduplicates shifting entries',async()=>{
 const first=Array.from({length:100},(_,index)=>connection(index+1));
 const later=connection(101);
 const reads=[];
 const result=await loadAcceptedConnections(async path=>{
  reads.push(path);
  return reads.length===1?{items:first,total:102,page:1,pageCount:2,pageSize:100}:
   {items:[first[99],later],total:102,page:2,pageCount:2,pageSize:100};
 },()=>true);
 assert.deepEqual(reads,['/api/account-connections?view=accepted&page=1','/api/account-connections?view=accepted&page=2']);
 assert.equal(result.length,101);
 assert.deepEqual(result.at(-1),later);
});

test('the mobile connection reader accepts a clamped page after membership changes and rejects a wrong or malformed page',()=>{
 const reduced={items:[connection(1,'PENDING')],total:1,page:1,pageCount:1,pageSize:8};
 assert.deepEqual(parseConnectionsPage(reduced,2,8),reduced);
 assert.throws(()=>parseConnectionsPage({...reduced,pageCount:2},2,8),/Could not load connections/);
 assert.throws(()=>parseConnectionsPage({...reduced,items:[{id:'not-a-connection'}]},1,8),/Could not load connections/);
 assert.throws(()=>parseConnectionsPage({...reduced,pageSize:100},1,100),/Could not load connections/);
});
