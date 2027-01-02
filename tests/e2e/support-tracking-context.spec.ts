import {randomUUID} from 'node:crypto';
import {test,expect} from './browser-test';
import {auditIdentity,checked,localAuditService,auditOpenRecordTask} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {cleanupBroker,localDatabase} from './tracking-local-database';
import {registeredTrackingOwner,cleanupTrackingOwnerFixtures} from './tracking-session-fixtures';

test('shipment help carries a scoped reference and the customer sees the closing outcome',async({page,browser},info)=>{
 test.setTimeout(150000);
 if(info.project.use.isMobile)await page.setViewportSize({width:320,height:740});
 const service=localAuditService(),suffix=randomUUID().slice(0,8),handle=`tracking-link-${suffix}`;
 localDatabase();
 const owner=await registeredTrackingOwner(service,`support-context-${suffix}@example.test`);expect(owner.created).toBe(true);
 const customer=owner.id;
 const admin=(await auditIdentity(service,'admin@loadgistic.local')).id;
 const staff=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize()??undefined,extraHTTPHeaders:{'x-forwarded-for':'127.0.0.248'}});
 let workspaceId='',sessionId='',conversationId='';let primaryFailure:unknown;
 try {
  checked(await service.rpc('accept_content_policy',{actor_user_id:customer,policy_version:'2026-10-09'}));
  const workspace=checked(await service.rpc('business_workspace_create',{actor_user_id:customer,command:{name:`Tracking link ${suffix}`,handle,kind:'BROKER'}}));
  workspaceId=workspace.id;
  const places=checked(await service.from('place_catalog').select('id').in('normalized_name',['addis ababa','adama']).order('id').limit(2));
  const session=checked(await service.rpc('create_tracking_session',{actor_user_id:customer,command:{
   workspaceId,route:places.map((place:{id:string})=>({placeRef:place.id})),cargoDescription:`Synthetic broker load ${suffix}`,
   deliveryDate:new Date(Date.now()+86400000*2).toISOString().slice(0,10),
  }}));
  sessionId=session.id;
  await localSupportLogin(page,customer);
  await page.goto('/app/business/tracking');
  await page.getByRole('button',{name:new RegExp(session.reference)}).click();
  // The list and selected shipment are separate reads. Wait for this
  // shipment to replace the loading panel before opening its actions.
  await expect(page.getByRole('heading',{name:session.reference,exact:true})).toBeVisible({timeout:30000});
  await auditOpenRecordTask(page,'Shipment details');
  await page.getByRole('dialog',{name:'Shipment details',exact:true}).getByRole('link',{name:'Ask Support about this shipment',exact:true}).click();
  await page.waitForURL(url=>url.pathname==='/app/support'&&url.searchParams.get('trackingSession')===sessionId,{timeout:30000});
  await expect(page.locator('.support-start-form')).toContainText(session.reference,{timeout:20000});
  await expect(page.getByRole('region',{name:'Support conversation',exact:true})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Past chats',exact:true})).toHaveCount(0);
  await expect(page.getByRole('radio')).toHaveCount(0);
  await page.getByLabel('What do you need?',{exact:true}).fill('Please confirm whether this shipment was assigned.');
  await page.getByRole('button',{name:'Send to support',exact:true}).click();
  await page.waitForURL(url=>url.pathname==='/app/support'&&/^[0-9a-f-]{36}$/.test(url.searchParams.get('conversation')||''),{timeout:30000});
  conversationId=new URL(page.url()).searchParams.get('conversation')!;
  await expect(page.getByText('Please confirm whether this shipment was assigned.',{exact:true})).toBeVisible();
  await expect(page.getByRole('region',{name:'Support conversation',exact:true})).toBeVisible();
  await expect(page.locator('.support-start-form')).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Past chats',exact:true})).toHaveCount(0);
  await expect(page.locator('.support-tracking-context')).toContainText(session.reference);
  expect(new URL(page.url()).searchParams.has('success')).toBe(false);
  await page.screenshot({path:info.outputPath('member-linked-shipment.png')});
  const agentPage=await staff.newPage();
  await localSupportLogin(agentPage,admin);
  await agentPage.goto(`/support/${conversationId}`);
  await expect(agentPage.locator('.support-tracking-context')).toContainText(session.reference);
  await agentPage.getByRole('button',{name:'Close conversation',exact:true}).click();
  const dialog=agentPage.getByRole('dialog',{name:'Close conversation',exact:true});
  await dialog.getByLabel('Closing note for the customer',{exact:true}).fill('The request is still waiting for the transporter to accept.');
  const closedResponse=agentPage.waitForResponse(response=>new URL(response.url()).pathname===`/api/support/conversations/${conversationId}/close`&&response.request().method()==='POST');
  await dialog.getByRole('button',{name:'Send note and close',exact:true}).click();
  const closed=await closedResponse;
  expect(closed.status()).toBe(303);
  expect(new URL(closed.headers().location,closed.url()).searchParams.has('error')).toBe(false);
  expect(checked(await service.from('support_conversations').select('status').eq('id',conversationId).single()).status).toBe('CLOSED');
  await page.bringToFront();
  const outcome='The request is still waiting for the transporter to accept.';
  await expect(page.getByText(outcome,{exact:true})).toBeVisible({timeout:20000});
  await expect(page.locator('.support-close-result').getByText('Conversation closed',{exact:true})).toBeVisible();
  if(info.project.use.isMobile){
   const result=page.locator('.support-close-result');
   await expect(result.getByRole('link',{name:'New chat',exact:true})).toBeVisible();
   expect(await result.evaluate(node=>['small','p'].every(selector=>
    (node.querySelector(selector)?.getBoundingClientRect().width||0)>=node.clientWidth*0.8))).toBe(true);
  }
  await expect(page.locator('[data-chat-alert-event="RESOLVED"]')).toHaveCount(0);
  await expect(page.getByText('Support request sent.',{exact:true})).toHaveCount(0);
  await expect(page.getByRole('textbox',{name:'Message',exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('member-closure.png')});
 } catch(error){primaryFailure=error;throw error;} finally {
  try{
  await staff.close();
  // A creation can commit before its navigation completes. Read back only this
  // new actor's one shipment-linked conversation; never leave it to block cleanup.
  const conversations=checked(await service.from('support_conversations').select('id,member_workspace_id,category').eq('customer_user_id',customer).limit(2));
  expect(conversations.length).toBeLessThanOrEqual(1);
  if(conversations.length){
   const saved=conversations[0];if(conversationId)expect(saved.id).toBe(conversationId);
   expect(saved.member_workspace_id).toBe(workspaceId);expect(saved.category).toBe('LOAD_TRACKING');conversationId=saved.id;
  }
  if(conversationId){
   checked(await service.from('audit_logs').delete().eq('entity_id',conversationId));
   checked(await service.from('support_conversations').delete().eq('id',conversationId).eq('customer_user_id',customer));
  }
  if(workspaceId)cleanupBroker(workspaceId,customer,handle,sessionId,'','');
  await cleanupTrackingOwnerFixtures();
  }catch(cleanupError){if(primaryFailure)throw new AggregateError([primaryFailure,cleanupError],'SUPPORT_CONTEXT_AND_CLEANUP_FAILED');throw cleanupError;}
 }
});
