import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const migration=fs.readFileSync('supabase/migrations/045_managed_provider_signup.sql','utf8');
const eligibilityMigration=fs.readFileSync('supabase/migrations/060_provider_signup_eligibility.sql','utf8');
const profileAuthorityMigration=fs.readFileSync('supabase/migrations/061_lock_profile_authority.sql','utf8');
const reconciliationMigration=fs.readFileSync('supabase/migrations/065_reconcile_prebootstrap_auth_profiles.sql','utf8');
const requiredPlanMigration=fs.readFileSync('supabase/migrations/072_required_plan_catalog.sql','utf8');
const route=fs.readFileSync('src/app/api/applications/route.ts','utf8');
const google=fs.readFileSync('src/app/api/applications/google/route.ts','utf8');
const otpRequest=fs.readFileSync('src/app/api/applications/email-otp/request/route.ts','utf8');
const otpVerify=fs.readFileSync('src/app/api/applications/email-otp/verify/route.ts','utf8');
const callback=fs.readFileSync('src/app/api/auth/callback/route.ts','utf8');
const page=fs.readFileSync('src/app/apply/page.tsx','utf8');
const detailsForm=fs.readFileSync('src/components/provider-signup-details-form.tsx','utf8');
const accessPage=fs.readFileSync('src/app/login/page.tsx','utf8');

test('managed signup has two canonical models and accepts the former owner-operator alias without a password',async()=>{
  const {normalizeProviderSignupInput}=await import('../src/lib/provider-signup.js');
  for(const applicationType of ['TRANSPORT_COMPANY','OWNER_OPERATOR','SELF_MANAGED_DRIVER']){
    const result=normalizeProviderSignupInput({
      name:'Aster Bekele',businessName:'Aster Transport',phone:'+251 911 000 000',applicationType
    });
    assert.equal(result.ok,true);
    assert.equal(result.input.applicationType,applicationType==='OWNER_OPERATOR'?'SELF_MANAGED_DRIVER':applicationType);
  }
  assert.equal(normalizeProviderSignupInput({name:'Aster',businessName:'Aster Transport',phone:'+251911000000',applicationType:'COMPANY_DRIVER'}).ok,false);
  assert.doesNotMatch(page+detailsForm,/name="password"|type="password"/i);
  assert.doesNotMatch(accessPage,/Continue with Google/i);
  assert.match(accessPage,/Email me a code/i);
  assert.doesNotMatch(page+detailsForm,/Continue with Google|Email me a code/i);
  assert.match(page,/ProviderSignupDetailsForm/);assert.match(detailsForm,/provider-details-form/i);
});

test('public signup supports explicit transporter categories while keeping old payloads compatible',async()=>{
  const {normalizePublicProviderSignupInput,FLEET_REVIEW_REQUIRED}=await import('../src/lib/provider-signup.js');
  const publicInput={firstName:'Aster',lastName:'Bekele',phone:'+251911000000'};
  for(const details of [
    {applicationType:'TRANSPORT_COMPANY',accountName:'Aster Transport',handle:'aster-transport',businessName:'Aster Transport'},
    {applicationType:'TRANSPORT_COMPANY',businessName:'Aster Transport'},
    {applicationType:'TRANSPORT_PROVIDER',businessName:'Aster Transport',drivesTruck:false}
  ])assert.deepEqual(normalizePublicProviderSignupInput({...publicInput,...details}),{ok:false,error:FLEET_REVIEW_REQUIRED});
  for(const details of [
    {applicationType:'TRANSPORT_PROVIDER',accountName:'Aster Transport',handle:'aster-transport',drivesTruck:true},
    {applicationType:'TRANSPORT_PROVIDER',accountName:'Aster Transport',handle:'aster-transport',drivesTruck:false},
    {applicationType:'OWNER_OPERATOR'},
    {applicationType:'SELF_MANAGED_DRIVER'}
  ])assert.equal(normalizePublicProviderSignupInput({...publicInput,...details}).input?.applicationType,'SELF_MANAGED_DRIVER');
  const explicit={...publicInput,applicationType:'TRANSPORT_PROVIDER',accountName:'Aster Transport',handle:'aster-transport',drivesTruck:false};
  for(const transporterType of ['FLEET_TRANSPORTER','OWNER_OPERATOR','SELF_MANAGED_DRIVER']){
    const result=normalizePublicProviderSignupInput({...explicit,transporterType});
    assert.equal(result.ok,true);
    assert.equal(result.input.transporterType,transporterType);
    assert.equal(result.input.applicationType,transporterType==='FLEET_TRANSPORTER'?'TRANSPORT_COMPANY':transporterType);
    assert.equal(result.input.drivesTruck,transporterType!=='FLEET_TRANSPORTER');
  }
  for(const transporterType of ['','COMPANY_DRIVER','TRANSPORT_COMPANY',null,[],true])
    assert.deepEqual(normalizePublicProviderSignupInput({...explicit,transporterType}),{ok:false,error:'Choose your transporter type.'});
  assert.equal(normalizePublicProviderSignupInput({...explicit,applicationType:'OWNER_OPERATOR',transporterType:'OWNER_OPERATOR'}).ok,false);
  assert.equal(normalizePublicProviderSignupInput({...publicInput,applicationType:'TRANSPORT_PROVIDER',transporterType:'OWNER_OPERATOR',drivesTruck:true}).ok,false);
  for(const entry of [route,fs.readFileSync('src/app/api/mobile/onboarding/route.ts','utf8')]){
    assert.match(entry,/normalizePublicProviderSignupInput\(/);
    assert.ok(entry.indexOf('normalizePublicProviderSignupInput(')<entry.indexOf('await prepareManagedProviderSignup('));
  }
});

test('signup handoff is signed, short lived, and keeps the account email private',async()=>{
  const previous=process.env.SESSION_SECRET;
  process.env.SESSION_SECRET='provider-signup-test-secret-longer-than-32-characters';
  try{
    const {createProviderSignupHandoff,maskedProviderSignupEmail,readProviderSignupHandoff}=await import('../src/lib/provider-signup.js');
    const token=createProviderSignupHandoff(' New.Provider@Example.com ');
    const handoff=readProviderSignupHandoff(token);
    assert.equal(handoff.email,'new.provider@example.com');
    assert.ok(handoff.expiresAt>Date.now());
    assert.equal(maskedProviderSignupEmail(handoff.email),'ne••••••@example.com');
    assert.equal(readProviderSignupHandoff(`${token}altered`),null);
    assert.equal(readProviderSignupHandoff(createProviderSignupHandoff()).email,null);
  }finally{
    if(previous===undefined)delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET=previous;
  }
});

test('signup intent and provisioning commands are server-only and authority activates last',()=>{
  assert.match(migration,/provider_signup_intents[\s\S]*token_digest text not null unique/i);
  assert.match(migration,/expires_at>now\(\)[\s\S]*for update/i);
  assert.match(migration,/after insert on auth\.users/i);
  assert.match(migration,/values\(new\.id[\s\S]*'DRIVER',false/i);
  assert.match(migration,/insert into public\.company_pages/i);
  assert.match(migration,/insert into public\.applications/i);
  const activation=migration.indexOf('update public.profiles set');
  assert.ok(activation>migration.indexOf('insert into public.applications'));
  assert.match(migration,/role=target_role,active=true/i);
  for(const signature of [
    'prepare_provider_signup_intent(text,text,text,text,text,text,timestamptz)',
    'complete_provider_signup(uuid,text)'
  ]){
    assert.ok(migration.toLowerCase().includes(`revoke all on function public.${signature} from public,anon,authenticated`));
    assert.ok(migration.toLowerCase().includes(`grant execute on function public.${signature} to service_role`));
  }
  assert.doesNotMatch(migration,/grant execute on function public\.complete_provider_signup\(uuid,text\) to (?:anon|authenticated)/i);
  assert.match(eligibilityMigration,/revoke all on function public\.complete_provider_signup\(uuid,text\) from service_role/i);
  assert.match(eligibilityMigration,/grant execute on function public\.complete_eligible_provider_signup\(uuid,text\) to service_role/i);
  for(const association of ['applications','provider_profiles','organization_members','drivers','driver_permissions','driver_vehicle_assignments','support_agent_profiles']){
    assert.match(eligibilityMigration,new RegExp(`not exists\\(select 1 from public\\.${association}`,'i'));
  }
  assert.match(eligibilityMigration,/profile\.active=false[\s\S]*profile\.role::text='DRIVER'/i);
  assert.match(eligibilityMigration,/raw_app_meta_data->>'provisioned_by'/i);
  assert.match(profileAuthorityMigration,/drop policy if exists "profiles own update" on public\.profiles/i);
  assert.match(profileAuthorityMigration,/revoke insert,update,delete,truncate,references,trigger on table public\.profiles from anon,authenticated/i);
  assert.match(reconciliationMigration,/identity\.email_confirmed_at is not null/i);
  assert.match(reconciliationMigration,/not exists\(select 1 from public\.profiles record where record\.id=identity\.id\)/i);
  assert.match(reconciliationMigration,/raw_app_meta_data->>'role'/i);
  assert.match(reconciliationMigration,/raw_app_meta_data->>'provisioned_by'/i);
  for(const association of ['applications','provider_profiles','organization_members','drivers','driver_permissions','driver_vehicle_assignments','support_agent_profiles']){
    assert.match(reconciliationMigration,new RegExp(`not exists\\(select 1 from public\\.${association}`,'i'));
  }
  assert.match(reconciliationMigration,/'DRIVER'::public\.user_role[\s\S]*false/i);
});

test('the historical plan catalogue migration remains idempotent for retained records',()=>{
  for(const [code,audience] of [
    ['BUSINESS_CAPACITY','BUSINESS'],
    ['FLEET_DEMAND','TRANSPORTER'],
    ['SELF_MANAGED_DRIVER','DRIVER']
  ]){
    assert.match(requiredPlanMigration,new RegExp(`'${code}'[\\s\\S]*?'${audience}'`));
  }
  assert.match(requiredPlanMigration,/on conflict\(code\) do nothing/i);
  assert.doesNotMatch(requiredPlanMigration,/on conflict[\s\S]*do update/i);
});

test('public signup proves identity first and provisions only after an authenticated details submission',()=>{
  assert.match(google,/MANAGED_SIGNUP_MAX_AGE_SECONDS/);
  assert.match(google,/scopes:'openid email profile'/);
  assert.match(google,/createProviderSignupHandoff\(\)/);
  assert.match(google,/createManagedOAuthHandoff\('ACCESS',data\.flowId\)/);
  assert.match(otpRequest,/shouldCreateUser:true/);
  assert.match(otpRequest,/emailRedirectTo:callbackUrl/);
  assert.match(otpRequest,/createProviderSignupHandoff\(email\)/);
  assert.match(otpVerify,/verifyOtp\(\{email:handoff\.email,token:code,type:'signup'\}\)/);
  assert.match(otpVerify,/verifyOtp\(\{email:handoff\.email,token:code,type:'email'\}\)/);
  assert.match(otpVerify,/authenticatedEmail!==handoff\.email/);
  assert.match(otpVerify,/audience==='PROVIDER'\?'\/apply':businessEntry\?networkWorkspaceHref\(continuation,true\):'\/signup\?verified=1'/);
  assert.match(callback,/readProviderSignupHandoff/);
  assert.match(callback,/authenticatedEmail!==signupHandoff\.email/);
  assert.match(callback,/\/workspaces/);
  assert.doesNotMatch(callback,/completeManagedProviderSignup/);
  assert.match(route,/prepareManagedProviderSignup/);
  assert.match(route,/client\.auth\.getUser\(\)/);
  assert.match(route,/handoff\.email&&authenticatedEmail!==handoff\.email/);
  assert.match(route,/managedProviderSignupEligible\(data\.user\.id\)/);
  assert.match(route,/completeManagedProviderSignup/);
  assert.doesNotMatch(route,/createBusinessApplication|@\/lib\/repository/);
  assert.match(route,/clearSignupCookie/);
});
