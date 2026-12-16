import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {deliverProviderReminderEmails} from '../src/lib/provider-reminder-email.js';
import {sendManagedEmail} from '../src/lib/email-provider.js';
import {handoverAlertSnapshot,handoverAlertHref,mobileProviderUpdateHref,providerUpdateAction} from '../src/lib/handover-alerts.js';

const id='20000000-0000-0000-0000-000000000001';
test('visibility reminders open only the correct provider workspace on each client',()=>{
 for(const kind of ['DIRECTORY_BASE','MISSING_REPORT','MISSING_PLAN','STALE_SPACE','ENDED_PLAN']){
  const feed=handoverAlertSnapshot({reminderEmail:true,unreadCount:1,items:[{id,approvalKind:kind,approvedAt:'2026-12-02T00:00:00Z',unread:true,truck:'LG-100',email:'private'}]});
  const [item]=feed.items;
  assert.equal(feed.reminderEmail,true);
  assert.equal(item.email,undefined);
  assert.equal(handoverAlertHref(item),kind==='DIRECTORY_BASE'?'/app/company-page':'/app/capacity-update/'+id);
  assert.equal(mobileProviderUpdateHref(item),kind==='DIRECTORY_BASE'?'/profile':'/manage-capacity?vehicleId='+id);
  assert.equal(providerUpdateAction(item),kind==='DIRECTORY_BASE'?'Edit profile':'Update capacity');
 }
});
test('email dispatch rechecks consent at delivery and records the exact lease',async()=>{
 const calls=[],sent=[];
 const result=await deliverProviderReminderEmails(40,{
  deliveryStatus:()=>({configured:true,provider:'mailpit'}),
  rpc:async(name,input)=>{
   calls.push([name,input]);
   if(name==='claim_provider_reminder_emails')return ['send','revoked','failed'].map(key=>({actor_id:key,lease_id:key,delivery_id:key}));
   if(name==='read_provider_reminder_recipient')return input.actor==='revoked'?null:input.actor+'@example.test';
   return true;
  },send:async(mail,key)=>{sent.push([mail,key]);if(mail.to.startsWith('failed'))throw Error('test failure');}
 });
 assert.deepEqual(result,{configured:true,provider:'mailpit',attempted:2,sent:1,skipped:1,failed:1});
 assert.equal(calls[0][1].batch_size,25);
 assert.deepEqual(calls.filter(([name])=>name==='finish_provider_reminder_email').map(([,input])=>input),[
  {actor:'send',lease:'send',sent:true},{actor:'failed',lease:'failed',sent:false}]);
 assert.equal(sent[0][1],'loadgistic/capacity-reminder/send');
 assert.match(sent[0][0].text,/Turn off email reminders in Updates/);
 assert.doesNotMatch(sent[0][0].text,/plate|driver.?name|recipient@example/);
});
test('disabled email provider does not claim deliveries',async()=>{
 const result=await deliverProviderReminderEmails(5,{deliveryStatus:()=>({configured:false,provider:'none'}),rpc:()=>assert.fail('must not claim')});
 assert.equal(result.attempted,0);
});
test('managed reminder is captured in local Mailpit',{skip:process.env.TEST_LOCAL_REMINDER_MAILPIT!=='1'},async()=>{
 const environment={NODE_ENV:'test',LOADGISTIC_LOCAL_MAILPIT_URL:'http://127.0.0.1:55324'};
 const recipient='reminder-'+randomUUID()+'@example.test';
 const result=await deliverProviderReminderEmails(1,{deliveryStatus:()=>({configured:true,provider:'mailpit'}),
  rpc:async name=>name.startsWith('claim_')?[{actor_id:'fixture',lease_id:'lease',delivery_id:randomUUID()}]:name.startsWith('read_')?recipient:true,
  send:(mail,key)=>sendManagedEmail(mail,key,{environment})});
 assert.equal(result.sent,1);
 const list=await(await fetch(environment.LOADGISTIC_LOCAL_MAILPIT_URL+'/api/v1/messages')).json();
 const match=list.messages.find(row=>row.To.some(target=>target.Address===recipient));
 assert.equal(match?.Subject,'Your private network needs a capacity update');
 const detail=await(await fetch(environment.LOADGISTIC_LOCAL_MAILPIT_URL+'/api/v1/message/'+match.ID)).json();
 assert.match(detail.Text,/Open Updates/);
 for (const locale of ['en','am','om','so'])assert.match(detail.HTML,new RegExp('<p lang="'+locale+'"'));
});
