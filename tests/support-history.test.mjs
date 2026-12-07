import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as pagination from '../src/lib/pagination.js';
import {memberSupportHref,memberSupportPage,supportHistoryCursor,supportMessageWindow,supportHistoryHref} from '../src/lib/support-history.js';

const id='00000000-0000-0000-0000-000000000051';
test('history cursors reject malformed or structured client values',()=>{
  assert.equal(supportHistoryCursor(undefined),null);
  assert.equal(supportHistoryCursor(''),null);
  assert.equal(supportHistoryCursor(id),id);
  for(const invalid of ['51','other-conversation',`${id}&admin=true`,{},[id]])assert.throws(()=>supportHistoryCursor(invalid),/INVALID_SUPPORT_CURSOR/);
});
test('latest and terminal historical windows expose only valid navigation',()=>{
  assert.deepEqual(supportMessageWindow({messages:[{id}],message_count:2}),{messages:[{id}],message_count:2,history_before:null,has_older:true,next_before:id});
  assert.equal(supportMessageWindow({messages:[{id}],message_count:1}).has_older,false);
  const oldest={history_before:id,messages:[],has_older:false,next_before:null};
  assert.equal(supportMessageWindow(oldest),oldest);
  assert.equal(supportMessageWindow(null),null);
});
test('history links preserve member conversation while replacing the cursor',()=>{
  assert.equal(supportHistoryHref('/app/support?conversation=member',id),`/app/support?conversation=member&before=${id}`);
  assert.equal(supportHistoryHref(`/app/support?conversation=member&before=${id}`),'/app/support?conversation=member');
});
test('member Support keeps the selected list page through conversation, history and new chat',()=>{
  const thread=memberSupportHref({conversation:id,page:2});
  assert.equal(thread,`/app/support?conversation=${id}&page=2`);
  assert.equal(supportHistoryHref(thread,id),`${thread}&before=${id}`);
  assert.equal(supportHistoryHref(`${thread}&before=${id}`),thread);
  assert.equal(memberSupportHref({page:'2',start:true}),'/app/support?new=1&page=2');
  assert.equal(memberSupportHref({page:'01'}),'/app/support');
  for(const invalid of ['1','0','1000001','2.5','3&conversation=foreign'])assert.equal(memberSupportPage(invalid),undefined);
});
test('out-of-range member, staff and team queues recover once while read failures stay errors',async()=>{
  const file=new URL('../src/lib/support/supabase.js',import.meta.url);
  const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  const calls=[];let unavailable=false;
  const exports={};
  const rows=[{payload:{id},total_count:2}];
  const client={rpc:async(name,input)=>{
    calls.push([name,input.requested_offset,input.requested_limit,input.requested_view]);
    if(unavailable)return {error:{message:'FORBIDDEN'}};
    const items=input.requested_offset?[]:rows;
    return {data:name==='managed_support_inbox'?{items:items.map(row=>row.payload),total:2}:items};
  }};
  new Function('require','exports',code)(path=>path==='../pagination.js'?pagination:
    path==='../supabase-adapter.js'?{createSupabaseAdminClient:()=>client}:{},exports);
  for(const [name,rpc,size,options] of [
    ['listMemberSupportConversations','managed_member_support_page',10,[{page:'9'}]],
    ['listSupportAgents','managed_support_agent_page',10,[{page:'9'}]],
    ['listSupportInbox','managed_support_inbox',15,['CLOSED',{page:'9'}]],
  ]){
    calls.length=0;
    const result=await exports[name]({id},...options);
    assert.equal(result.page,1);
    assert.deepEqual(result.items,[{id}]);
    assert.deepEqual(calls,[[rpc,size*8,size,name==='listSupportInbox'?'CLOSED':undefined],[rpc,0,size,name==='listSupportInbox'?'CLOSED':undefined]]);
  }
  calls.length=0;unavailable=true;
  await assert.rejects(()=>exports.listMemberSupportConversations({id},{page:'9'}),/FORBIDDEN/);
  assert.equal(calls.length,1);
});
test('assignment repair replaces exactly four guest command predicates',()=>{
  const sql=readFileSync(new URL('../supabase/migrations/084_guest_support_assignment_denial.sql',import.meta.url),'utf8');
  const names=[...sql.matchAll(/create or replace function public\.(\w+)\(/g)].map(match=>match[1]);
  assert.deepEqual(names,['managed_guest_support_conversation','send_managed_guest_support_message','close_managed_guest_support','managed_guest_support_attachment_file']);
  assert.equal((sql.match(/assigned_agent_user_id is distinct from actor.id/g)||[]).length,4);
});
