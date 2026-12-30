import {focusedBrowserEvidence} from '../../scripts/lib/focused-browser-evidence.mjs';
import {auditDeleteVehicles,auditOpenRecordTask,auditProvider,createAuditUser} from './audit-helpers';
import {capacityIdentity,dispatchVehicleDetails} from './capacity-drawer-helper';
import {privateCapacityViewer} from './private-capacity-viewer-helper';
import {localFleetPublication} from './provider-publication-helper';
import {localSupportLogin} from './provider-support-helper';
import {test as base,expect} from './browser-test';
import nextEnv from '@next/env';
import {createClient} from '@supabase/supabase-js';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import type {Locator,Page,Response as BrowserResponse} from 'playwright-core';
import sharp from 'sharp';
import {removePrivateUpload} from '../../src/lib/private-storage.js';
import {publishProviderCapacity} from '../../src/lib/provider-capacity.js';

function localService(){
  nextEnv.loadEnvConfig(process.cwd(),true,{info(){},error(){}});
  const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL||'';const url=new URL(endpoint);
  if(!['127.0.0.1','localhost'].includes(url.hostname)||url.port!=='55321')throw new Error('LOCAL_LOADGISTIC_REQUIRED');
  return createClient(endpoint,process.env.SUPABASE_SERVICE_ROLE_KEY||'',{auth:{persistSession:false,autoRefreshToken:false}});
}
function checked(result:any){expect(result.error).toBeNull();return result.data;}
async function login(page:Page,userId:string){
  await localSupportLogin(page,userId);await page.goto('/app/more',{waitUntil:'domcontentloaded'});
  await expect(page).toHaveURL(/\/app\/more(?:\?.*)?$/);
  await expect(page.getByRole('navigation',{name:'Account sections',exact:true})).toBeVisible();
}
async function openPortrait(page:any){
 await page.getByRole('button',{name:'Change photo',exact:true}).click();
 await expect(page.getByRole('dialog',{name:'Driver photo',exact:true}).getByRole('region',{name:'Driver photo'})).toBeVisible();
}
async function openBusiness(page:any){
 if(new URL(page.url()).searchParams.get('tab')!=='profile')await page.goto('/app/more?tab=profile');
 const section=page.locator('#business');await expect(section).toBeVisible();
 await section.getByRole('button',{name:'Change photo',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Transporter image',exact:true});
 await expect(dialog.locator('.provider-image-editor')).toBeVisible();return dialog;
}
async function post(page:any,values:Record<string,string>){
  return page.evaluate(async(input:Record<string,string>)=>{
    const body=new FormData();for(const [key,value] of Object.entries(input))body.set(key,value);
    const response=await fetch('/api/account/portrait',{method:'POST',body});
    return {status:response.status,url:response.url};
  },values);
}
// Give teardown its own budget even when a navigation exhausts the test clock.
type PortraitCleanup=()=>Promise<void>;
const test=base.extend<{registerPortraitCleanup:(cleanup:PortraitCleanup)=>void}>({
  registerPortraitCleanup:[async({},use)=>{
    let cleanup:PortraitCleanup|undefined;
    try{await use(callback=>{cleanup=callback;});}
    finally{await cleanup?.();}
  },{timeout:90_000}],
});
for(const kind of ['independent','company'])test(`${kind} Driver controls their public portrait separately from the transporter profile`,async({page,browser,registerPortraitCleanup},info)=>{
  // The fleet owner also uploads, replaces, publishes and removes a second
  // image. Budget those extra navigations separately from each action limit.
  test.setTimeout(kind==='company'?210_000:150_000);
  const service=localService();const suffix=randomUUID().slice(0,8);const ids:string[]=[];
  let actorId='';let orgId='';let providerId='';let vehicleId='';
  let companyPageId='';let providerImagePath='';let providerPreviewUrl='';
  const visitor=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize()||undefined});
  const publicPage=await visitor.newPage();
  let networkContext:any=null,viewer:Awaited<ReturnType<typeof privateCapacityViewer>>|null=null;
  let publication:ReturnType<typeof localFleetPublication>|undefined;
  const driverName=`Portrait${suffix}`;
  const companyStory='Road freight across regional routes. Our fleet serves farms, distributors, and local businesses. We arrange scheduled pickups, share expected vehicle availability, and keep customers informed from collection through delivery. Call our office to talk through the route and requirements for your next load.';
  const dir=path.resolve('artifacts/driver-portraits-2026-09-14');mkdirSync(dir,{recursive:true});
  async function identity(role:string,name:string){
    const email=`portrait-${role.toLowerCase()}-${suffix}@loadgistic.local`;
    const result=checked(await createAuditUser(service,{email,password:'Loadgistic123!',email_confirm:true}));
    const id=result.user.id;ids.push(id);
    checked(await service.from('profiles').update({active:true,role,first_name:role==='DRIVER'?name:'Portrait',last_name:role==='DRIVER'?'PrivateSurname':`Owner ${suffix}`,full_name:role==='DRIVER'?`${name} PrivateSurname`:name,phone:'+251900000021'}).eq('id',id));return {id,email};
  }
  registerPortraitCleanup(cleanupPortrait);
  await exercisePortrait();
  async function exercisePortrait(){
    const driver=await identity('DRIVER',driverName);actorId=driver.id;
    let ownerId=actorId;
    const base=checked(await service.from('provider_profiles').select('city,city_place_ref').not('city_place_ref','is',null).limit(1).single());
    const region=checked(await service.from('company_pages').select('base_region_code').not('base_region_code','is',null).limit(1).single()).base_region_code;
    if(kind==='company'){
      const owner=await identity('TRANSPORTER',`Portrait Owner ${suffix}`);ownerId=owner.id;
      orgId=checked(await service.from('organizations').insert({name:`Portrait Fleet ${suffix}`,handle:`portrait-${suffix}`,type:'TRANSPORT_COMPANY',city:base.city,city_place_ref:base.city_place_ref}).select('id').single()).id;
      checked(await service.from('organization_members').insert([{user_id:ownerId,organization_id:orgId,membership_role:'OWNER'},{user_id:actorId,organization_id:orgId,membership_role:'DRIVER'}]));
      checked(await service.from('drivers').insert({user_id:actorId,organization_id:orgId,name:driverName,phone:'+251911111111'}));
      await login(page,owner.id);
      await expect(page.getByRole('button',{name:'Change photo',exact:true})).toHaveCount(0);
      await expect(page.getByRole('region',{name:'Driver photo'})).toHaveCount(0);
      expect((await post(page,{command:'REMOVE',actor_user_id:actorId})).status).toBe(403);
    }else{
      providerId=checked(await service.from('provider_profiles').insert({user_id:actorId,business_name:`Portrait Provider ${suffix}`,handle:`portrait-${suffix}`,city:base.city,city_place_ref:base.city_place_ref}).select('id').single()).id;
    }
    const scope=orgId?{organization_id:orgId}:{provider_profile_id:providerId};
    companyPageId=checked(await service.from('company_pages').insert({...scope,base_region_code:region,published:kind!=='company',contact_phone:'+251911111111',show_contact_phone:true,headline:kind==='company'?'Regional road freight':'PRIVATE-PERSONAL-HEADLINE',about:kind==='company'?companyStory:'PRIVATE-PERSONAL-ABOUT',contact_email:`portrait-office-${suffix}@example.invalid`,show_contact_email:true}).select('id').single()).id;
    if(kind==='company'){
      let business=await openBusiness(page);
      async function submitTransporterImage(label:string){
        const uploaded=page.waitForResponse((response:BrowserResponse)=>new URL(response.url()).pathname==='/api/company-page/image'&&response.request().method()==='POST',{timeout:30000});
        await business.getByRole('button',{name:label,exact:true}).click({noWaitAfter:true});
        expect((await uploaded).status()).toBe(303);
        await expect(page.getByRole('status').filter({hasText:'Transporter photo updated.'})).toBeVisible({timeout:30000});
      }
      const providerBytes=await sharp({create:{width:420,height:360,channels:3,background:'#294f87'}}).png().toBuffer();
      await business.locator('#provider-profile-image').setInputFiles({name:'transporter-logo.png',mimeType:'image/png',buffer:providerBytes},{timeout:10000});
      await submitTransporterImage('Upload image');business=await openBusiness(page);
      let providerPhoto=business.locator('.provider-image-editor img');await expect(providerPhoto).toBeVisible();
      await expect.poll(()=>providerPhoto.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0),{timeout:30_000}).toBe(true);
      const firstPreview=await providerPhoto.getAttribute('src');expect(firstPreview).toContain('/api/company-page/image?v=');expect(firstPreview).toContain(`preview=${companyPageId}`);
      const ownFirst=await page.context().request.get(firstPreview);expect(ownFirst.status()).toBe(200);expect(ownFirst.headers()['cache-control']).toBe('private, no-store');expect((ownFirst.headers()['vary']||'').split(',').map((value:string)=>value.trim().toLowerCase())).toContain('cookie');
      expect((await visitor.request.get(firstPreview)).status()).toBe(401);
      expect((await visitor.request.get(`/api/public/providers/portrait-${suffix}/image`)).status()).toBe(404);
      const replacement=await sharp({create:{width:480,height:320,channels:3,background:'#713a58'}}).png().toBuffer();
      await business.locator('#provider-profile-image').setInputFiles({name:'transporter-replacement.png',mimeType:'image/png',buffer:replacement},{timeout:10000});
      await submitTransporterImage('Replace image');business=await openBusiness(page);providerPhoto=business.locator('.provider-image-editor img');
      await expect.poll(()=>providerPhoto.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0),{timeout:30_000}).toBe(true);
      providerPreviewUrl=(await providerPhoto.getAttribute('src'))!;expect(providerPreviewUrl).not.toBe(firstPreview);
      const ownNext=await page.context().request.get(providerPreviewUrl);
      expect(ownNext.status()).toBe(200);
      expect(Buffer.compare(await ownNext.body(),await ownFirst.body())).not.toBe(0);
      expect((await visitor.request.get(`/api/public/providers/portrait-${suffix}/image`)).status()).toBe(404);
      await business.locator('.provider-image-editor').screenshot({path:info.outputPath('unpublished-transporter-image.png'),scale:'css'});
      providerImagePath=checked(await service.from('company_pages').select('profile_image_path').eq('id',companyPageId).single()).profile_image_path;
      await business.getByRole('button',{name:'Cancel',exact:true}).click();
      await page.locator('#business').getByRole('button',{name:'Edit profile',exact:true}).click();
      const profile=page.getByRole('dialog',{name:'Transporter profile',exact:true});
      await profile.locator('label.rich-toggle:has(input[name="published"])').click({timeout:10000});
      await expect(profile.locator('input[name="published"]')).toBeChecked();
      await profile.getByRole('button',{name:'Save transporter information',exact:true}).click({timeout:10000});
      await expect(page.locator('.alert.success')).toBeVisible();
      expect((await visitor.request.get(`/api/public/providers/portrait-${suffix}/image`)).status()).toBe(404);
      const memberImage=await page.request.get(`/api/public/providers/portrait-${suffix}/image`);
      expect(memberImage.status()).toBe(200);
      expect(memberImage.headers()['cache-control']).toBe('private, no-store');
    }
    checked(await service.rpc('accept_content_policy',{actor_user_id:ownerId,policy_version:'2026-10-09'}));
    if(!orgId)checked(await service.rpc('set_provider_driving_mode',{actor_user_id:actorId,requested_drives_truck:true}));
    vehicleId=checked(await service.from('vehicles').insert({...scope,label:`Portrait test ${suffix}`,category:'TRUCK',make:'Test',model:'Portrait',cargo_configuration:'Mini Box Truck',plate:`PHOTO-${suffix}`,active:true,use_basis:'OWNED'}).select('id').single()).id;
    checked(await service.rpc('update_fleet_driver_access',{actor_user_id:ownerId,command:{driver_user_id:actorId,vehicle_id:vehicleId,can_manage_capacity:true,can_manage_tracking:true}}));
    checked(await service.rpc('set_provider_vehicle_publication',{actor_user_id:ownerId,target_vehicle_id:vehicleId,requested_state:'LIVE'}));
    if(orgId){
      publication=localFleetPublication(service,{id:ownerId});
      await publication.confirmOwnership(vehicleId);
    }
    // Explicit synthetic eligibility evidence for this test provider only; no real proof is implied.
    const evidence=orgId?['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS']:['IDENTITY','DRIVER_IDENTITY','VEHICLE_OWNERSHIP'];
    checked(await service.from('verification_requests').insert(evidence.map(verification_type=>({
      subject_type:verification_type==='VEHICLE_OWNERSHIP'?'VEHICLE':orgId?'ORGANIZATION':'PROVIDER_PROFILE',
      subject_id:verification_type==='VEHICLE_OWNERSHIP'?vehicleId:orgId||providerId,verification_type,
      document_name:'Synthetic portrait browser fixture',storage_path:'synthetic-portrait-fixture',original_name:'fixture.txt',mime_type:'text/plain',status:'APPROVED',submitted_by:actorId
    }))));

    await login(page,driver.id);await openPortrait(page);
    if(kind==='company')expect((await page.context().request.get(providerPreviewUrl)).status()).toBe(403);
    const card=page.getByRole('dialog',{name:'Driver photo',exact:true}).getByRole('region',{name:'Driver photo'});await expect(card).toBeVisible();
    await expect(page.getByText('No plan assigned',{exact:true})).toHaveCount(0);
    const imageBytes=await sharp({create:{width:720,height:480,channels:3,background:'#155eef'}}).jpeg().withExif({IFD0:{Artist:'Synthetic private author'}}).toBuffer();
    const input=card.getByLabel('Choose photo');const consent=card.getByLabel('I agree to show this photo to signed-in members.');
    await input.setInputFiles({name:'private-camera.jpg',mimeType:'image/jpeg',buffer:imageBytes});
    await card.getByRole('button',{name:'Upload Driver photo',exact:true}).click();
    await expect(consent).not.toBeChecked();expect(checked(await service.from('driver_portrait_uploads').select('id').eq('user_id',actorId))).toHaveLength(0);
    await consent.check();await submitPhoto(page,card.getByRole('button',{name:'Upload Driver photo',exact:true}));
    await expect(page.getByRole('status').filter({hasText:'Photo updated.'})).toBeVisible();await openPortrait(page);
    const photo=card.getByRole('img',{name:'Your driver photo'});await expect(photo).toBeVisible();
    const servedWidth=await photo.evaluate(async(img:HTMLImageElement)=>{
      await img.decode();
      return img.naturalWidth;
    });
    expect(servedWidth).toBe(512);
    const firstUrl=(await photo.getAttribute('src'))!;
    expect((await visitor.request.get(firstUrl)).status()).toBe(404);
    const firstResponse=await page.request.get(firstUrl);expect(firstResponse.status()).toBe(200);
    expect(firstResponse.headers()['cache-control']).toBe('private, no-store');expect(firstResponse.headers()['x-content-type-options']).toBe('nosniff');
    const served=await sharp(await firstResponse.body()).metadata();expect(served.format).toBe('jpeg');expect(served.exif).toBeUndefined();
    const active=checked(await service.from('driver_portrait_uploads').select('id,file_path').eq('user_id',actorId).eq('state','ACTIVE').single());
    const objectPath=active.file_path.split('supabase://provider-profile/')[1];
    const raw=await visitor.request.get(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/provider-profile/${objectPath}`);expect(raw.ok()).toBe(false);
    const gate=await visitor.request.get(`/@portrait-${suffix}`);
    const gateHtml=await gate.text();
    expect(gateHtml.includes('Sign in to view this profile.')).toBe(true);
    for(const hidden of [driverName,'PrivateSurname','+251900000021',`portrait-office-${suffix}@example.invalid`,firstUrl])
      expect(gateHtml.includes(hidden)).toBe(false);
    // Keep the viewer's own account menu independent of the driver and owner.
    const member=await auditProvider(service,'pm-'+suffix);ids.push(member.id);
    expect([actorId,ownerId]).not.toContain(member.id);
    const signOutMember=await localSupportLogin(publicPage,member.id);
    await card.getByRole('button',{name:'Remove Driver photo',exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:path.join(dir,`${info.project.name}-${kind}-account.png`),fullPage:true,scale:'css'});
    const places=checked(await service.from('place_catalog').select('id,normalized_name').in('normalized_name',['addis ababa','adama']));
    const route=['addis ababa','adama'].map(name=>{
      const place=places.find((item:{normalized_name:string})=>item.normalized_name===name);
      expect(place).toBeTruthy();
      return {placeRef:place.id};
    });
    await publishProviderCapacity({id:actorId,role:'DRIVER',driver_kind:orgId?'COMPANY':'INDEPENDENT',organization_id:orgId||null},{
      vehicleId,status:'EMPTY',acceptedLoads:'BOTH',availabilityGeometry:'ROUTE',visibility:'OPEN',
      locationSource:'DEVICE_OBSCURED',approximateLat:9.03,approximateLng:38.76,locationPrecisionKm:10,currentRoutePlaces:route
    });
    const scopedCapacity=`/api/public/capacity?provider=portrait-${suffix}&routeScope=CURRENT`;
    const ordinary=await visitor.request.get(scopedCapacity);
    expect(ordinary.ok()).toBe(true);
    expect((await ordinary.json()).items).toEqual([]);
    await publicPage.goto(`/@portrait-${suffix}`);
    await expect(publicPage.getByRole('heading',{name:kind==='company'?`Portrait Fleet ${suffix}`:driverName,exact:true})).toBeVisible();
    const providerIdentity=publicPage.locator('.provider-profile-image');await expect(providerIdentity).toHaveAttribute('data-identity-kind',kind==='company'?'company':'person');
    await expect(publicPage.getByText('Available space: 100%',{exact:true})).toHaveCount(0);
    const profileHtml=await publicPage.content();
    expect(profileHtml.includes('PrivateSurname')).toBe(false);
    expect(profileHtml.includes('+251900000021')).toBe(false);
    if(kind==='company'){
      await expect(providerIdentity.locator('img')).toHaveAttribute('alt',`Portrait Fleet ${suffix} transporter profile`);
      await expect.poll(()=>providerIdentity.locator('img').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0),{timeout:30_000}).toBe(true);
      const story=publicPage.locator('.provider-profile-about');
      await expect(story.getByRole('heading',{name:'About this transporter',exact:true})).toBeVisible();
      await expect(story.locator('p')).toHaveText(/^Road freight across regional routes\..+…$/);
      await auditOpenRecordTask(publicPage,'About this transporter','Read full story');
      const about=publicPage.getByRole('dialog',{name:'About this transporter',exact:true});
      await expect(about.getByRole('heading',{name:'About this transporter',exact:true})).toBeVisible();
      await expect(about.getByText(companyStory,{exact:true})).toBeVisible();
      await about.getByRole('button',{name:'Close',exact:true}).click();
      await expect(publicPage.locator('#provider-contacts').getByRole('link',{name:/Email/})).toHaveAttribute('href',`mailto:portrait-office-${suffix}@example.invalid`);
    }else{
      await expect(providerIdentity.locator('img')).toHaveCount(0);
      for(const hidden of ['PRIVATE-PERSONAL-HEADLINE','PRIVATE-PERSONAL-ABOUT',`portrait-office-${suffix}@example.invalid`])expect(profileHtml.includes(hidden)).toBe(false);
    }
    await publicPage.screenshot({path:info.outputPath(`${kind}-public-profile.png`),fullPage:true,scale:'css'});
    await signOutMember();await visitor.clearCookies();
    expect((await visitor.request.get(firstUrl)).status()).toBe(404);
    for(const id of new Set([ownerId,actorId]))checked(await service.auth.admin.updateUserById(id,{app_metadata:{fixture_source:'loadgistic'}}));
    expect(checked(await service.rpc('set_provider_capacity_sharing',{actor_user_id:ownerId,target_vehicle_id:vehicleId,sharing_mode:'PUBLIC'}))).toBe('PUBLIC');
    const preview=await visitor.request.get(scopedCapacity);expect(preview.ok()).toBe(true);
    // An example marker alone does not admit a vehicle to the guest dispatch roster.
    expect((await preview.json()).items).toEqual([]);
    expect((await visitor.request.get(firstUrl)).status()).toBe(200);
    if(kind==='company'){
      const roster=await visitor.request.get('/api/public/capacity?provider=sheger-freight-network-01&routeScope=CURRENT');
      expect(roster.ok()).toBe(true);
      const sample=(await roster.json()).items.find((row:{account_is_demo:boolean;assigned_driver_portrait_url?:string})=>
        row.account_is_demo===true&&row.assigned_driver_portrait_url);
      expect(sample).toBeTruthy();
      expect(sample.assigned_driver_portrait_url).not.toBe(firstUrl);
      await publicPage.goto(`/?view=private&truck=${sample.id}`);
      await expect((await dispatchVehicleDetails(publicPage)).locator('[data-identity-kind="person"] img')).toHaveAttribute('src',sample.assigned_driver_portrait_url);
    }
    // Keep the anonymous request context, but stop polling the map while we
    // exercise the connected viewer and the driver's consent lifecycle.
    await publicPage.goto('about:blank');
    networkContext=await browser.newContext({baseURL:info.project.use.baseURL,viewport:page.viewportSize()||undefined});
    const networkPage=await networkContext.newPage();
    viewer=await privateCapacityViewer(networkPage,vehicleId);
    const granted=await networkPage.request.get(`/api/business-workspaces/${viewer.workspaceId}/capacity`);
    expect(granted.ok()).toBe(true);
    const signal=(await granted.json()).items.find((row:{vehicle_id:string})=>row.vehicle_id===vehicleId);
    expect(signal?.assigned_driver_portrait_url).toBe(firstUrl);
    await networkPage.goto(`/?view=private&truck=${signal.id}`);
    try{
      const details=await dispatchVehicleDetails(networkPage);
      await expect(details.locator('[data-identity-kind="person"] img')).toHaveAttribute('src',firstUrl);
      await details.getByRole('link',{name:'Vehicle capacity profile',exact:true}).click();
    }catch(error){
      // The ordinary failure screenshot belongs to `page`, whereas this task
      // runs in a separate broker context. Preserve its own bounded diagnostic
      // before teardown removes the exact synthetic network and session.
      try{
        const current=await networkPage.request.get(`/api/business-workspaces/${viewer.workspaceId}/capacity`);
        writeFileSync(info.outputPath('private-profile-failure.json'),JSON.stringify({
          path:new URL(networkPage.url()).pathname,capacityStatus:current.status(),
          identityCount:await capacityIdentity(networkPage).count(),
          identityLinks:await capacityIdentity(networkPage).getByRole('link').allTextContents()
        },null,2),{mode:0o600});
        await networkPage.screenshot({path:info.outputPath('private-profile-failure.png'),fullPage:true});
      }catch{/* Preserve the original failure if diagnostics cannot finish. */}
      throw error;
    }
    await expect((await dispatchVehicleDetails(networkPage.locator('#vehicle'))).locator('[data-identity-kind="person"] img')).toHaveAttribute('src',firstUrl);
    expect((await networkPage.content()).includes('PrivateSurname')).toBe(false);
    await networkContext.close();networkContext=null;
    await visitor.clearCookies();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    // A forged target is rejected; the current photo and bytes remain available.
    const forged=await post(page,{command:'REMOVE',actor_user_id:randomUUID()});expect(new URL(forged.url).searchParams.get('error')).toContain('not available');
    expect((await visitor.request.get(firstUrl)).status()).toBe(200);
    // The forged request used fetch. The original dialog must still show
    // this driver's unchanged photo, without a reload hiding any regression.
    await expect(photo).toHaveAttribute('src',firstUrl);
    await input.setInputFiles({name:'broken.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not an image')});await consent.check();
    await submitPhoto(page,card.getByRole('button',{name:'Replace Driver photo',exact:true}));
    await expect(page.getByRole('alert').filter({hasText:'valid, still'})).toBeVisible();await openPortrait(page);await expect(photo).toHaveAttribute('src',firstUrl);
    const replacement=await sharp({create:{width:480,height:640,channels:3,background:'#ca962d'}}).png().toBuffer();
    await input.setInputFiles({name:'replacement.png',mimeType:'image/png',buffer:replacement});await consent.check();
    await submitPhoto(page,card.getByRole('button',{name:'Replace Driver photo',exact:true}));
    await expect(page.getByRole('status').filter({hasText:'Photo updated.'})).toBeVisible();await openPortrait(page);
    const nextUrl=(await photo.getAttribute('src'))!;expect(nextUrl).not.toBe(firstUrl);
    const replacementStarted=Date.now();let replacementStage='READ_RETIRED';const replacementObserved:any={};
    try{
      const oldStatus=(await visitor.request.get(firstUrl)).status();replacementObserved.retiredStatus=oldStatus;
      replacementStage='READ_REPLACEMENT';const newStatus=(await visitor.request.get(nextUrl)).status();replacementObserved.replacementStatus=newStatus;
      replacementStage='VERIFY_REPLACEMENT';await test.step(`portrait: replacement HTTP old=${oldStatus} new=${newStatus}`,async()=>{
        expect(oldStatus,'The retired portrait must stop being publicly accessible').toBe(404);
        expect(newStatus,'The replacement portrait must be publicly accessible').toBe(200);
      });
    }catch(error){
      replacementObserved.readMs=Date.now()-replacementStarted;
      const evidence=focusedBrowserEvidence({title:info.title,project:info.project.name,stage:replacementStage,error,elapsedMs:replacementObserved.readMs,observations:replacementObserved});
      if(evidence)console.log('CI_BROWSER_FOCUSED_EVIDENCE '+JSON.stringify(evidence));throw error;
    }
    checked(await service.from('profiles').update({active:false}).eq('id',actorId));
    expect((await visitor.request.get(nextUrl)).status()).toBe(404);expect((await post(page,{command:'REMOVE'})).status).toBe(401);
    checked(await service.from('profiles').update({active:true}).eq('id',actorId));
    await page.reload();await openPortrait(page);await submitPhoto(page,card.getByRole('button',{name:'Remove Driver photo',exact:true}));
    await expect(page.getByRole('status').filter({hasText:'Driver photo removed.'})).toBeVisible();await openPortrait(page);await expect(photo).toHaveCount(0);
    expect((await visitor.request.get(nextUrl)).status()).toBe(404);
    await localSupportLogin(publicPage,ownerId);
    await publicPage.goto(`/@portrait-${suffix}`);
    await expect(providerIdentity).toBeVisible();
    if(kind==='company')await expect(providerIdentity.locator('img')).toHaveAttribute('src',/\/api\/public\/providers\/portrait-/);
    expect(checked(await service.from('driver_portrait_uploads').select('id').eq('user_id',actorId))).toHaveLength(0);
    if(kind==='company'){
      expect(checked(await service.from('company_pages').select('profile_image_path').eq('id',companyPageId).single()).profile_image_path).toBe(providerImagePath);
      // The transporter owner is already signed in on publicPage. Keep
      // the driver and owner sessions independent through deletion.
      const business=await openBusiness(publicPage);
      await submitPhoto(publicPage,business.locator('.provider-image-editor').getByRole('button',{name:'Remove',exact:true}),'/api/company-page/image');
      await expect(publicPage.getByRole('status').filter({hasText:'Transporter photo removed.'})).toBeVisible();
      expect(checked(await service.from('company_pages').select('profile_image_path').eq('id',companyPageId).single()).profile_image_path).toBeNull();
      expect((await visitor.request.get(providerPreviewUrl)).status()).toBe(404);
      const imagePath=`/api/public/providers/portrait-${suffix}/image`;
      expect((await visitor.request.get(imagePath)).status()).toBe(404);
      await visitor.clearCookies();
      expect((await visitor.request.get(imagePath)).status()).toBe(404);
    }
    await page.context().clearCookies();await page.goto('/about');expect((await post(page,{command:'REMOVE'})).status).toBe(401);
  }
  async function cleanupPortrait(){
    if(networkContext)await networkContext.close().catch(()=>{});
    if(viewer)await viewer.cleanup();
    await visitor.close().catch(()=>{});
    await publication?.cleanup();
    if(actorId){
      const uploads=checked(await service.from('driver_portrait_uploads').select('file_path').eq('user_id',actorId));
      for(const row of uploads)await removePrivateUpload(row.file_path);
      checked(await service.from('driver_portrait_uploads').delete().eq('user_id',actorId));
      checked(await service.from('verification_requests').delete().eq('submitted_by',actorId));
    }
    if(vehicleId){
      checked(await service.from('capacities').delete().eq('vehicle_id',vehicleId));
      checked(await service.from('driver_vehicle_assignments').delete().eq('vehicle_id',vehicleId));
      checked(await auditDeleteVehicles(service,'id',vehicleId));
    }
    if(companyPageId){
      const pageImage=checked(await service.from('company_pages').select('profile_image_path').eq('id',companyPageId).maybeSingle());
      if(pageImage?.profile_image_path)await removePrivateUpload(pageImage.profile_image_path);
    }
    if(ids.length)checked(await service.from('audit_logs').delete().in('actor_user_id',ids));
    if(orgId)checked(await service.from('organizations').delete().eq('id',orgId));
    for(const id of ids)checked(await service.auth.admin.deleteUser(id));
  }
});

// The form follows a 303 to a streamed account page. Wait for the
// response to this form submission before checking its confirmation.
async function submitPhoto(page:Page,button:Locator,endpoint='/api/account/portrait'){
 const [destination]=await Promise.all([
  page.waitForResponse(response=>{
   const request=response.request(),previous=request.redirectedFrom();
   return request.isNavigationRequest()&&request.method()==='GET'&&previous?.method()==='POST'
    &&new URL(previous.url()).pathname===endpoint;
  },{timeout:30_000}),
  button.click({timeout:10_000,noWaitAfter:true})
 ]);
 expect(destination.status()).toBe(200);
 expect(await destination.finished()).toBeNull();
}
