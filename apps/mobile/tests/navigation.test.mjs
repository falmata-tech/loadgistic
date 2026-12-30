import test from 'node:test';
import assert from 'node:assert/strict';
import {publicDestinations,visitorDestinations,aboutDestination,phoneDestinations,workspaceDestinations,hasWorkspace,workspaceRoleLabel,workspaceCapabilities,accountSections,activeDestination,isWorkspace} from '../src/navigation/destinations.ts';
import {parseSession} from '../src/session/contract.ts';
const session=(role='TRANSPORTER',operatingModel='FLEET_TRANSPORTER',granted=true)=>({state:'ACTIVE',user:{id:'local',role,operatingModel},access:{granted}});
const links=items=>items.map(item=>item.href);
test('public tabs mirror web, and customer tracking is reachable only from a link',()=>{
 assert.deepEqual(links(visitorDestinations),['/','/for-transporters']);
 assert.deepEqual(visitorDestinations.map(item=>item.label),['Logistics Teams','Transporters']);
 assert.equal(aboutDestination.href,'/about');
 assert.deepEqual(links(publicDestinations),['/']);
 assert.deepEqual(links(phoneDestinations(null)),['/','/for-transporters','#menu']);
 for(const member of [null,session(),session('DRIVER','COMPANY_DRIVER')]){
  assert.equal(isWorkspace('/visitor-shipment',member),false);assert.equal(isWorkspace('/',member),false);
 }
 for(const path of ['/visitor-shipment','/visitor-tracking'])assert.equal(activeDestination(path,false),'');
 assert.equal(activeDestination('/shipment-detail',true),'/shipments');
 assert.equal(activeDestination('/transporter',false),'/');
 assert.equal(activeDestination('/logistics-provider',false),'/for-transporters');
 for(const path of ['/for-transporters','/logistics-provider','/logistics-partner']){
  assert.equal(isWorkspace(path,null),false);
  assert.equal(isWorkspace(path,session()),true);
  assert.equal(activeDestination(path,true,session()),'/network');
 }
});
test('guest, setup and web-only roles never receive operating menus',()=>{
 for(const member of [null,{...session(),state:'ONBOARDING'},{...session(),state:'JOIN_FLEET'},session('ADMIN'),session('SUPPORT')]){
  assert.equal(hasWorkspace(member),false);assert.deepEqual(workspaceDestinations(member),[]);assert.equal(isWorkspace('/account',member),false);
 }
});
test('provider navigation places work first and leaves utilities in More',()=>{
 assert.deepEqual(links(workspaceDestinations(session())),['/account','/network','/shipments','/support','/account-settings']);
 assert.deepEqual(links(workspaceDestinations(session('DRIVER','COMPANY_DRIVER'))),['/account','/network','/shipments','/support','/account-settings']);
 assert.deepEqual(links(phoneDestinations(session())),['/account','/network','/shipments','#menu']);
 for(const model of ['OWNER_OPERATOR','SELF_MANAGED_DRIVER'])assert.ok(!links(workspaceDestinations(session('DRIVER',model))).includes('/fleet'));
 assert.equal(activeDestination('/regular-service',true,session()),'/account');
 assert.equal(activeDestination('/fleet',true,session()),'/account');
 assert.equal(activeDestination('/manage-capacity',true,session('DRIVER','COMPANY_DRIVER')),'/account');
 for(const path of ['/account-details','/account-security','/driver-photo','/profile','/documents','/billing'])assert.equal(activeDestination(path,true,session()),'/account-settings');
});
test('shipper and broker phone navigation has a dedicated partner workspace',()=>{
 const customer={...session('CUSTOMER'),user:{...session('CUSTOMER').user,selectedBusinessWorkspace:{membershipRole:'OWNER',permissions:{capacity:true,tracking:true}}}};
 assert.deepEqual(links(phoneDestinations(customer)),['/','/network','/business-tracking','#menu']);
 assert.deepEqual(links(workspaceDestinations(customer)),['/network','/business-tracking','/support','/business-account']);
 assert.equal(activeDestination('/network',true,customer),'/network');
 for(const path of ['/support','/support-chat'])assert.equal(activeDestination(path,true,customer),'/support');
 for(const path of ['/about','/privacy'])assert.equal(activeDestination(path,false,customer),path);
 const trackingOnly={...customer,user:{...customer.user,selectedBusinessWorkspace:{permissions:{tracking:true}}}};
 assert.deepEqual(links(phoneDestinations(trackingOnly)),['/','/business-tracking','#menu']);
 assert.deepEqual(links(workspaceDestinations(trackingOnly)),['/business-tracking','/support','/business-account']);
 assert.deepEqual(links(publicDestinations),['/']);
 assert.equal(workspaceDestinations(customer).some(item=>item.href==='/featured'),false);
 assert.deepEqual(links(visitorDestinations),['/','/for-transporters']);
});
test('same-page account sections preserve role and limited access boundaries',()=>{
 assert.deepEqual(accountSections(session()),['DETAILS','SECURITY','PROFILE']);
 assert.deepEqual(accountSections(session('DRIVER','COMPANY_DRIVER')),['DETAILS','SECURITY']);
 for(const member of [null,{...session(),state:'ONBOARDING'},session('ADMIN'),session('SUPPORT')])assert.deepEqual(accountSections(member),[]);
 const limited=session('TRANSPORTER','FLEET_TRANSPORTER',false);
 assert.deepEqual(accountSections(limited),['DETAILS','SECURITY']);
 assert.deepEqual(links(workspaceDestinations(limited)),['/account','/support','/account-settings']);
});
test('session parser retains known operating models without accepting arbitrary actor fields',()=>{
 const raw={accessToken:'a',refreshToken:'r',expiresAt:99,state:'ACTIVE',user:{id:'u',name:'Synthetic',email:'a@example.test',role:'DRIVER',organizationName:'Fleet',businessName:null,operatingModel:'COMPANY_DRIVER',canManageStaff:true},access:{granted:true,status:'FREE_ACCESS'}};
 assert.equal(parseSession(raw).user.operatingModel,'COMPANY_DRIVER');
 assert.equal(parseSession(raw).user.canManageStaff,undefined);
 assert.equal(parseSession({...raw,user:{...raw.user,operatingModel:'ADMIN'}}).user.operatingModel,null);
});

test('each transport account has its own label while employed drivers keep their job label',()=>{
 assert.equal(workspaceRoleLabel(session()),'Multi Fleet Operator');
 assert.equal(workspaceRoleLabel(session('DRIVER','OWNER_OPERATOR')),'Solo Owner Operator');
 assert.equal(workspaceRoleLabel(session('DRIVER','COMPANY_DRIVER')),'Driver');
 assert.equal(workspaceRoleLabel(session('DRIVER','SELF_MANAGED_DRIVER')),'Self-Managed Driver');
 assert.equal(workspaceRoleLabel(session('TRANSPORTER',null)),'Transporter');
 assert.deepEqual(workspaceCapabilities(session('DRIVER','OWNER_OPERATOR')),workspaceCapabilities(session('DRIVER','SELF_MANAGED_DRIVER')));
 assert.equal(workspaceRoleLabel(null),'');
});

test('authoritative driving and fleet capabilities control navigation independently of legacy role',()=>{
 const owner=(role,drivesTruck)=>({...session(role,role==='DRIVER'?'SELF_MANAGED_DRIVER':'FLEET_TRANSPORTER'),user:{...session(role).user,ownsProviderAccount:true,canManageFleet:true,drivesTruck,currentDriverId:drivesTruck?'local':null,currentDrivenVehicleId:null}});
 for(const role of ['DRIVER','TRANSPORTER']){
  const driving=owner(role,true),managing=owner(role,false);
  assert.deepEqual(links(phoneDestinations(driving)),['/account','/network','/shipments','#menu']);
  assert.deepEqual(links(workspaceDestinations(driving)),['/account','/network','/shipments','/account?tab=vehicles','/support','/account-settings']);
  assert.deepEqual(links(workspaceDestinations(managing)),['/account','/network','/shipments','/support','/account-settings']);
  assert.equal(activeDestination('/fleet',true,driving),'/account');assert.equal(activeDestination('/fleet',true,managing),'/account');
  assert.equal(workspaceCapabilities(driving).drivesTruck,true);assert.equal(workspaceCapabilities(managing).drivesTruck,false);
 }
 const employee={...session('DRIVER','COMPANY_DRIVER'),user:{...session('DRIVER','COMPANY_DRIVER').user,ownsProviderAccount:false,canManageFleet:false,drivesTruck:true,currentDriverId:'local',currentDrivenVehicleId:'assigned'}};
 assert.ok(!links(workspaceDestinations(employee)).includes('/fleet'));assert.equal(workspaceCapabilities(employee).currentDrivenVehicleId,'assigned');
 const denied={...owner('TRANSPORTER',true),user:{...owner('TRANSPORTER',true).user,ownsProviderAccount:false,canManageFleet:false}};
 assert.equal(workspaceCapabilities(denied).canManageFleet,false,'an authoritative denial overrides a legacy owner role');
});
