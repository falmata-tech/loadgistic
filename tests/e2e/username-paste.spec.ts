import {test,expect} from './browser-test';
import {auditIdentity,localAuditService} from './audit-helpers';
import {localSupportLogin} from './provider-support-helper';

test('a maximum-length copied provider username preserves every character and Cancel leaves the profile unchanged',async({page},info)=>{
 test.setTimeout(90_000);
 const service=localAuditService(),owner=await auditIdentity(service,'transporter@loadgistic.local');
 const signOut=await localSupportLogin(page,owner.id);let writes=0;
 page.on('request',request=>{if(request.method()==='POST'&&new URL(request.url()).pathname==='/api/company-page')writes++;});
 try{
  await page.goto('/app/company-page');
  await page.getByRole('button',{name:'Edit profile',exact:true}).click({timeout:30_000});
  const dialog=page.getByRole('dialog',{name:'Transporter profile',exact:true});
  const field=dialog.locator('#profile-handle');await expect(field).toBeVisible();
  const saved=await field.inputValue();await field.fill('');
  // Exercise the actual browser paste handler/selection before maxlength,
  // without claiming operating-system clipboard delivery.
  await field.evaluate((input:HTMLInputElement)=>{
   input.focus();input.setSelectionRange(0,0);
   const clipboard=new DataTransfer();clipboard.setData('text/plain','@'+'P'.repeat(64));
   input.dispatchEvent(new ClipboardEvent('paste',{clipboardData:clipboard,bubbles:true,cancelable:true}));
  });
  await expect(field).toHaveValue('p'.repeat(64));
  expect(await field.evaluate((input:HTMLInputElement)=>input.checkValidity())).toBe(true);
  await page.screenshot({path:info.outputPath('provider-username-max-paste.png')});
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await expect(dialog).not.toBeVisible();
  await page.getByRole('button',{name:'Edit profile',exact:true}).click();await expect(dialog.locator('#profile-handle')).toHaveValue(saved);
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();expect(writes).toBe(0);
 }finally{await page.goto('about:blank');await signOut();}
});
