import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import React from 'react';
import {canRequestPlannedTrip,businessTrackingListQuery,networkTrackingOrigin,networkTrackingHref,resolveNetworkTracking} from '../src/lib/tracking-sessions/network-origin.js';
import {managePartnersHref,privatePartnersHref,partnerApiPath} from '../src/lib/partner-workspace.js';
const id=n=>'20000000-0000-4000-8000-'+String(n).padStart(12,'0');
const workspace={id:id(1),membershipRevision:4,permissions:{tracking:true,capacity:true}};
const fields={workspace:id(1),report:id(2),vehicleId:id(3),route:id(4)};
const point=(label,place_ref)=>({label,place_ref});
const a=point('A',id(21)),b=point('B',id(22)),c=point('C',id(23)),d=point('D',id(24));
const vehicle={id:id(2),vehicle_id:id(3),platform_number:'LG-VEH-ONE',current_route_id:id(4),current_route_points:[a,b],planned_legs:[{route_id:id(5),inquiries:true,reserved:30,ends:'2099-12-31T17:00',route_points:[a,c,d]}]};
test('network actions use separate search and actual workspace scope',()=>{
 const url=new URL(privatePartnersHref('find','@local actor',workspace.id),'https://example.test');
 assert.deepEqual(Object.fromEntries(url.searchParams),{view:'private',partners:'find',workspace:workspace.id,partnerQuery:'@local actor'});
 assert.equal(partnerApiPath('/api/account-directory?q=a',workspace),'/api/account-directory?q=a&workspaceId='+id(1)+'&membershipRevision=4');
});
test('tracking accepts only one exact target and reads selected route from the current permission scope',()=>{
 const query=networkTrackingOrigin(fields);
 assert.equal(new URL(networkTrackingHref(false,fields),'https://example.test').pathname,'/app/business/tracking');
 assert.equal(new URL(networkTrackingHref(true,fields),'https://example.test').pathname,'/business-tracking');
 const suggestion=resolveNetworkTracking(query,workspace,{items:[vehicle]});
 assert.equal(suggestion.query,'LG-VEH-ONE');
 assert.deepEqual(suggestion.trip,{vehicleId:id(3),vehicleNumber:'LG-VEH-ONE',pickup:{label:'A',placeRef:id(21)},delivery:{label:'B',placeRef:id(22)},passing:undefined,extraStops:false});
 const planned=resolveNetworkTracking({...query,route:id(5)},workspace,{items:[vehicle]});
 assert.deepEqual(planned.stops,['A','C','D']);
 assert.deepEqual(planned.trip.passing,{label:'C',placeRef:id(23)});
 for(const altered of [{route:id(17)},{vehicleId:id(16)},{workspace:id(16)},{report:id(7)}])assert.equal(resolveNetworkTracking({...query,...altered},workspace,{items:[vehicle]}),null);
 assert.equal(resolveNetworkTracking(query,{...workspace,permissions:{capacity:false,tracking:true}},{items:[vehicle]}),null);
 assert.equal(resolveNetworkTracking(query,workspace,{items:[{...vehicle,current_signal_geometry_visible:false}]}),null);
 assert.equal(networkTrackingHref(false,{...fields,connection:id(10)}),'');
 assert.equal(networkTrackingHref(false,{...fields,route:[id(8),id(4)]}),'');
});
test('dispatch group handoffs carry only an optional scoped group ID, never a claimed shipment type',()=>{
 const dispatchGroup='abc12300-0000-4000-8000-000000000000';
 const selected={...fields,dispatchGroup:dispatchGroup.toUpperCase(),dispatchOperation:'FULL'};
 for(const route of [undefined,id(4),id(5)])for(const native of [true,false]){
  const url=new URL(networkTrackingHref(native,{...selected,route}),'https://example.test');
  const query=Object.fromEntries(url.searchParams);
  assert.equal(query.dispatchGroup,dispatchGroup);
  assert.equal(Object.hasOwn(query,'dispatchOperation'),false);
  const origin=networkTrackingOrigin(query);
  const {trip}=resolveNetworkTracking(origin,workspace,{items:[vehicle]});
  assert.equal(trip.dispatchGroup,dispatchGroup);
  assert.equal(Object.hasOwn(trip,'dispatchOperation'),false);
  assert.equal(resolveNetworkTracking(origin,{...workspace,permissions:{tracking:true,capacity:false}},{items:[vehicle]}),null);
  assert.equal(businessTrackingListQuery(query,workspace.id).dispatchGroup,dispatchGroup);
  assert.deepEqual(businessTrackingListQuery(query,id(34)),{});
 }
 for(const invalid of ['local','',null,[dispatchGroup,dispatchGroup]]){
  assert.equal(networkTrackingHref(false,{...fields,dispatchGroup:invalid}),'');
 }
 assert.equal(networkTrackingHref(false,{workspace:workspace.id,connection:id(11),dispatchGroup}),'');
 assert.equal(networkTrackingOrigin({dispatchGroup}).kind,'invalid');
});

test('shift links carry a vehicle and one shift ID without a group, report, route or inferred stops',()=>{
 const shiftId='ab612300-0000-4000-8000-000000000000';
 const keys={workspace:workspace.id,vehicle:vehicle.platform_number,vehicleId:vehicle.vehicle_id,shiftId};
 for(const native of [true,false]){
  const href=networkTrackingHref(native,{...keys,shiftId:shiftId.toUpperCase(),point:'Private instructions',operation:'LOCAL'});
  const query=Object.fromEntries(new URL(href,'https://example.test').searchParams);
  assert.deepEqual(query,keys);
  const origin=networkTrackingOrigin(query);
  const suggestion=resolveNetworkTracking(origin,workspace,{items:[vehicle]});
  assert.deepEqual(suggestion.trip,{vehicleId:vehicle.vehicle_id,vehicleNumber:vehicle.platform_number,shiftId,extraStops:false});
  assert.deepEqual(suggestion.stops,[]);
  assert.deepEqual(businessTrackingListQuery(query,workspace.id),keys);
  assert.equal(resolveNetworkTracking(origin,workspace,{items:[{...vehicle,dispatch_unavailable:true}]}),null);
  assert.equal(resolveNetworkTracking(origin,{...workspace,id:id(7)},{items:[vehicle]}),null);
 }
 for(const patch of [{shiftId:''},{shiftId:[shiftId,shiftId]},{shiftId:null},{shiftId:'parcel'},
  {report:id(66),vehicle:undefined},{connection:id(3)},{route:id(9)},{dispatchGroup:id(12)}]){
  assert.equal(networkTrackingHref(false,{...keys,...patch}),'');
 }
 assert.equal(networkTrackingOrigin({shiftId}).kind,'invalid');
});

test('dispatch keeps the selected vehicle timetable separate from shipment deadlines',()=>{
 const row={...vehicle,journey_start_at:'2027-01-02T04:00Z',journey_end_at:'2027-01-02T13:00Z'};
 const from=(data,route)=>resolveNetworkTracking(networkTrackingOrigin({...fields,route,starts:'2099-02-18T01:10Z'}),workspace,{items:[data]}).trip;
 const now=from(row,id(4)),planned=from(row,id(5));
 assert.deepEqual(now.timetable,{current:true,starts:'2027-01-02T04:00:00.000Z',ends:'2027-01-02T13:00:00.000Z'});
 assert.deepEqual(planned.timetable,{current:false,starts:'',ends:'2099-12-31T14:00:00.000Z'});
 assert.equal(from(row,undefined).timetable,undefined);
 assert.equal(from({...row,journey_end_at:'invalid'},id(4)).timetable,undefined);
 for(const trip of [now,planned]){
  assert.equal(trip.pickupDate,undefined);assert.equal(trip.deliveryDate,undefined);
 }
});

test('long or older routes ask for confirmation without choosing an arbitrary via city',()=>{
 const query=networkTrackingOrigin(fields);
 const route={...vehicle,current_route_points:[a,b,c,{label:'D'}]};
 const {trip}=resolveNetworkTracking(query,workspace,{items:[route]});
 assert.equal(trip.extraStops,true);
 assert.equal(trip.passing,undefined);
 assert.equal(trip.pickup.placeRef,id(21));
 assert.deepEqual(trip.delivery,{label:'D',placeRef:''});
});
test('only an accepted scoped transporter partner can prefill a tracking search',()=>{
 const query=networkTrackingOrigin({workspace:id(1),connection:id(10)}),row={id:id(10),status:'ACCEPTED',account:{kind:'ORGANIZATION',name:'Freight',handle:'freight'}};
 assert.deepEqual(resolveNetworkTracking(query,workspace,{items:[row]}),{label:'Freight',query:'freight',stops:[]});
 for(const altered of [{status:'PENDING'},{id:id(16)},{account:{kind:'BUSINESS',name:'Enterprise',handle:'enterprise'}}])assert.equal(resolveNetworkTracking(query,workspace,{items:[{...row,...altered}]}),null);
 assert.equal(resolveNetworkTracking(query,{...workspace,permissions:{tracking:false,capacity:true}},{items:[row]}),null);
});

function trackingPage(overrides){
 const filename='src/app/app/business/tracking/page.tsx',source=ts.createSourceFile(filename,readFileSync(filename,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const noImports=ts.createPrinter().printFile(ts.factory.updateSourceFile(source,source.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(noImports,{fileName:filename,compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const ports={React,SurfaceSkeleton:'SurfaceSkeleton',businessTrackingListQuery,networkTrackingOrigin,resolveNetworkTracking,managePartnersHref,
  Text:'Text',Link:'Link',PageHeader:'PageHeader',ClipboardCheck:'ClipboardCheck',Package:'Package',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',
  BusinessTrackingSessions:'BusinessTrackingSessions',styles:{},...overrides,
 };
 const exports={};new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 return query=>exports.default({searchParams:Promise.resolve(query)});
}

test('Tracking-only workspace members can open an accepted partner handoff without reading private capacity',async()=>{
 const scoped={...workspace,name:'Workspace',permissions:{tracking:true,capacity:false,team:false}},actor=id(11),reads=[];
 const partner={id:id(10),status:'ACCEPTED',account:{kind:'ORGANIZATION',name:'Freight',handle:'freight'}};
 let sharedReads=0;
 const open=trackingPage({dispatchAuthority:async(actorId,ws)=>{assert.equal(actorId,actor);assert.equal(ws.id,scoped.id);return {allowed:false,unavailable:false};},
  requireBusinessWorkspace:async permission=>{assert.equal(permission,'tracking');return {user:{id:actor},workspace:scoped};},
  listBusinessCapacity:async()=>assert.fail('No vehicle capacity read is allowed for the Tracking-only member'),
  accountDirectoryPort:(_client,{scope})=>({acceptedConnections:async user=>{reads.push({scope,user});return [partner];}}),
  listBusinessTracking:async(actorId,workspaceId,page)=>{
   sharedReads++;assert.equal(actorId,actor);assert.equal(workspaceId,scoped.id);assert.equal(page,1);
   if(sharedReads>1)throw Error('Unavailable');
   return {shipments:[],page:1,pageCount:1};
  },
 });
 const rendered=await open({workspace:scoped.id,connection:partner.id});
 assert.deepEqual(reads,[{scope:{id:scoped.id,membershipRevision:scoped.membershipRevision},user:actor}]);
 const [header,sessions]=React.Children.toArray(rendered.props.children);
 assert.equal(header.props.action.props.href,managePartnersHref('connections','',scoped.id));
 assert.equal(sessions.props.initialVehicleSearch,'freight');
 assert.equal(sessions.props.listActions,undefined,'a partner is not a filter on either shipment collection');
 assert.equal(sessions.props.canCreate,false);
 assert.equal(sharedReads,0,'The session toolbar can render before reading shared shipments');
 const [personal,shared]=React.Children.toArray(sessions.props.sharedShipments.props.children);
 assert.equal(personal.props.href,'/app/tracking?view=personal');
 assert.equal(shared.type,React.Suspense);
 assert.equal(shared.props.fallback.props.label,'Loading Tracking');
 const pane=shared.props.children;
 const blank=await pane.type(pane.props);
 assert.equal(sharedReads,1);assert.equal(blank.props.children[0].type,'section');
 const denied=await pane.type(pane.props);
 assert.equal(denied.props.role,'alert','A failed read only affects shared shipments');
 const disallowed=await open({workspace:id(29),connection:partner.id});
 assert.equal(disallowed.props.children[2].props.href,managePartnersHref('connections','',scoped.id));
 for(const stale of [fields,{workspace:id(4),report:id(2),vehicleId:id(3)},{workspace:'invalid'}]){
  const invalid=await open(stale);
  const links=React.Children.toArray(invalid.props.children).filter(child=>child.type==='Link');
  assert.deepEqual(links.map(link=>link.props.href),['/app/business/tracking'],'no dispatch loop for a tracking-only member');
 }
 assert.equal(reads.length,1);
});

test('Back to Dispatch preserves the selected vehicle and only a currently authorized group',async()=>{
 const group=id(99),actor=id(11),reads=[],results=[];
 const open=trackingPage({
  requireBusinessWorkspace:async()=>({user:{id:actor},workspace}),
  dispatchAuthority:async()=>({allowed:true,unavailable:false}),
  listBusinessCapacity:async(user,team,filters)=>{
   assert.equal(user,actor);assert.equal(team,workspace.id);
   reads.push(filters);
   const result=results.shift();
   if(result instanceof Error)throw result;
   assert.ok(result,'no unexpected capacity reads');
   return result;
  },
 });
 const selected={workspace:workspace.id,vehicleId:id(3),vehicle:vehicle.platform_number,dispatchGroup:group,returnTo:'https://example.invalid'};
 const back=element=>Object.fromEntries(new URL(element.props.action.props.href,'https://example.test').searchParams);
 const sharedQuery=sessions=>sessions.props.sharedShipments.props.children[1].props.children.props.listQuery;
 for(const [query,target] of [[selected,{vehicle:vehicle.platform_number}],[{...fields,dispatchGroup:group},{truck:id(2)}]]){
  results.push({items:[vehicle]});
  const [header,sessions]=React.Children.toArray((await open(query)).props.children);
  assert.deepEqual(reads.splice(0),[{...target,dispatchGroup:group}]);
  assert.deepEqual(back(header),{view:'private',workspace:workspace.id,...target,dispatchGroup:group});
  assert.equal(sessions.props.initialTrip.dispatchGroup,group);
  assert.equal(sharedQuery(sessions).dispatchGroup,group);

  results.push({items:[]},{items:[vehicle]});
  const [fallback,notice,recovered]=React.Children.toArray((await open(query)).props.children);
  assert.deepEqual(reads.splice(0),[{...target,dispatchGroup:group},target]);
  assert.deepEqual(back(fallback),{view:'private',workspace:workspace.id,...target});
  assert.equal(notice.props.role,'status');
  assert.equal(notice.props.children.props.message,'The group filter no longer applies to this vehicle.');
  assert.equal(recovered.props.initialTrip.vehicleId,selected.vehicleId);
  assert.equal(Object.hasOwn(recovered.props.initialTrip,'dispatchGroup'),false);
  assert.equal(Object.hasOwn(sharedQuery(recovered),'dispatchGroup'),false);
 }
 for(const missing of [[],[{...vehicle,vehicle_id:id(7)}],[{...vehicle,current_route_id:id(8)}]]){
  results.push({items:[]},{items:missing});
  const children=React.Children.toArray((await open({...fields,dispatchGroup:group})).props.children);
  assert.equal(children.some(child=>child.type==='BusinessTrackingSessions'),false);
  assert.deepEqual(children.filter(child=>child.type==='Link').map(child=>child.props.href),['/?view=private&workspace='+workspace.id,'/app/business/tracking']);
  assert.equal(reads.splice(0).length,2);
 }
 results.push({items:[],filterError:'invalid'});
 await open(selected);assert.equal(reads.splice(0).length,1);
 results.push(Error('BUSINESS_FORBIDDEN'));
 await assert.rejects(open(selected),/BUSINESS_FORBIDDEN/);
 assert.equal(reads.splice(0).length,1);
 for(const bad of [{workspace:id(4)},{dispatchGroup:[group,group]},{dispatchGroup:'other'}]){
  await open({...selected,...bad});
  assert.equal(reads.length,0);
 }
});

test('planned requests respect the latest reservation, inquiry policy and local arrival even on a saved link',()=>{
 const query=networkTrackingOrigin({...fields,route:id(5)});
 const leg=vehicle.planned_legs[0];
 for(const change of [{reserved:100},{reserved:-1},{reserved:'50'},{inquiries:false},{ends:'2001-12-31T17:00'},{ends:'invalid'},{starts:'2099-12-31T18:00'}]){
  const items=[{...vehicle,planned_legs:[{...leg,...change}]}];
  assert.equal(resolveNetworkTracking(query,workspace,{items}),null);
  assert.ok(resolveNetworkTracking(networkTrackingOrigin(fields),workspace,{items}));
 }
 assert.equal(canRequestPlannedTrip(leg,Date.parse('2099-12-31T14:00Z')),false);
 assert.equal(canRequestPlannedTrip({...leg,ends:null,reserved:null}),true);
});
test('Assign shipment from a vehicle authorizes the exact share and leaves shipment cities to the owner',()=>{
 const target={workspace:workspace.id,vehicle:'LG-VEH-ONE',vehicleId:id(3)};
 const query=networkTrackingOrigin(target);
 assert.equal(query.kind,'vehicle');
 assert.deepEqual(businessTrackingListQuery(target,workspace.id),target);
 assert.deepEqual(resolveNetworkTracking(query,workspace,{items:[{...vehicle,current_route_points:[],current_signal_geometry_visible:false}]}),{
  label:'LG-VEH-ONE',query:'LG-VEH-ONE',stops:[],trip:{vehicleId:id(3),vehicleNumber:'LG-VEH-ONE',extraStops:false}
 });
 assert.equal(resolveNetworkTracking(query,{...workspace,permissions:{capacity:false,tracking:true}},{items:[vehicle]}),null);
 assert.equal(resolveNetworkTracking(query,workspace,{items:[{...vehicle,vehicle_id:id(9)}]}),null);
 assert.equal(resolveNetworkTracking(query,workspace,{items:[]}),null);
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
