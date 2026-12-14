import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeMessages} from '../apps/mobile/src/localization/messages.ts';

const keys=[
 'Add to this business','Add viewer','Business access is inactive.','Coordinate with your team',
 'Could not load this workspace. Please try again.','Could not save changes.',
 'Current viewers','Former team member',
 'Invitation saved, but email delivery failed. Use Resend invitation.',
 'Loading sharing…','Loading your workspaces','No map or shipment access',
 'No viewers added.','Create or join a shipper or broker team from Account.',
 'Permitted team members can see the route and status. Only staff you select can see vehicle location.',
 'Please sign in again.','Remove from business','Remove viewer',
 'Share tracking','Shipment owner',
 'Their permitted team members will no longer see this vehicle.',
 'This member will lose access to this business.',
 'Verify the shipment owner email to manage sharing.',
 'Viewer email','Viewer name',
 'Viewers can follow the route and shipment status. Vehicle location stays private.'
];

test('Tracking sharing and business account copy has both supported mobile translations',async()=>{
 const {loadEffectiveWebCatalogs}=await import('../scripts/lib/effective-i18n-catalogs.mjs');
 const web=await loadEffectiveWebCatalogs();
 assert.equal(keys.length,26);
 for(const locale of ['am','om']){
  const messages={...web[locale],...nativeMessages[locale]};
  for(const key of keys){
   assert.ok(typeof messages[key]==='string'&&messages[key].trim(),`${locale}: ${key}`);
   assert.notEqual(messages[key],key,`${locale}: ${key}`);
   assert.doesNotMatch(messages[key],/\b(?:ATTACH_BUSINESS|BUSINESS_WORKSPACE|REMOVE_LOCATION|ALLOW_LOCATION)\b/,`${locale}: ${key}`);
  }
 }
});


test('shared capacity estimates, provider review and saved-state recovery keep web/native meaning aligned',async()=>{
 const {loadEffectiveWebCatalogs}=await import('../scripts/lib/effective-i18n-catalogs.mjs');
 const {gpsMessages}=await import('../src/lib/i18n/gps-messages.ts');
 const {trackingSharingMessages}=await import('../src/lib/i18n/tracking-sharing-messages.ts');
 const {businessWorkspaceMessages}=await import('../src/lib/i18n/business-workspace-messages.ts');
 const web=await loadEffectiveWebCatalogs();
 const keys=['Available space','Available space: {percent}%','Available space not reported',
  'Estimated space taken (%)','All space available (estimate)','Some space available (estimate)',
  'Future space estimate not reported','About {reserved}% reserved · {free}% available',
  'Estimated space available: {percent}%','Reviewed provider documents',
  'Your saved details match this draft.'];
 for(const locale of ['am','om','so']){
  const native={...web[locale],...nativeMessages[locale],...gpsMessages[locale],
   ...trackingSharingMessages[locale],...businessWorkspaceMessages[locale]};
  for(const key of keys){
   assert.ok(web[locale][key]?.trim(),`${locale}: missing ${key}`);
   assert.equal(native[key],web[locale][key],`${locale}: native override changes shared meaning: ${key}`);
  }
  assert.notEqual(native['Current route'],native['Planned route'],`${locale}: route phases must stay distinct`);
  assert.notEqual(native['Reviewed'],native['Verified'],`${locale}: review is not verification`);
 }
});

test('visitor map location actions and recoverable failures resolve across web and native catalogs',async()=>{
 const {loadEffectiveWebCatalogs}=await import('../scripts/lib/effective-i18n-catalogs.mjs');
 const web=await loadEffectiveWebCatalogs();
 const messages=['Use my location','Finding your location…','Refresh my location','Retry location permission','Your precise location remains on this device.','Location updated',
  'Location permission is blocked. Enable location for this site in browser settings, then retry.',
  'The location request timed out. Move somewhere with a clearer signal and retry.',
  'The device could not provide a location. Check the device location service and retry.',
  'Location is not supported by this browser. You can continue browsing all vehicles.',
  'Location is available only through a secure connection.',
  'Location could not be updated. Try again or continue browsing.'];
 const {gpsMessages}=await import('../src/lib/i18n/gps-messages.ts');
 const {trackingSharingMessages}=await import('../src/lib/i18n/tracking-sharing-messages.ts');
 const {businessWorkspaceMessages}=await import('../src/lib/i18n/business-workspace-messages.ts');
 for(const locale of ['am','om','so']){
  const native={...web[locale],...nativeMessages[locale],...gpsMessages[locale],...trackingSharingMessages[locale],...businessWorkspaceMessages[locale]};
  for(const key of messages){
   assert.ok(web[locale][key],`${locale}: ${key}`);
   assert.notEqual(web[locale][key],key,`${locale}: ${key}`);
   assert.equal(native[key],web[locale][key],`${locale}: ${key}`);
  }
 }
});
