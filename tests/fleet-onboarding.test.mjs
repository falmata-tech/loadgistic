import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fleetDriverRemovalReturnPath,fleetLifecycleReturnPath,fleetReturnPath,vehicleSharingHref,vehicleSharingReturnPath} from '../src/lib/fleet-navigation.js';
import {buildEmailMessage} from '../src/lib/email-templates.js';

test('Removing a driver returns to the matching roster, never a removed contact',()=>{
  const driver='12345678-1234-1234-1234-123456789012',vehicle='22345678-1234-1234-1234-123456789012';
  const from=`/app/home/vehicles?driverPage=3&vehicle=${vehicle}&view=drivers&driver=${driver}&task=contact&success=spoof#driver-access`;
  assert.equal(fleetDriverRemovalReturnPath(from,driver),`/app/home/vehicles?driverPage=3&vehicle=${vehicle}&view=drivers`);
  for(const path of ['//external.invalid',`/app/fleet/${vehicle}?driver=${driver}`,from.replace(`driver=${driver}`,`driver=${vehicle}`)]){
    assert.equal(fleetDriverRemovalReturnPath(path,driver),'/app/home/vehicles?view=drivers');
  }
});

test('Fleet redirects keep truck/pagination context without accepting external destinations',()=>{
  const id='12345678-1234-1234-1234-123456789012';
  assert.equal(fleetReturnPath(`/app/fleet?driverPage=3&vehicle=${id}&success=spoof#driver-access`),`/app/fleet?driverPage=3&vehicle=${id}#driver-access`);
  assert.equal(fleetReturnPath(`/app/fleet/${id}`),`/app/fleet/${id}`);
  assert.equal(fleetReturnPath(`/app/fleet?view=drivers&driver=${id}&task=contact`),`/app/fleet?driver=${id}&view=drivers&task=contact`);
  assert.equal(fleetReturnPath(`/app/fleet?view=trucks&scope=retired&unknown=private`),'/app/fleet?view=trucks&scope=retired');
  assert.equal(fleetReturnPath(`/app/fleet/${id}?view=documents&task=secret&scope=hidden`),`/app/fleet/${id}?view=documents`);
  for(const unsafe of ['https://example.com','//example.com','/\\example.com','/admin','/api/auth/logout','/app/fleet/../../admin'])assert.equal(fleetReturnPath(unsafe),'/app/fleet');
});

test('vehicle lifecycle preserves the associated roster and record but rejects a foreign detail',()=>{
  const id='12345678-1234-1234-1234-123456789012';
  const detail='/app/fleet/'+id+'?truckPage=2&vehicleQuery=Isuzu&publication=LIVE&view=details';
  assert.equal(fleetLifecycleReturnPath(detail,id,'RETIRE'),detail);
  assert.equal(fleetLifecycleReturnPath(detail,id,'RETIRE',true),'/app/home/vehicles?truckPage=2&vehicleQuery=Isuzu&publication=LIVE');
  assert.equal(fleetLifecycleReturnPath(detail,id.replace(/^1/,'2'),'RETIRE'),'/app/fleet');
  const archive='/app/home/vehicles?retiredPage=3&vehicleQuery=Isuzu&view=trucks&scope=retired';
  assert.equal(fleetLifecycleReturnPath(archive,id,'RESTORE'),archive);
  assert.equal(fleetLifecycleReturnPath(archive,id,'RESTORE',true),'/app/fleet/'+id+'?vehicleQuery=Isuzu&view=details');
  assert.equal(fleetLifecycleReturnPath('https://example.test/app/fleet',id,'RESTORE'),'/app/fleet');
});

test('Fleet invitation email explains voluntary acceptance and escapes fleet names',()=>{
  const result=buildEmailMessage({template:'fleet-driver-invitation',to:'driver@example.test',organizationName:'Fleet <script>',url:'https://example.test/join-fleet'});
  assert.match(result.text,/as a fleet driver\./);
  assert.match(result.text,/Sign in with this email and choose Join fleet within seven days\./);
  assert.match(result.text,/Ignore an invitation you weren’t expecting\./);
  assert.match(result.html,/Fleet &lt;script&gt;/);
  assert.doesNotMatch(result.html,/<script>/);
});

test('OTP and OAuth complete identity verification before offering fleet acceptance',()=>{
  for(const file of ['src/app/api/auth/callback/route.ts','src/app/api/applications/email-otp/verify/route.ts']){
    const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
    assert.ok(source.indexOf('hasJoinableFleetInvitation(data.user.id)')>source.indexOf('const projection='));
    assert.ok(source.indexOf("redirectUrl(request,'/join-fleet')")<source.indexOf('await managedProviderSignupEligible(data.user.id)'));
  }
});

test('Fleet commands use confirmed identity, no browser role escalation and retained offboarding history',()=>{
  const migration=readFileSync(new URL('../supabase/migrations/081_fleet_driver_onboarding.sql',import.meta.url),'utf8');
  assert.match(migration,/u.email_confirmed_at is not null/);
  assert.match(migration,/fleet_invitation_joinable\(actor_user_id,org\)/);
  assert.match(migration,/email<>confirmed_email/);
  assert.match(migration,/set active=false,offboarded_at=now\(\)/);
  assert.doesNotMatch(migration,/delete from (public\.)?(drivers|profiles|driver_vehicle_assignments|provider_shipments)/);
  assert.match(migration,/revoke insert,update,delete on public.drivers/);
});

test('Membership hardening changes only its two scoped Fleet functions',()=>{
  const migration=readFileSync(new URL('../supabase/migrations/082_fleet_assignment_membership.sql',import.meta.url),'utf8');
  assert.equal((migration.match(/create or replace function/g)||[]).length,2);
  assert.equal((migration.match(/member.organization_id=driver.organization_id/g)||[]).length,2);
  assert.match(migration,/Recheck membership after waiting/);
  assert.doesNotMatch(migration,/workspace_dashboard/);
});

test('partner access retains only the originating vehicle and authorized fleet navigation fields',()=>{
  const id='12345678-1234-1234-1234-123456789012';
  const other='abcdef12-1234-1234-1234-123456789012';
  const map='/app/home/vehicles?vehicleQuery=Isuzu+FSR&space=REPORTED&mapVehicle='+id+'&layout=map';
  const result=new URL(vehicleSharingHref(id,map+'&success=forged','Vehicle shared.'),'https://fleet.invalid');
  assert.equal(result.pathname,'/app/network');
  assert.deepEqual(Object.fromEntries(result.searchParams),{view:'vehicles',vehicle:id,returnTo:map,success:'Vehicle shared.'});
  assert.equal(vehicleSharingReturnPath('/app/home',id),'/app/home');
  const editor='/app/fleet/'+id+'?view=signals';
  assert.equal(vehicleSharingReturnPath(editor,id),editor);
  const primary='/app/fleet/'+id;
  assert.equal(vehicleSharingReturnPath(primary,id),primary);
  assert.equal(vehicleSharingReturnPath(primary+'?view=documents',id),'');
  assert.equal(vehicleSharingReturnPath(primary+'?layout=map&mapVehicle='+id,id),primary+'?mapVehicle='+id+'&layout=map');
  for(const stale of [map.replace(id,other),editor.replace(id,other),map+'&scope=retired',map+'&driver='+other,'/app/home/vehicles','//outside.test/',null,[map],'/app/admin','/app/home?workspace=other']){
    assert.equal(vehicleSharingReturnPath(stale,id),'');
  }
  assert.equal(vehicleSharingHref(other,map),'/app/network?view=vehicles&vehicle='+other);
});
