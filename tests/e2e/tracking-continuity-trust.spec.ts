import {randomUUID} from 'node:crypto';
import type {Page} from 'playwright-core';
import {test,expect} from './browser-test';
import {checked,createAuditUser,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {requireContinuityBrowser,resumeReportingDuringReview} from './tracking-continuity-fixture';
import {withIncident} from './tracking-continuity-trust-fixture';
import {continuityReviewRow} from '../../src/lib/tracking-sessions/continuity-view';

test.use({trace:'off',screenshot:'off',actionTimeout:15_000});
test.skip(process.env.LOADGISTIC_CONTINUITY_E2E_LOCAL_STACK!=='1','Dedicated tracking continuity stack and clock required.');

const queuePath='/admin/reviews/tracking';
const decisionPath='/api/admin/tracking-continuity';
async function review(page:Page,id:string,decision:'HOLD'|'RESTORE'|'DISMISS',state:string){
 const row=page.locator('article').filter({hasText:id});
 await row.getByRole('button',{name:'Review tracking interruption',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Review tracking interruption'});
 await dialog.getByLabel('Decision',{exact:true}).selectOption(decision);
 const note='Isolated reviewer checked the evidence for '+decision.toLowerCase()+'.';
 await dialog.getByLabel('Decision note',{exact:true}).fill(note);
 const reply=page.waitForResponse(r=>new URL(r.url()).pathname===decisionPath&&r.request().method()==='POST');
 await dialog.getByRole('button',{name:'Save decision',exact:true}).click();
 expect((await reply).status()).toBe(200);
 await expect(row).toContainText(state,{timeout:30_000});
 await expect(row).toContainText(note);
}

test('Trust staff can place and restore a vehicle hold or dismiss a separate interruption while ordinary staff see no case data',async({page},info)=>{
 test.setTimeout(200_000);
 requireContinuityBrowser(info.project.use.baseURL!);
 const service=localAuditService(),staff:string[]=[];
 try{
  for(const trust of [false,true]){
   const suffix=randomUUID().slice(0,8);
   const actor=checked(await createAuditUser(service,{email:'continuity-review-'+suffix+'@example.test',email_confirm:true,
    app_metadata:{fixture_source:'loadgistic',fixture_key:'continuity-review-'+suffix},
   })).user;
   staff.push(actor.id);
   checked(await service.from('profiles').update({role:'SUPPORT',active:true,full_name:trust?'Synthetic Trust reviewer':'Synthetic Support agent'}).eq('id',actor.id));
   checked(await service.from('support_agent_profiles').insert({user_id:actor.id,active:true,available:false,can_manage_support:true,can_manage_trust:trust}));
  }
  for(const decision of ['HOLD','DISMISS'] as const){
   await withIncident(service,async incident=>{
    if(decision==='HOLD'){
     await localSupportLogin(page,staff[0]);await page.goto(queuePath);
     await expect(page).toHaveURL(url=>url.pathname==='/support',{timeout:30_000});
     await expect(page.getByText(incident.id,{exact:false})).toHaveCount(0);
     const denied=await page.request.post(decisionPath,{headers:{Origin:new URL(page.url()).origin},data:{caseId:incident.id,expectedState:'NEEDS_REVIEW',expectedRecoveredAt:null,expectedTrackingEndedAt:null,decision:'HOLD',reason:'Ordinary support access check.'}});
     expect(denied.status()).toBe(403);
     expect(await denied.json()).toMatchObject({error:{code:'FORBIDDEN'}});
    }
    await localSupportLogin(page,staff[1]);await page.goto(queuePath);
    const row=page.locator('article').filter({hasText:incident.id});
    await expect(row.getByRole('heading',{name:incident.reference,exact:true})).toBeVisible({timeout:30_000});
    await expect(row.locator('dl')).toContainText(incident.vehicleNumber);await expect(row).toContainText('Needs review');
    await expect(row).toContainText('75 minutes without a GPS update');
    await expect(row).not.toContainText(/9\.03|38\.74|Test pickup area|latitude|longitude/i);
    const queue=checked(await service.rpc('tracking_continuity_review_queue',{actor_user_id:staff[1],requested_page:1}));
    const projected=continuityReviewRow.parse(queue.find((value:{id:string})=>value.id===incident.id));
    expect(projected).toMatchObject({reference:incident.reference,vehicleNumber:incident.vehicleNumber,reviewState:'NEEDS_REVIEW'});
    if(decision==='HOLD'){
     await review(page,incident.id,'HOLD','New work on hold');
     await row.screenshot({path:info.outputPath('trust-vehicle-hold.png')});
     const viewport=page.viewportSize();
     if(info.project.use.isMobile&&viewport){
      await page.setViewportSize({width:320,height:640});
      await row.screenshot({path:info.outputPath('trust-vehicle-hold-narrow.png')});
      const geometry=await row.evaluate(card=>({scrollWidth:card.scrollWidth,clientWidth:card.clientWidth,height:card.getBoundingClientRect().height}));
      expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth);
      expect(geometry.height).toBeLessThan(380);
     }
     await review(page,incident.id,'RESTORE','Access restored');
     if(info.project.use.isMobile&&viewport)await page.setViewportSize(viewport);
    }else{
     await row.getByRole('button',{name:'Review tracking interruption',exact:true}).click();
     const dialog=page.getByRole('dialog',{name:'Review tracking interruption'});
     await dialog.getByLabel('Decision',{exact:true}).selectOption('HOLD');
     await dialog.getByLabel('Decision note',{exact:true}).fill('GPS evidence pending fresh check.');
     resumeReportingDuringReview(incident.id);
     const reply=page.waitForResponse(r=>new URL(r.url()).pathname===decisionPath&&r.request().method()==='POST');
     await dialog.getByRole('button',{name:'Save decision',exact:true}).click();
     expect((await reply).status()).toBe(409);
     await expect(dialog.getByRole('alert')).toContainText('Refresh the case');
     await expect(dialog.getByRole('button',{name:'Save decision'})).toHaveCount(0);
     await dialog.screenshot({path:info.outputPath('trust-resumed-during-review.png')});
     await dialog.getByRole('button',{name:'Refresh',exact:true}).click();
     await expect(dialog).toHaveCount(0);
     await expect(row).toContainText('GPS reporting resumed');
     await review(page,incident.id,'DISMISS','Dismissed');
    }
    await expect(row.getByRole('button',{name:'Review tracking interruption'})).toHaveCount(0);
   });
  }
 }finally{
  for(const id of staff){checked(await service.from('audit_logs').delete().eq('actor_user_id',id));checked(await service.auth.admin.deleteUser(id));}
 }
});
