import {auditOpenRecordTask} from './audit-helpers';
import {readFileSync} from 'node:fs';
import {test,expect} from './browser-test';
import {openCapacityFilterDialog} from './capacity-drawer-helper';
import {calendarDay} from '../../src/lib/date-calendar';
import {expandPhoneDirectoryDetails} from './directory-filter-helper';

const languages=[['am','ስለ Loadgistic'],['om','Waa’ee Loadgistic'],['so','Ku saabsan Loadgistic'],['en','About Loadgistic']] as const;

test('journey time selection shows the Gregorian weekday while picking and submits the same date and clock',async({page},info)=>{
 const phone=info.project.name.includes('mobile');
 await page.setViewportSize(phone?{width:320,height:640}:{width:1280,height:800});
 let year=new Date().getUTCFullYear()+1;
 while(new Date(Date.UTC(year,1,29)).getUTCMonth()!==1)year++;
 const initial=`${year}-02-29`,chosen=`${year}-03-01`;
 const full=(iso:string)=>new Intl.DateTimeFormat('en-US',{calendar:'gregory',timeZone:'UTC',weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(new Date(iso+'T12:00:00Z'));
 await page.goto('/?view=private&geometry=ROUTE&departAfter='+initial+'T09%3A15&arriveBy='+chosen+'T16%3A00',{waitUntil:'domcontentloaded'});
 const filter=await openCapacityFilterDialog(page,'availability');

 const field=filter.getByRole('group',{name:'Depart after',exact:true});
 const date=field.locator('.date-picker-trigger'),clock=field.getByRole('group',{name:'Time',exact:true}),hour=clock.getByLabel('Hour'),minute=clock.getByLabel('Minute'),period=clock.getByLabel('AM/PM');
 await expect(date).toHaveText(calendarDay(initial,'en').label);await expect(hour).toHaveValue('9');await expect(minute).toHaveValue('15');await expect(period).toHaveValue('AM');
 const journey=filter.getByRole('group',{name:'Journey times (optional)',exact:true});
 const arrival=journey.getByRole('group',{name:'Arrive by',exact:true});
 const arrivalClock=arrival.getByRole('group',{name:'Time',exact:true});
 for(const [input,minWidth] of [[hour,44],[minute,50],[period,62],[arrivalClock.getByLabel('AM/PM'),62]] as const){
  const box=await input.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(minWidth);
  expect(box?.height).toBeGreaterThanOrEqual(44);
 }
 const [dateBox,hourBox]=await Promise.all([date.boundingBox(),hour.boundingBox()]);
 expect(dateBox).not.toBeNull();expect(hourBox).not.toBeNull();
 if(phone)expect(hourBox!.y).toBeGreaterThanOrEqual(dateBox!.y+dateBox!.height);
 else expect(hourBox!.x).toBeGreaterThanOrEqual(dateBox!.x+dateBox!.width);
 expect(await filter.evaluate((el:Element)=>getComputedStyle(el,'::backdrop').backgroundColor)).toBe('rgba(11, 29, 58, 0.14)');
 await journey.evaluate((el:Element)=>el.scrollIntoView({block:'center'}));
 await page.screenshot({path:info.outputPath('dispatch-journey-fields.png'),scale:'css'});
 await date.click();
 const picker=page.getByRole('dialog',{name:'Choose date',exact:true});
 await expect(picker.locator('.date-picker-selection')).toHaveText(full(initial));
 if(new Date(chosen+'T12:00:00Z').getUTCDay()===1)await picker.getByRole('button',{name:'Next week'}).click();
 const day=picker.getByRole('button',{name:new RegExp('^'+calendarDay(chosen,'en').label)});
 await expect(day.locator('small')).toHaveText(calendarDay(chosen,'en').weekday);
 await page.screenshot({path:info.outputPath('weekday-first-date-picker.png'),scale:'css'});
 await day.click();await expect(picker).toBeHidden();
 await expect(date).toHaveText(full(chosen));await expect(date).toHaveAccessibleDescription(calendarDay(chosen,'en').label);
 await hour.selectOption('12');await minute.selectOption('05');await period.selectOption('PM');
 await expect(field.locator('input[name=departAfter]')).toHaveValue(chosen+'T12:05');
 await period.selectOption('AM');await expect(field.locator('input[name=departAfter]')).toHaveValue(chosen+'T00:05');
 await arrivalClock.getByLabel('Hour').selectOption('5');
 await arrivalClock.getByLabel('Minute').selectOption('45');
 await expect(arrivalClock.getByLabel('AM/PM')).toHaveValue('PM');
 await expect(arrival.locator('input[name=arriveBy]')).toHaveValue(chosen+'T17:45');
 await filter.getByRole('button',{name:'Show vehicles',exact:true}).click();
 await expect(page).toHaveURL(url=>url.searchParams.get('departAfter')===chosen+'T00:05'&&url.searchParams.get('arriveBy')===chosen+'T17:45',{timeout:30000});
 await openCapacityFilterDialog(page,'availability');
 await expect(date).toHaveText(calendarDay(chosen,'en').label);await expect(hour).toHaveValue('12');await expect(minute).toHaveValue('05');await expect(period).toHaveValue('AM');
 await field.locator('.date-picker-trigger').click();await picker.getByRole('button',{name:'Clear date',exact:true}).click();
 await expect(hour).toHaveValue('');await expect(field.locator('input[name=departAfter]')).toHaveValue('');
 await hour.selectOption('8');await minute.selectOption('30');
 expect(await field.locator('.date-picker-validation').evaluate((input:HTMLInputElement)=>input.checkValidity())).toBe(false);
 await expect(picker).toBeVisible();
});

test('language changes preserve form content and persist across public navigation',async({page}:{page:import('playwright-core').Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(150000);const errors:string[]=[];page.on('pageerror',(error:Error)=>errors.push(error.message));
 await page.goto('/login',{waitUntil:'domcontentloaded'});const picker=page.locator('.language-picker select');await expect(picker).toHaveCount(1);await expect(picker).toBeEnabled();
 const email=page.getByTestId('email-code-request-form').locator('input[name=email]');await email.fill('Home+Account@example.test');
 for(const [locale] of languages){await picker.selectOption(locale);await expect(page.locator('html')).toHaveAttribute('lang',locale);await expect(email).toHaveValue('Home+Account@example.test');await expect(email).toHaveAttribute('name','email');await expect(page.getByTestId('email-code-request-form')).toHaveAttribute('action','/api/applications/email-otp/request');}
 for(const [locale,about] of languages){
  await picker.selectOption(locale);await expect(page.locator('html')).toHaveAttribute('lang',locale);await page.goto('/about',{waitUntil:'domcontentloaded'});await expect(page.getByRole('tablist',{name:about})).toBeVisible();
  await page.reload({waitUntil:'domcontentloaded'});await expect(picker).toHaveCount(1);await expect(picker).toBeEnabled();await expect(page.locator('html')).toHaveAttribute('lang',locale);await expect(picker).toHaveValue(locale);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath(`about-${locale}.png`),fullPage:true});
 }
 expect(errors).toEqual([]);
});

test('language control remains separate from phone map filters and account actions',async({page}:{page:import('playwright-core').Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(90000);await page.goto('/?view=private');
 for(const width of [320,390,760]){
  await page.setViewportSize({width,height:844});
  for(const [locale] of languages){
   const picker=page.locator('.public-header-language select');await expect(picker).toHaveCount(1);await expect(picker).toBeEnabled();await picker.selectOption(locale);
   await expect(page.locator('html')).toHaveAttribute('lang',locale);
   const bounds=await Promise.all([picker,page.locator('.capacity-filter-trigger'),page.getByTestId('public-session-action')].map(element=>element.boundingBox()));
   expect(bounds.every(Boolean)).toBe(true);
   for(let i=0;i<bounds.length;i++){const a=bounds[i]!;expect(a.x).toBeGreaterThanOrEqual(0);expect(a.x+a.width).toBeLessThanOrEqual(width+1);
    for(let j=i+1;j<bounds.length;j++){const b=bounds[j]!;expect(a.x+a.width<=b.x+1||b.x+b.width<=a.x+1||a.y+a.height<=b.y+1||b.y+b.height<=a.y+1,JSON.stringify({width,locale,i,j,bounds})).toBe(true);}
   }
   if(locale==='so'){
    const capacityLabel=page.locator('.public-mobile-nav a[href="/"] span');
    await expect(capacityLabel).toBeVisible();
    expect(await capacityLabel.evaluate(label=>label.scrollWidth<=label.clientWidth)).toBe(true);
    await page.screenshot({path:info.outputPath(`map-header-so-${width}.png`)});
   }
  }
  await page.screenshot({path:info.outputPath(`map-header-${width}.png`),fullPage:true});
 }
});


test('profile headings and filter distances translate without rewriting transporter content',async({page}:{page:import('playwright-core').Page},info:{outputPath:(name:string)=>string})=>{
 test.setTimeout(120000);await page.goto('/@rift-valley-haulage-02');
 const name=await page.locator('.provider-site-identity h1').innerText();
 await auditOpenRecordTask(page,'About this transporter','About');
 const aboutPanel=page.locator('.provider-profile-about');
 await expect(aboutPanel).toBeVisible();
 const about=await aboutPanel.locator('p').first().innerText();
 await page.getByRole('dialog',{name:'About this transporter',exact:true}).getByRole('button',{name:'Transporter profile',exact:true}).click();
 const picker=page.locator('.language-picker select');
 for(const [locale] of languages){
  const messages=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  const t=(message:string)=>messages[message]||message;
  await expect(picker).toHaveCount(1);await expect(picker).toBeEnabled();await picker.selectOption(locale);
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  await expect(page.locator('.provider-site-identity h1')).toHaveText(name);
  await expect(page.locator('.provider-handle')).toHaveText(t('Multi Fleet Operator'));
  await auditOpenRecordTask(page,'Account documents');const documents=page.getByRole('dialog',{name:t('Account documents'),exact:true});await expect(documents.getByRole('heading',{name:t('Account documents'),exact:true})).toBeVisible();await documents.getByRole('button',{name:t('Transporter profile'),exact:true}).click();
  await auditOpenRecordTask(page,'About this transporter','About');const providerDetails=page.getByRole('dialog',{name:t('About this transporter'),exact:true});await expect(providerDetails.getByRole('heading',{name:t('Shipment ratings'),exact:true})).toBeVisible();
  await expect(aboutPanel).toContainText(about);await providerDetails.getByRole('button',{name:t('Transporter profile'),exact:true}).click();
  await expect(page.locator('.provider-services,.provider-corridor-list,.provider-microsite-safety')).toHaveCount(0);
  const providerMap=page.getByTestId('transporter-directory');
  await expect(providerMap.locator('.leaflet-container')).toBeVisible();
  await expect(providerMap.locator('.map-loading-indicator')).toHaveCount(0);
  await expect.poll(()=>providerMap.locator('.leaflet-marker-icon').count()).toBeGreaterThan(0);
  await expect.poll(()=>providerMap.locator('.leaflet-tile-loaded').count()).toBeGreaterThan(0);
  await expect(page.locator('.provider-fleet-disclosure')).toHaveCount(0);
  await expandPhoneDirectoryDetails(providerMap.getByTestId('directory-provider-card'),t);
  await expect(providerMap.getByTestId('directory-fleet-list')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath(`profile-${locale}.png`),fullPage:true});
  const collapse=providerMap.getByRole('button',{name:t('Collapse details'),exact:true});
  if(await collapse.isVisible())await collapse.click();
 }
 await page.goto('/?view=private');
 for(const [locale] of languages){
  const messages=locale==='en'?{}:JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));
  const t=(message:string)=>messages[message]||message;
  await expect(picker).toHaveCount(1);await expect(picker).toBeEnabled();await picker.selectOption(locale);
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  await page.getByRole('button',{name:t('Vehicle filters'),exact:true}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-filter-section="availability"] summary').click();
  await expect(dialog.getByRole('group',{name:t('Shipment route'),exact:true})).toBeVisible();
  const departure=dialog.getByRole('group',{name:t('Depart after'),exact:true});
  await expect(departure.getByRole('button',{name:t('Choose date'),exact:true})).toBeVisible();
  await expect(departure.getByRole('group',{name:t('Time'),exact:true}).getByLabel('AM/PM')).toBeVisible();
  await expect(dialog.locator('select[name=originRadiusKm]')).toBeVisible();
  const option=page.locator('select[name=originRadiusKm] option[value="50"]');
  await expect(option).toHaveText(t('Within {distance} km').replace('{distance}','50'));
  await expect(option).toHaveAttribute('value','50');
  await page.screenshot({path:info.outputPath(`route-filter-${locale}.png`)});
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
 }
});

test('Somali guidance explains the two tracking fields and an invalid ID',async({page},info)=>{
 test.setTimeout(60_000);
 const messages=JSON.parse(readFileSync('src/lib/i18n/messages/so.json','utf8'));
 await page.goto('/track',{waitUntil:'domcontentloaded'});
 await expect(page.getByLabel('Tracking ID',{exact:true})).toBeEnabled({timeout:20_000});
 const picker=page.getByRole('banner').getByRole('combobox',{name:'Language',exact:true});
 await expect(picker).toBeEnabled({timeout:20_000});
 await picker.selectOption('so');
 await expect(page.locator('html')).toHaveAttribute('lang','so');
 await expect(page.getByRole('heading',{name:messages['Follow your shipment'],exact:true})).toBeVisible();
 const id=page.getByLabel(messages['Tracking ID'],{exact:true});
 const code=page.getByLabel(messages['Tracking code'],{exact:true});
 await id.fill('invalid');
 await code.fill('ABCD-EFGH');
 await page.getByRole('button',{name:messages['Open tracking'],exact:true}).click();
 await expect(page.locator('.tracking-unlock-panel').getByRole('alert')).toHaveText(messages['Enter the tracking ID you received.']);
 await expect(id).toHaveValue('invalid');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('tracking-so-invalid-id.png')});
});
