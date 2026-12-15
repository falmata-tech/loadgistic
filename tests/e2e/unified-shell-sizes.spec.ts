import {signupBenefits} from '../../src/lib/platform-copy.js';
import {test,expect} from './browser-test';
import {auditProvider,checked,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';
import {readFileSync} from 'node:fs';

const widths=[320,390,768,1024,1440,1920];

test('account choices reveal concise benefits without crowding phone signup',async({page},info)=>{
 test.setTimeout(90_000);
 for(const width of [320,390,1440]){
  await page.setViewportSize({width,height:760});
  await page.goto('/signup');
  const story=page.getByRole('complementary',{name:'About Loadgistic'});
  await expect(page.getByLabel('Email',{exact:true})).toBeInViewport({ratio:0.95});
  await expect(page.getByRole('button',{name:'Email me a code'})).toBeInViewport({ratio:0.95});
  if(width===1440){
   await expect(story).toBeVisible();
   await expect(story.locator('div[aria-hidden="true"]')).toHaveCSS('background-image',/transport-partnerships-v2\.webp/);
   expect((await page.request.get('/marketing/transport-partnerships-v2.webp')).ok()).toBeTruthy();
  }else{
   await expect(story).toBeHidden();
  }
  const providerChoice=page.getByRole('radio',{name:'Manage vehicles and share capacity'});
  const businessChoice=page.getByRole('radio',{name:'Plan freight with your transporters'});
  await expect(providerChoice).toHaveAttribute('value','PROVIDER');
  await expect(businessChoice).toHaveAttribute('value','BUSINESS');
  await expect(providerChoice).toBeChecked();
  await expect(page.getByText(signupBenefits.provider[2])).toBeVisible();
  await businessChoice.check();
  await expect(page.getByText(signupBenefits.business[0])).toBeVisible();
  await providerChoice.check();
  await expect(page.getByText(signupBenefits.business[0])).toBeHidden();
  await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
  await expect(page.getByRole('link',{name:'See how Loadgistic works'})).toHaveAttribute('href','/about');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth),`signup overflow at ${width}px`).toBeLessThanOrEqual(width+1);
  await page.screenshot({path:info.outputPath(`signup-benefits-${width}.png`)});
  if(width===1440){
   await providerChoice.press('ArrowUp');
   await expect(businessChoice).toBeFocused();
   await expect(businessChoice).toBeChecked();
   await expect(businessChoice.locator('..')).toHaveCSS('outline-style','solid');
   await businessChoice.press('ArrowDown');
   await expect(providerChoice).toBeChecked();
   await providerChoice.press('Tab');
   await expect(page.getByLabel('Email',{exact:true})).toBeFocused();
  }
 }
 await page.setViewportSize({width:320,height:760});
 for(const locale of ['am','om']){
  await page.locator('.language-picker select:visible').selectOption(locale);
  const catalog=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  await expect(page.getByText(catalog[signupBenefits.provider[2]])).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth),`${locale} signup overflow`).toBeLessThanOrEqual(321);
  await page.screenshot({path:info.outputPath(`signup-benefits-${locale}-320.png`)});
 }
});

test('Expo signup presents the same account benefits on a narrow phone',async({page},info)=>{
 test.setTimeout(90_000);
 await page.setViewportSize({width:320,height:760});
 await page.goto('http://localhost:8084/signup');
 await expect(page.getByLabel('Email',{exact:true})).toBeInViewport({ratio:0.95});
 await expect(page.getByRole('button',{name:'Send code'})).toBeInViewport({ratio:0.95});
 await expect(page.getByRole('radio',{name:'Plan freight with your transporters'})).toBeVisible();
 await expect(page.getByRole('radio',{name:'Manage vehicles and share capacity'})).toHaveAttribute('aria-checked','true');
 await expect(page.getByText(signupBenefits.provider[2])).toBeVisible();
 await page.getByRole('radio',{name:'Plan freight with your transporters'}).click();
 await expect(page.getByText(signupBenefits.business[0])).toBeVisible();
 await page.getByRole('radio',{name:'Manage vehicles and share capacity'}).click();
 await expect(page.getByText(signupBenefits.provider[2])).toBeVisible();
 await expect(page.getByText(signupBenefits.business[0])).toHaveCount(0);
 await expect(page.getByRole('link',{name:'See how Loadgistic works'})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
 await page.screenshot({path:info.outputPath('expo-signup-benefits-320.png')});
});

test('account entry and signed-in navigation remain usable across phone, tablet and desktop widths',async({page},info)=>{
 test.setTimeout(150_000);
 await page.setViewportSize({width:widths[0],height:760});
 await page.goto('/signup');
 for(const width of widths){
  await page.setViewportSize({width,height:width<=390?760:900});
  await expect(page.getByRole('heading',{name:'Create an account'})).toBeVisible();
  await expect(page.getByRole('radio',{name:'Manage vehicles and share capacity'})).toBeVisible();
  await expect(page.getByText(signupBenefits.provider[2])).toBeVisible();
  await page.getByRole('radio',{name:'Plan freight with your transporters'}).check();
  await expect(page.getByText(signupBenefits.business[0])).toBeVisible();
  await page.getByRole('radio',{name:'Manage vehicles and share capacity'}).check();
  await expect(page.getByText(signupBenefits.business[0])).toBeHidden();
  await expect(page.getByRole('link',{name:'See how Loadgistic works'})).toHaveAttribute('href','/about');
  await expect(page.getByRole('link',{name:'Sign in'}).last()).toBeVisible();
  const documentWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
  expect(documentWidth,`signup horizontal overflow at ${width}px`).toBeLessThanOrEqual(width+1);
  if([320,390,1440].includes(width))await page.screenshot({path:info.outputPath(`signup-${width}.png`)});
 }
 const service=localAuditService();
 const identity=await auditProvider(service,'shell-sizes');
 try{
 await localSupportLogin(page,identity.id);
 await page.goto('/app/network');
 for(const width of widths){
  await page.setViewportSize({width,height:width<=390?760:900});
  await expect(page.locator('header.unified-site-header')).toBeVisible();
  const nav=page.getByRole('navigation',{name:width<=760?'Mobile navigation':'Site navigation'});
  await expect(nav).toBeVisible();
  const metrics=await page.evaluate(()=>({documentWidth:document.documentElement.scrollWidth,viewportWidth:window.innerWidth}));
  if(metrics.documentWidth>metrics.viewportWidth+1){
   const offenders=await page.evaluate(()=>Array.from(document.querySelectorAll('body *')).map(element=>({tag:element.tagName,classes:typeof element.className==='string'?element.className.slice(0,70):'',right:Math.round(element.getBoundingClientRect().right)})).filter(item=>item.right>window.innerWidth+1).slice(0,12));
   console.log('Horizontal overflow elements',width,offenders);
  }
  expect(metrics.documentWidth,`workspace horizontal overflow at ${width}px`).toBeLessThanOrEqual(metrics.viewportWidth+1);
  if(width<=760){
   const home=await nav.getByRole('link',{name:'Home',exact:true}).boundingBox();
   const more=await nav.getByRole('button',{name:'More'}).boundingBox();
   expect(home&&more&&Math.abs(home.y-more.y)<3,`bottom navigation wrapped at ${width}px`).toBeTruthy();
  }
  if([320,768,1440].includes(width))await page.screenshot({path:info.outputPath(`workspace-${width}.png`)});
 }
 }finally{
  await page.goto('about:blank');
  checked(await service.from('audit_logs').delete().eq('actor_user_id',identity.id));
  checked(await service.auth.admin.deleteUser(identity.id));
 }
});
