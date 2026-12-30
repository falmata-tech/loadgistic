import {auditLogin,auditOpenRecordTask} from './audit-helpers';
import {test,expect} from './browser-test';

test('broker Tracking keeps the list, record, and create task separate on a narrow screen',async({page},info)=>{
 test.setTimeout(100_000);
 if(info.project.use.isMobile)await page.setViewportSize({width:320,height:740});
 await auditLogin(page,'network-broker@loadgistic.local','/app/business/tracking');
 const list=page.getByTestId('tracking-list-view');
 const record=page.getByTestId('tracking-record-view');
 const create=page.getByTestId('tracking-create-view');
 const reference='Example LG-VEH-F0102 delivered';
 const row=list.getByRole('button',{name:new RegExp(reference)});
 const search=list.getByRole('searchbox',{name:'Search by your shipment reference'});
 const sharedEmpty=page.getByRole('heading',{name:'No shipments shared yet',exact:true});
 await expect(row).toBeVisible({timeout:30000});
 await expect(sharedEmpty).toHaveCount(0);
 await search.fill(reference);
 await list.getByRole('button',{name:'Search',exact:true}).click();
 await expect(row).toBeVisible({timeout:25000});
 await expect(list.locator('[data-tracking-session]')).toHaveCount(1);
 const sessionId=await row.getAttribute('data-tracking-session');
 expect(sessionId).toMatch(/^[0-9a-f-]{36}$/);
 const back=record.getByRole('button',{name:'Back',exact:true});

 let releaseFailedRead!:()=>void;
 const heldRead=new Promise<void>(resolve=>{releaseFailedRead=resolve;});
 const isManagerRead=(url:URL)=>url.pathname===`/api/tracking/sessions/${sessionId}`&&url.searchParams.get('view')==='manager';
 await page.route(isManagerRead,async route=>{
  await heldRead;
  await route.fulfill({status:503,json:{ok:false}});
 });
 try{
  await row.click();
  await expect(record.getByRole('region',{name:'Loading Tracking'})).toBeVisible();
  await expect(back).toBeFocused();
  await expect(back).toBeInViewport();
  await expect(list).toHaveCount(0);
  await expect(create).toHaveCount(0);
  await expect(sharedEmpty).toHaveCount(0);
 }finally{releaseFailedRead();}
 await expect(record.getByRole('alert')).toContainText('Could not load Tracking.');
 await page.unroute(isManagerRead);
 await record.getByRole('button',{name:'Refresh Tracking',exact:true}).click();
 await expect(record.getByRole('heading',{name:/^LGT-/})).toBeVisible({timeout:30000});
 await expect(record.getByRole('status',{name:'',exact:true}).filter({hasText:'Completed'})).toBeVisible();
  await auditOpenRecordTask(page,'Shipment details');
  const details=page.getByRole('dialog',{name:'Shipment details',exact:true});
  await expect(details.getByRole('link',{name:'Ask Support about this shipment',exact:true})).toHaveAttribute('href',new RegExp(`trackingSession=${sessionId}`));
  await details.getByRole('button',{name:'Close',exact:true}).click();
  await expect(details).not.toBeVisible();
  await expect(record.getByRole('button',{name:'Shipment details',exact:true})).toBeFocused();
 await expect(page.getByRole('button',{name:'Refresh Tracking',exact:true})).toHaveCount(1);
 await expect(page.getByLabel('Link expiry',{exact:true})).toHaveCount(0);
 await expect(page.getByLabel('Rating',{exact:true})).toHaveCount(0);
 await expect(record.getByTestId('tracking-map-workspace').getByRole('button',{name:'Zoom in',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:info.outputPath('tracking-record.png')});

 const progressAction=record.getByRole('button',{name:'Shipment progress',exact:true});
 await progressAction.click();
 const progress=page.getByRole('dialog',{name:'Shipment progress',exact:true});
 await expect(progress).toBeVisible();
 await expect(progress.getByRole('button',{name:/^Open (example )?proof$/i}).first()).toBeVisible();
 await progress.getByRole('button',{name:/^Open (example )?proof$/i}).first().click();
 const proof=page.getByRole('dialog',{name:/proof/i}).filter({has:page.getByRole('button',{name:'Close proof',exact:true})});
 await expect(proof.getByRole('img',{name:'Shipment proof photo'})).toBeVisible({timeout:20000});
 await proof.getByRole('button',{name:'Close proof',exact:true}).click();
 await expect(progress).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(progress).toHaveCount(0);
 await expect(progressAction).toBeFocused();

 // Completed deliveries retain proof and reviews, but customer access has ended.
 await expect(record.getByRole('button',{name:'Customer links',exact:true})).toHaveCount(0);

 await record.getByRole('button',{name:'Review transporter',exact:true}).click();
 const review=page.getByRole('dialog',{name:'Review transporter',exact:true});
 await expect(review.getByLabel('Rating',{exact:true})).toBeVisible();
 await expect(review.getByRole('button',{name:'Publish review',exact:true})).toBeDisabled();
 await page.keyboard.press('Escape');
 await expect(review).toHaveCount(0);
 await back.click();
 await expect(row).toBeFocused();
 await expect(search).toHaveValue(reference);

 const createAction=list.getByRole('button',{name:'Create Tracking session',exact:true});
 await createAction.click();
 const createTitle=create.getByRole('heading',{name:'Create Tracking session',exact:true});
 await expect(createTitle).toBeVisible();
 await expect.poll(()=>createTitle.evaluate(node=>{
  const title=node.getBoundingClientRect();
  const header=document.querySelector('header')?.getBoundingClientRect();
  return scrollY===0&&title.top>=(header?.bottom??0)-1&&title.bottom<innerHeight;
 })).toBe(true);
 await expect(list).toHaveCount(0);
 await expect(record).toHaveCount(0);
 await expect(sharedEmpty).toHaveCount(0);
 await page.screenshot({path:info.outputPath('tracking-create.png')});
 await create.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(createAction).toBeFocused();
 await expect(search).toHaveValue(reference);

 const sharedTab=list.getByRole('button',{name:'Shared shipments',exact:true});
 const personal=list.getByRole('link',{name:'Shipments shared with my account',exact:true});
 await expect(personal).toHaveCount(0);
 await sharedTab.click();
 await expect(personal).toHaveAttribute('href','/app/tracking?view=personal');
 await expect(sharedTab).toHaveAttribute('aria-pressed','true');
 await expect(sharedEmpty).toBeVisible();
 await expect(search).toHaveCount(0);
 await list.getByRole('button',{name:'Tracking sessions',exact:true}).click();
 await expect(search).toHaveValue(reference);
 await expect(row).toBeVisible();
});

test('only an active shipment offers customer link creation and restores focus after closing',async({page},info)=>{
 if(info.project.use.isMobile)await page.setViewportSize({width:320,height:740});
 await auditLogin(page,'network-broker@loadgistic.local','/app/business/tracking');
 const list=page.getByTestId('tracking-list-view');
 const record=page.getByTestId('tracking-record-view');
 const reference='Example LG-VEH-F0102 aboard';
 await list.getByRole('searchbox',{name:'Search by your shipment reference'}).fill(reference);
 await list.getByRole('button',{name:'Search',exact:true}).click();
 await list.getByRole('button',{name:new RegExp(reference)}).click();
 await expect(record.getByRole('heading',{name:/^LGT-/})).toBeVisible({timeout:30000});
 await record.getByRole('button',{name:'Customer links',exact:true}).click();
 const links=page.getByRole('dialog',{name:'Customer links',exact:true});
 await expect(links.getByLabel('Link expiry',{exact:true})).toBeVisible();
 await expect(links.getByRole('button',{name:'Create customer link',exact:true})).toBeVisible();
 await page.keyboard.press('Escape');
 await expect(links).toHaveCount(0);

 await expect(record.getByRole('button',{name:'Customer links',exact:true})).toBeFocused();
});

test('a failed Tracking list offers a visible retry without losing the workspace',async({page},info)=>{
 test.setTimeout(120_000);
 await page.setViewportSize({width:320,height:650});
 const requestPath=(url:URL)=>url.pathname==='/api/tracking/sessions';
 await page.route(requestPath,route=>route.fulfill({status:503,json:{ok:false}}));
 await auditLogin(page,'network-broker@loadgistic.local','/app/business/tracking');
 const list=page.getByTestId('tracking-list-view');
 await expect(list.getByRole('alert')).toContainText('Could not load Tracking sessions');
 const retry=list.getByRole('button',{name:'Refresh Tracking',exact:true});
 await expect(retry).toHaveText('Refresh Tracking');
 await page.screenshot({path:info.outputPath('tracking-retry.png')});
 await page.unroute(requestPath);
 await retry.click();
 const row=list.locator('[data-tracking-session]').first();
 await expect(row).toBeVisible({timeout:30000});
 await expect(list.getByRole('alert')).toHaveCount(0);
 await expect(retry).toHaveText('');
 await page.screenshot({path:info.outputPath('tracking-recovered.png')});
 await row.click();
 const record=page.getByTestId('tracking-record-view');
 await expect(record.getByRole('button',{name:'Shipment details',exact:true})).toBeVisible({timeout:30000});
 await page.screenshot({path:info.outputPath('tracking-open.png')});
 await record.getByRole('button',{name:'Back',exact:true}).click();
 await expect(list.getByRole('link',{name:'Shipments shared with my account'})).toHaveCount(0);
 await list.getByRole('button',{name:'Shared shipments',exact:true}).click();
 await expect(list.getByRole('link',{name:'Shipments shared with my account'})).toBeVisible();
 await expect(list.locator('[data-tracking-session]')).toHaveCount(0);
});
