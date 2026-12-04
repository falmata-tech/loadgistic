import test from 'node:test';
import assert from 'node:assert/strict';
import {businessTrackingListQuery,networkTrackingOrigin,networkTrackingHref,resolveNetworkTracking} from '../src/lib/tracking-sessions/network-origin.js';
import {privatePartnersHref,partnerApiPath} from '../src/lib/partner-workspace.js';
const id=n=>'20000000-0000-4000-8000-'+String(n).padStart(12,'0');
const workspace={id:id(1),membershipRevision:4,permissions:{tracking:true,capacity:true}};
const fields={workspace:id(1),report:id(2),vehicleId:id(3),route:id(4)};
const vehicle={id:id(2),vehicle_id:id(3),platform_number:'LG-VEH-ONE',current_route_id:id(4),current_route_points:[{label:'A'},{label:'B'}],planned_legs:[{route_id:id(5),route_points:[{label:'A'},{label:'C'},{label:'D'}]}]};
test('network actions use separate search and actual workspace scope',()=>{
 const url=new URL(privatePartnersHref('find','@local actor',workspace.id),'https://example.test');
 assert.deepEqual(Object.fromEntries(url.searchParams),{view:'private',partners:'find',workspace:workspace.id,partnerQuery:'@local actor'});
 assert.equal(partnerApiPath('/api/account-directory?q=a',workspace),'/api/account-directory?q=a&workspaceId='+id(1)+'&membershipRevision=4');
});
test('tracking accepts only one exact target and reads selected route from the current permission scope',()=>{
 const query=networkTrackingOrigin(fields);
 assert.equal(new URL(networkTrackingHref(false,fields),'https://example.test').pathname,'/app/business/tracking');
 assert.equal(new URL(networkTrackingHref(true,fields),'https://example.test').pathname,'/business-tracking');
 assert.deepEqual(resolveNetworkTracking(query,workspace,{items:[vehicle]}),{label:'LG-VEH-ONE',query:'LG-VEH-ONE',stops:['A','B']});
 assert.deepEqual(resolveNetworkTracking({...query,route:id(5)},workspace,{items:[vehicle]}).stops,['A','C','D']);
 for(const altered of [{route:id(17)},{vehicleId:id(16)},{workspace:id(16)},{report:id(7)}])assert.equal(resolveNetworkTracking({...query,...altered},workspace,{items:[vehicle]}),null);
 assert.equal(resolveNetworkTracking(query,{...workspace,permissions:{capacity:false,tracking:true}},{items:[vehicle]}),null);
 assert.equal(resolveNetworkTracking(query,workspace,{items:[{...vehicle,current_signal_geometry_visible:false}]}),null);
 assert.equal(networkTrackingHref(false,{...fields,connection:id(10)}),'');
 assert.equal(networkTrackingHref(false,{...fields,route:[id(8),id(4)]}),'');
});
test('only an accepted scoped transporter partner can prefill a tracking search',()=>{
 const query=networkTrackingOrigin({workspace:id(1),connection:id(10)}),row={id:id(10),status:'ACCEPTED',account:{kind:'ORGANIZATION',name:'Freight',handle:'freight'}};
 assert.deepEqual(resolveNetworkTracking(query,workspace,{items:[row]}),{label:'Freight',query:'freight',stops:[]});
 for(const altered of [{status:'PENDING'},{id:id(16)},{account:{kind:'BUSINESS',name:'Enterprise',handle:'enterprise'}}])assert.equal(resolveNetworkTracking(query,workspace,{items:[{...row,...altered}]}),null);
 assert.equal(resolveNetworkTracking(query,{...workspace,permissions:{tracking:false,capacity:true}},{items:[row]}),null);
});

test('a new report and changed estimate retain the same authorized physical vehicle and route',()=>{
 const durable=networkTrackingOrigin({workspace:id(1),vehicleId:id(3),vehicle:'LG-VEH-ONE',route:id(4)});
 const refreshed={...vehicle,id:id(17),available_percent:10};
 assert.equal(resolveNetworkTracking(durable,workspace,{items:[refreshed]}).label,'LG-VEH-ONE');
 for(const changed of [{vehicle_id:id(9)},{platform_number:'LG-VEH-TWO'},{current_route_id:id(15)}])
  assert.equal(resolveNetworkTracking(durable,workspace,{items:[{...refreshed,...changed}]}),null);
 assert.equal(networkTrackingOrigin({...fields,vehicle:'LG-VEH-ONE'}).kind,'invalid');
});

test('business tracking list and detail preserve only the current workspace’s origin and page',()=>{
 const query={...fields,page:'3',returnTo:'https://other.example',code:'private'};
 const copied=businessTrackingListQuery(query,workspace.id);
 assert.deepEqual(copied,{...fields,page:'3'});
 assert.deepEqual(businessTrackingListQuery(copied,workspace.id),copied);
 assert.deepEqual(businessTrackingListQuery({workspace:id(1),connection:id(10),page:'1'},workspace.id),{workspace:id(1),connection:id(10)});
 assert.deepEqual(businessTrackingListQuery(query,id(7)),{page:'3'});
 assert.deepEqual(businessTrackingListQuery({...query,route:[id(4)],page:'-1'},workspace.id),{});
});
