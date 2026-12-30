import {test,expect} from './browser-test';
import type {Page} from 'playwright-core';
import {createClient} from '@supabase/supabase-js';
import {createChunks} from '@supabase/ssr/dist/main/utils/chunker.js';
import {localAuditService,checked} from './audit-helpers';
test('public map keeps useful controls without decorative or false-live labels',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(60000);await page.goto('/');await expect(page.locator('.leaflet-container')).toBeVisible({timeout:30000});await expect(page.getByText('Ethiopia capacity · East Africa view',{exact:true})).toHaveCount(0);
 await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible({timeout:30000});
 await page.screenshot({path:info.outputPath('map-copy.png'),fullPage:true});
});

test('copy polish keeps admin, member and transporter profile controls usable',async({page}:{page:Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(120000);page.setDefaultTimeout(15000);const service=localAuditService(),sessions:Array<ReturnType<typeof createClient>>=[];
 async function login(role:string){
  const actor=checked(await service.from('profiles').select('id').eq('active',true).eq('role',role).limit(1).single()),identity=checked(await service.auth.admin.getUserById(actor.id)).user;
  const link=checked(await service.auth.admin.generateLink({type:'magiclink',email:identity.email!})),url=process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});sessions.push(client);
  const result=await client.auth.verifyOtp({token_hash:link.properties.hashed_token,type:'magiclink'});expect(result.error).toBeNull();await page.context().clearCookies();
  await page.context().addCookies(createChunks(`sb-${new URL(url).hostname.split('.')[0]}-auth-token`,'base64-'+Buffer.from(JSON.stringify(result.data.session)).toString('base64url')).map(cookie=>({...cookie,url:'http://127.0.0.1:3100',sameSite:'Lax' as const})));
 }
 try{
  await login('ADMIN');await page.goto('/admin');await expect(page.getByRole('heading',{name:'Platform overview',exact:true})).toBeVisible();await expect(page.getByText('Platform data',{exact:true})).toHaveCount(0);await page.screenshot({path:info.outputPath('admin-overview.png'),fullPage:true});
  await page.goto('/admin/operations');await expect(page.getByText(/Credentials, sessions, tracking secrets/)).toHaveCount(0);await page.screenshot({path:info.outputPath('admin-records.png'),fullPage:true});
  await page.goto('/admin/support');await expect(page.getByRole('heading',{name:'Support',exact:true})).toBeVisible();await expect(page.getByText('Assisted matching capacity',{exact:true})).toHaveCount(0);
  await login('TRANSPORTER');await page.goto('/app/home/vehicles');await expect(page.getByTestId('provider-home')).toHaveAttribute('data-view','vehicles');await expect(page.getByRole('region',{name:'Fleet map',exact:true})).toBeVisible();await expect(page.getByText('Operating priorities',{exact:true})).toHaveCount(0);await page.screenshot({path:info.outputPath('provider-home.png'),fullPage:true});
  await page.goto('/app/network');await expect(page.getByText('Lets our Assisted matching team consider this truck when a visitor asks for help.',{exact:true})).toHaveCount(0);await page.screenshot({path:info.outputPath('provider-network.png'),fullPage:true});
  // Use the managed seed, not an arbitrary published synthetic profile left by a manual preview.
  const org=checked(await service.from('organizations').select('id,handle').eq('handle','blueline-transport').single());
  expect(checked(await service.from('company_pages').select('published').eq('organization_id',org.id).single()).published).toBe(true);
  await page.goto(`/@${org.handle}`);
  await expect(page.getByTestId('transporter-directory').locator('.leaflet-container')).toBeVisible();
  await expect(page.locator('.provider-fleet-disclosure')).toHaveCount(0);
  await expect(page.getByText('Active fleet',{exact:true})).toHaveCount(0);
  await expect(page.locator('.ethiopia-map-label')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:info.outputPath('provider-map.png'),fullPage:true});
 }finally{for(const session of sessions)await session.auth.signOut({scope:'local'});}
});
