import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as navigation from '../src/lib/team-navigation.js';
import * as history from '../src/lib/support-history.js';
const id='11111111-1111-4111-8111-111111111111';
function route(file,{role='SUPPORT',deny=false,thread}={}){
 const calls=[],user={id,role};
 const command=async(...args)=>{calls.push(args);if(deny)throw Error(typeof deny==='string'?deny:'FORBIDDEN');};
 const ports={
  'next/server.js':{NextResponse:{json:(body,options)=>({body,status:options?.status||200,headers:options?.headers}),redirect:(value,status)=>{const url=new URL(value);return {path:url.pathname+url.search,status};}}},
  '@/lib/auth':{getCurrentUser:async()=>user},'@/lib/support.js':{closeSupportConversation:command,claimSupportConversation:command,sendSupportMessage:command,getSupportConversation:async(...args)=>{if(thread)return thread;return command(...args);}},
  '@/lib/errors':{errorMessage:error=>error.message},'@/lib/redirects':{redirectUrl:(request,path)=>new URL(path,request.url),redirectWith:(_request,path,key,value)=>({path,key,value}),text:(form,key)=>typeof form.get(key)==='string'?form.get(key).trim():''},
  '@/lib/team-navigation.js':navigation,'@/lib/support-policy.js':{canSendSupportMessage:()=>true},'@/lib/support-attachments.js':{sendSupportAttachment:command},
  '@/lib/support-history.js':history,
  '@/lib/rate-limit':{checkRateLimit:async()=>({allowed:true}),requestKey:()=> 'synthetic-local-test'}
 };
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8'),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};new Function('require','exports',code)(key=>{assert.ok(key in ports,'Unexpected route boundary '+key);return ports[key];},exports);return{post:exports.POST,get:exports.GET,calls,user};
}
function request(returnTo,form=new FormData(),contentType='multipart/form-data'){
 const nextUrl=new URL('http://127.0.0.1:3100/api/support/test');if(returnTo)nextUrl.searchParams.set('returnTo',returnTo);
 return{url:String(nextUrl),nextUrl,headers:new Headers(contentType?{'content-type':contentType}:{}),formData:async()=>form};
}
test('staff close opens the saved conversation with its exact allowed queue; providers never inherit staff navigation',async()=>{
 const form=new FormData();form.set('resolution','  The shipment update was confirmed.  ');
 for(const [role,returnTo,expected]of[
  ['ADMIN','/admin/support?tab=chats&view=WAITING&queuePage=4','/admin/support?tab=chats&view=WAITING&queuePage=4'],
  ['SUPPORT','/support?view=CLOSED&page=2','/support?view=CLOSED&page=2'],
  ['SUPPORT','https://outside.example/steal','/support?view=ASSIGNED&page=1'],
  ['DRIVER','/admin/support?tab=team','/app/support']
 ]){
  const handler=route('src/app/api/support/conversations/[id]/close/route.ts',{role});
  const result=await handler.post(request(returnTo,form),{params:Promise.resolve({id})});
  const destination=new URL(result.path,'https://team.invalid');
  if(role==='DRIVER'){
   assert.equal(result.path,expected);
   assert.equal(result.key,'success');
   assert.deepEqual(handler.calls,[[handler.user,id,'']]);
  }else{
   assert.equal(result.status,303);
   assert.equal(destination.pathname,'/support/'+id);
   assert.deepEqual([...destination.searchParams],[['returnTo',expected]]);
   assert.deepEqual(handler.calls,[[handler.user,id,'The shipment update was confirmed.']]);
  }
 }
});
test('a failed close preserves the same safe queue context on the conversation',async()=>{
 const handler=route('src/app/api/support/conversations/[id]/close/route.ts',{deny:true});
 const result=await handler.post(request('/support?view=WAITING&page=3'),{params:Promise.resolve({id})});
 assert.equal(result.key,'error');assert.equal(new URL(result.path,'https://team.invalid').searchParams.get('returnTo'),'/support?view=WAITING&page=3');assert.equal(handler.calls.length,1);
});
test('malformed conversation IDs cannot turn a denied action into an unsafe or failing error redirect',async()=>{
 for(const action of['close','messages']){
  const handler=route(`src/app/api/support/conversations/[id]/${action}/route.ts`,{deny:true}),form=new FormData();form.set('body','Synthetic');
  const result=await handler.post(request('/support?view=WAITING&page=3',form),{params:Promise.resolve({id:'not-a-uuid'})});
  assert.equal(result.path,'/support?view=WAITING&page=3');assert.equal(result.key,'error');assert.equal(result.value,'FORBIDDEN');assert.equal(handler.calls.length,1);
 }
});
test('claim keeps its waiting page and bare POST compatibility without changing command input',async()=>{
 for(const bare of[false,true]){
  const handler=route('src/app/api/support/conversations/[id]/claim/route.ts'),form=new FormData();form.set('returnTo','/support?view=WAITING&page=2');
  const result=await handler.post(request(null,form,bare?'':'multipart/form-data'),{params:Promise.resolve({id})});
  assert.equal(new URL(result.path,'https://team.invalid').pathname,'/support/'+id);
  assert.equal(new URL(result.path,'https://team.invalid').searchParams.get('returnTo'),`/support?view=WAITING&page=${bare?1:2}`);
  assert.deepEqual(handler.calls,[[handler.user,id]]);
 }
});
test('message return context is outside the strict body and cannot bypass invalid message fields',async()=>{
 const handler=route('src/app/api/support/conversations/[id]/messages/route.ts'),form=new FormData();form.set('body','Synthetic response');
 const result=await handler.post(request('/support?view=ASSIGNED&page=5',form),{params:Promise.resolve({id})});
 assert.equal(new URL(result.path,'https://team.invalid').searchParams.get('returnTo'),'/support?view=ASSIGNED&page=5');assert.equal(result.key,'success');assert.deepEqual(handler.calls,[[handler.user,id,'Synthetic response']]);
 for(const invalid of['returnTo','assignee','role']){
  const denied=route('src/app/api/support/conversations/[id]/messages/route.ts'),body=new FormData();body.set('body','Synthetic');body.set(invalid,'ADMIN');
  const response=await denied.post(request('//outside.example',body),{params:Promise.resolve({id})});assert.equal(response.key,'error');assert.equal(response.value,'INVALID_SUPPORT_MESSAGE');assert.equal(denied.calls.length,0);assert.equal(new URL(response.path,'https://team.invalid').searchParams.get('returnTo'),'/support?view=ASSIGNED&page=1');
 }
});

test('Support conversation messages and closure preserve exact account context outside their separate commands',async()=>{
 const account='/admin/operations/users/'+id;
 for(const [action,field,message]of[['messages','body','Synthetic response'],['close','resolution','Synthetic closing note']]){
  const handler=route(`src/app/api/support/conversations/[id]/${action}/route.ts`),form=new FormData();
  form.set(field,message);
  const result=await handler.post(request(account,form),{params:Promise.resolve({id})});
  const destination=new URL(result.path,'https://team.invalid');
  assert.equal(destination.pathname,'/support/'+id);
  assert.deepEqual([...destination.searchParams],[['returnTo',account]]);
  if(action==='close')assert.equal(result.status,303);else assert.equal(result.key,'success');
  assert.deepEqual(handler.calls,[[handler.user,id,message]]);
 }
});
test('enhanced replies distinguish a definitive attachment failure, an uncertain write and a confirmed save',async()=>{
 const file='src/app/api/support/conversations/[id]/messages/route.ts';
 const form=new FormData();form.set('body','Synthetic draft');form.set('file',new File(['test'],'fixture.png',{type:'image/png'}));
 const input=request('/support?view=ASSIGNED&page=2',form);input.headers.set('accept','application/json');
 for(const [deny,status] of [['FILE_CONTENT_MISMATCH',400],['SUPABASE_SUPPORT_MESSAGE_FAILED',503],[false,200]]){
  const handler=route(file,{deny});
  const result=await handler.post(input,{params:Promise.resolve({id})});
  assert.equal(result.status,status);
  assert.equal(handler.calls.length,1);
  if(deny)assert.deepEqual(result.body,{error:deny});
  else assert.deepEqual(result.body,{ok:true,destination:`/support/${id}?returnTo=%2Fsupport%3Fview%3DASSIGNED%26page%3D2&success=Message+sent.`});
 }
});
test('uncertain Support readback only returns the signed-in actor’s messages after the thread guard',async()=>{
 const file='src/app/api/support/conversations/[id]/messages/route.ts',context={params:Promise.resolve({id})};
 const thread={status:'OPEN',messages:[{sequence:2,body:'Other participant',sender_user_id:'other'},{sequence:'3',body:'My reply',sender_user_id:id,attachment_name:'my-file.png'}]};
 const outcome=await route(file,{thread}).get(request('/support?view=ASSIGNED&page=2'),context);
 assert.deepEqual(outcome.body,{destination:`/support/${id}?returnTo=%2Fsupport%3Fview%3DASSIGNED%26page%3D2`,open:true,messages:[{sequence:3,body:'My reply',file:'my-file.png'}]});
 assert.equal(outcome.headers['Cache-Control'],'private, no-store');
 const denied=route(file,{deny:'NOT_FOUND'});
 assert.equal((await denied.get(request(null),context)).status,403);
 assert.deepEqual(denied.calls,[[denied.user,id]]);
});
