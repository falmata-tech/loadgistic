import assert from 'node:assert/strict';
import test from 'node:test';
import {createWorkspaceAlerts,workspaceAlertHref,workspaceAlertSnapshot} from '../src/lib/workspace-alerts.ts';
import {safeNotificationPath} from '../src/lib/browser-alert-delivery.js';

const id=i=>'20000000-0000-4000-8000-'+String(i).padStart(12,'0');
const actorId=id(1),provider={actorId,workspaceId:null},team={actorId,workspaceId:id(2)};
const shipment={kind:'SHIPMENT_REQUEST',id:id(3),workspaceId:null,updatedAt:'2026-12-27T10:00:00Z'};
const partner={...shipment,kind:'PARTNER_REQUEST',id:id(4),workspaceId:team.workspaceId};
const photo={...shipment,kind:'PHOTO_REQUEST',id:id(5)};

test('task rows are scoped to an exact actor and selected team before presentation',()=>{
 const input={...team,items:[{...partner,contact:'hidden',href:'/admin'}]};
 assert.deepEqual(workspaceAlertSnapshot(input,team),[partner]);
 for(const value of [{...input,actorId:id(6)},{...input,workspaceId:id(7)},
  {...input,items:[{...partner,workspaceId:null}]},{...input,items:[{...partner,kind:'SHIPMENT_REQUEST'}]},
  {...input,items:[partner,partner]},{...input,items:[{...partner,kind:'UNKNOWN'}]},
  {...input,items:[{...partner,id:'x'}]},{...input,items:[{...partner,updatedAt:'later'}]}]){
  assert.throws(()=>workspaceAlertSnapshot(value,team),/INVALID_TASK_ALERTS/);
 }
});
test('the web and Expo routes are fixed by the client including team context',()=>{
 for(const [task,web,mobile] of [
  [{...partner,kind:'SHIFT_REVIEW'},'/app/network?workspace='+team.workspaceId,'/network?workspace='+team.workspaceId],
  [{...partner,kind:'VEHICLE_OFFER',workspaceId:null},'/app/network','/network'],
  [partner,'/app/network?workspace='+team.workspaceId,'/network?workspace='+team.workspaceId],
  [{...partner,workspaceId:null},'/app/network','/network'],
  [shipment,'/app/provider-shipments','/shipments'],
  [photo,'/app/home','/account?tab=capacity'],
 ]){
  assert.equal(workspaceAlertHref(task,'web'),web);assert.equal(workspaceAlertHref(task,'expo-web'),mobile);
  for(const href of [web,mobile]){
   assert.equal(safeNotificationPath(href),href);
   assert.equal(safeNotificationPath(href+'&next=/admin'),null);
  }
 }
});
test('an initial timeout gets one bounded foreground retry and recovery is quiet',async t=>{
 t.mock.timers.enable({apis:['Date'],now:1});
 for(const error of [Error('REQUEST_TIMEOUT'),Object.assign(Error('Timeout'),{code:'REQUEST_TIMEOUT'})]){
  let count=0;
  const values=[],alerts=[];
  const feed=createWorkspaceAlerts({...provider,client:'web',
   request:async()=>{count++;if(count<3)throw error;return {...provider,items:[shipment]};},
   delivery:()=>({reconcile(){},deliver(item){alerts.push(item);}}),translate:key=>key,update:value=>values.push(value)});
  await feed.poll(true);assert.deepEqual(values,[{items:[],paused:true}]);
  t.mock.timers.tick(4999);await feed.poll(true);assert.equal(count,1);
  t.mock.timers.tick(1);await feed.poll(false);assert.equal(count,1);
  await feed.poll(true);assert.equal(count,2);
  t.mock.timers.tick(59999);await feed.poll(true);assert.equal(count,2);
  t.mock.timers.tick(1);await feed.poll(true);assert.equal(count,3);
  assert.deepEqual(values.at(-1),{items:[shipment],paused:false});
  assert.deepEqual(alerts,[]);feed.dispose();
 }
});
test('task polling skips hidden windows, avoids concurrent and frequent reads, and drops late results',async t=>{
 t.mock.timers.enable({apis:['Date'],now:1});
 let count=0,resolve;
 const values=[],alerts=[];
 const poller=createWorkspaceAlerts({...provider,client:'web',request:()=>{count++;return new Promise(done=>resolve=done);},
  delivery:()=>({reconcile(){},deliver(item){alerts.push(item);}}),translate:key=>key,update:value=>values.push(value)});
 await poller.poll(false);
 assert.equal(count,0);
 const first=poller.poll(true);
 await poller.poll(true);
 assert.equal(count,1);
 resolve({...provider,items:[shipment]});await first;
 assert.deepEqual(values,[{items:[shipment],paused:false}]);
 assert.deepEqual(alerts,[]);
 t.mock.timers.tick(59_999);await poller.poll(true);assert.equal(count,1);
 t.mock.timers.tick(1);const second=poller.poll(true);
 resolve({...provider,items:[shipment,photo]});await second;
 assert.deepEqual(alerts,[{eventKey:'tasks:PHOTO_REQUEST:'+photo.id,body:'New photo requested · Current trip photo',href:'/app/home'}]);
 t.mock.timers.tick(60_000);const third=poller.poll(true);
 resolve({...provider,items:[photo,{...shipment,id:id(12),updatedAt:'2026-12-26T10:00:00Z'}]});await third;
 assert.equal(alerts.length,1,'repeated and older items stay quiet');
 t.mock.timers.tick(60_000);const fourth=poller.poll(true);
 resolve({...team,items:[partner]});await fourth;
 assert.deepEqual(values.at(-1),{items:[],paused:true});
 t.mock.timers.tick(60_000);const late=poller.poll(true);poller.dispose();resolve({...provider,items:[shipment]});await late;
 assert.equal(values.length,4);assert.equal(alerts.length,1);
});

test('shift replies stay in the active role with a fixed destination',()=>{
 const issue={...partner,kind:'SHIFT_ISSUE'};
 const ask={...shipment,kind:'SHIFT_REQUEST'};
 for(const [scope,entry,web,mobile] of [
  [team,issue,'/?view=private&workspace='+team.workspaceId,'/?view=private&workspace='+team.workspaceId],
  [provider,ask,'/app/home','/account?tab=capacity']
 ]){
  assert.deepEqual(workspaceAlertSnapshot({...scope,items:[entry]},scope),[entry]);
  const other=scope===team?provider:team;
  assert.throws(()=>workspaceAlertSnapshot({...other,items:[{...entry,workspaceId:other.workspaceId}]},other));
  assert.equal(workspaceAlertHref(entry,'web'),web);
  assert.equal(workspaceAlertHref(entry,'expo-web'),mobile);
  assert.equal(safeNotificationPath(web),web);
  assert.equal(safeNotificationPath(web+'&next=/admin'),null);
 }
});
