import {test,expect} from './browser-test';
import {auditLogin} from './audit-helpers';

// The headless shell reports browser notifications as denied even after a
// context grant. Full Chromium exercises the real permission and worker.
test.use({channel:'chromium',serviceWorkers:'allow'});

test('browser permission and an opted-in worker deliver a Capacity review notice',async({page,context})=>{
  test.setTimeout(100_000);
  let published=false;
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
  published=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('loadgistic-chat-refresh')));
  await expect.poll(async()=>page.evaluate(async()=>{
    const worker=await navigator.serviceWorker.getRegistration('/_loadgistic-alerts/');
    return (await worker?.getNotifications()||[]).map(notification=>({body:notification.body,path:notification.data?.href}));
  }),{timeout:25_000}).toContainEqual({body:'Review available space after loading',path:'/app/capacity-review/523ee911-a4c3-41ae-8ac6-75a84c805f4b'});
  await expect(page.getByRole('dialog').getByRole('link',{name:/Review available space/})).toHaveAttribute('href','/app/capacity-review/523ee911-a4c3-41ae-8ac6-75a84c805f4b');
  await page.getByRole('button',{name:'Browser alerts on',exact:true}).click();
  await expect(page.getByRole('button',{name:'Enable browser alerts',exact:true})).toBeVisible();
  await expect.poll(async()=>page.evaluate(async()=>{
    const worker=await navigator.serviceWorker.getRegistration('/_loadgistic-alerts/');
    return (await worker?.getNotifications()||[]).length;
  })).toBe(0);
});
