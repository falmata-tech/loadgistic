import {test,expect} from './browser-test';
import {auditLogin} from './audit-helpers';

// The headless shell reports browser notifications as denied even after a
// context grant. Full Chromium exercises the real permission and worker.
test.use({channel:'chromium',serviceWorkers:'allow'});

test('browser permission and an opted-in worker deliver a Capacity review notice',async({page,context})=>{
  test.setTimeout(100_000);
  let published=false,recovered=false,baselineRead=false;
  const review={caseId:'523ee911-a4c3-41ae-8ac6-75a84c805f4c',sessionId:'523ee911-a4c3-41ae-8ac6-75a84c805f4d',
    reference:'LGT-PRIVATE',openedAt:'2026-12-27T12:00:00.000Z'};
  await page.route('**/api/chat/alerts?continuity=1',async route=>{
    const pending=published&&!recovered;
    await route.fulfill({json:{unreadCount:0,waitingCount:0,items:[],
      continuity:{unreadCount:pending?1:0,items:pending?[review]:[]}}});
    if(!published)baselineRead=true;
  });
  await page.route('**/api/notifications/handover',async route=>{
    await route.fulfill({json:published?{unreadCount:1,items:[
      {id:'523ee911-a4c3-41ae-8ac6-75a84c805f4b',approvedAt:'2026-12-01T16:00:00.000Z',
        approvalKind:'CAPACITY',unread:true}
    ]}:{unreadCount:0,items:[]}});
  });
  await auditLogin(page,'transporter@loadgistic.local','/app/home/vehicles');
  const origin=new URL(page.url()).origin;
  await context.grantPermissions(['notifications'],{origin});
  await page.getByRole('button',{name:/^Updates/}).first().click();
  await page.getByRole('button',{name:'Enable browser alerts',exact:true}).click();
  await expect(page.getByRole('button',{name:'Browser alerts on',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>Notification.permission)).toBe('granted');
  await expect.poll(()=>baselineRead).toBe(true);
  published=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('loadgistic-chat-refresh')));
  await expect.poll(async()=>page.evaluate(async()=>{
    const worker=await navigator.serviceWorker.getRegistration('/_loadgistic-alerts/');
    return (await worker?.getNotifications()||[]).map(notification=>({body:notification.body,path:notification.data?.href}));
  }),{timeout:25_000}).toContainEqual({body:'Review available space after loading',path:'/app/capacity-review/523ee911-a4c3-41ae-8ac6-75a84c805f4b'});
  await expect(page.getByRole('dialog').getByRole('link',{name:/Review available space/})).toHaveAttribute('href','/app/capacity-review/523ee911-a4c3-41ae-8ac6-75a84c805f4b');
  const banners=()=>page.evaluate(async()=>{
    const worker=await navigator.serviceWorker.getRegistration('/_loadgistic-alerts/');
    return (await worker?.getNotifications()||[]).map(item=>({body:item.body,data:item.data}));
  });
  const interruption={body:'Tracking interruption under review',data:{category:'continuity',href:'/app/tracking/'+review.sessionId}};
  await expect.poll(banners,{timeout:25_000}).toContainEqual(interruption);
  await expect(page.getByRole('dialog').getByRole('link',{name:/Tracking interruption/})).toHaveAttribute('href',interruption.data.href);
  recovered=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('loadgistic-chat-refresh')));
  await expect.poll(banners,{timeout:25_000}).not.toContainEqual(interruption);
  await expect.poll(banners).toHaveLength(1);
  await page.getByRole('button',{name:'Browser alerts on',exact:true}).click();
  await expect(page.getByRole('button',{name:'Enable browser alerts',exact:true})).toBeVisible();
  await expect.poll(async()=>page.evaluate(async()=>{
    const worker=await navigator.serviceWorker.getRegistration('/_loadgistic-alerts/');
    return (await worker?.getNotifications()||[]).length;
  })).toBe(0);
});
