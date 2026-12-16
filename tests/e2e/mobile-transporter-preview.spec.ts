import {test,expect} from './browser-test';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localMailpitNumericCode} from './mailpit-helper';
import {execFileSync} from 'node:child_process';

const preview='http://localhost:8084';
test.use({trace:'off',screenshot:'off'});

test('Expo visitors explore transporter roles and search public logistics profiles',async({page},info)=>{
 test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
 test.setTimeout(90_000);
 const privateCalls:string[]=[];
 page.on('request',request=>{
  const path=new URL(request.url()).pathname;
  if(/\/api\/(?:(?:public\/logistics-directory\/)?connection|mobile\/network|account-connections|account-vehicle-shares)/.test(path))privateCalls.push(path);
 });
 await page.setViewportSize({width:320,height:730});
 await page.goto(preview);
 await page.getByRole('tab',{name:'For Transporters',exact:true}).click();
 await expect(page.getByText('Example workspace · Sign in to make changes',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Hino 500',exact:true}).click();
 await expect(page.getByText('Abdi Yusuf',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'View capacity',exact:true}).click();
 await expect(page.getByText(/25% space available/)).toBeVisible();
 await page.getByRole('tab',{name:'Manage partners',exact:true}).click();
 await expect(page.getByText('Exclusive share',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Multi Fleet Operator',exact:true}).click();
 await page.getByRole('radio',{name:'Self-Managed Driver',exact:true}).click();
 await expect(page.getByRole('tab',{name:'My capacity',exact:true})).toHaveAttribute('aria-selected','true');
 await page.getByRole('tab',{name:'Current location',exact:true}).click();
 await expect(page.getByText(/Within 10 km of Addis Ababa/)).toBeVisible();
 await page.screenshot({path:info.outputPath('expo-transporter-preview-320.png'),scale:'css'});
 await page.getByRole('tab',{name:'Find logistics providers',exact:true}).click();
 const search=page.getByRole('textbox',{name:'Search',exact:true});
 await search.fill('@example-network-broker');
 const example=page.getByRole('link',{name:/@example-network-broker/});
 await expect(example).toBeVisible({timeout:25_000});
 const showExamples=page.getByRole('switch',{name:'Show example profiles',exact:true});
 await showExamples.click();await expect(page.getByText('No logistics providers found',{exact:true})).toBeVisible();
 await showExamples.click();await example.click();
 await expect(page.getByText('@example-network-broker',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Call logistics provider',exact:true})).toHaveCount(0);
 await page.screenshot({path:info.outputPath('expo-logistics-public-profile-320.png'),scale:'css'});
 await page.getByRole('button',{name:'Back',exact:true}).click();
 await expect(search).toHaveValue('@example-network-broker');
 await example.click();
 await page.getByRole('button',{name:'Sign in to connect',exact:true}).click();
 await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
 expect(new URL(page.url()).searchParams.get('from')).toBe('partner-discovery');
 expect(privateCalls).toEqual([]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test.describe('signed-in Expo logistics connections',()=>{
 test('the public profile resumes after sign-in and requests only the chosen connection',async({page},info)=>{
  test.skip(info.project.name!=='mobile-chromium','Phone Expo browser workflow');
  test.setTimeout(120_000);
  const service=localAuditService(),handle='example-network-broker';
  const actor=await auditProvider(service,'native-logistics-connection');
  if(!/^[0-9a-f-]{36}$/.test(actor.id))throw Error('INVALID_AUDIT_ACTOR');
  try{
   await page.goto(`${preview}/logistics-provider?${new URLSearchParams({handle})}`);
   await page.getByRole('button',{name:'Sign in to connect',exact:true}).click();
   await page.getByLabel('Email',{exact:true}).fill(actor.email);
   const since=Date.now();
   await page.getByRole('button',{name:'Send code',exact:true}).click();
   await page.getByLabel('Sign-in code',{exact:true}).fill(await localMailpitNumericCode(actor.email,since,['Your Loadgistic sign-in code','Your Loadgistic signup code']));
   await page.getByRole('button',{name:'Sign in',exact:true}).last().click();
   await expect(page).toHaveURL(url=>url.pathname==='/logistics-partner'&&url.searchParams.get('handle')===handle,{timeout:30_000});
   const request=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/public/logistics-directory/connection'&&response.request().method()==='POST');
   await page.getByRole('button',{name:'Request connection',exact:true}).click();
   expect((await request).status()).toBe(200);
   await expect(page.getByText('Connection pending',{exact:true})).toBeVisible();
   const relation=checked(await service.rpc('logistics_directory_connection',{actor_user_id:actor.id,target_handle:handle,request_connection:false}));
   expect(relation).toEqual({status:'PENDING',canRequest:false});
   const restored=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/mobile/auth/refresh',{timeout:25_000});
   await page.reload();
   expect((await restored).status()).toBe(200);
   await expect(page.getByText('Connection pending',{exact:true})).toBeVisible({timeout:25_000});
   await page.getByRole('tab',{name:'Manage partners',exact:true}).click();
   await page.getByRole('tab',{name:'Business partners',exact:true}).click();
   await page.getByRole('button',{name:'Find a known account',exact:true}).click();
   await expect(page.getByRole('textbox',{name:'Find businesses',exact:true})).toBeVisible();
  }finally{
   await page.goto('about:blank').catch(()=>{});
   checked(await service.from('audit_logs').delete().eq('actor_user_id',actor.id));
   // Service roles cannot delete relationships. Remove only this local synthetic actor's request.
   execFileSync('docker',['exec','supabase_db_loadgistic-local','psql','-X','-q','-v','ON_ERROR_STOP=1','-U','postgres','-d','postgres','-c',`DELETE FROM public.account_connections WHERE requested_by='${actor.id}'::uuid AND recipient_kind='BUSINESS' AND recipient_id=(SELECT id FROM public.business_workspaces WHERE handle='example-network-broker')`],{timeout:20_000,stdio:'pipe'});
   checked(await service.auth.admin.deleteUser(actor.id));
  }
 });
});
