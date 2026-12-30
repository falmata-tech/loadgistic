import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import React from 'react';
import {businessTrackingListQuery,networkTrackingOrigin,networkTrackingHref,resolveNetworkTracking} from '../src/lib/tracking-sessions/network-origin.js';
import {managePartnersHref,privatePartnersHref,partnerApiPath} from '../src/lib/partner-workspace.js';
const id=n=>'20000000-0000-4000-8000-'+String(n).padStart(12,'0');
const workspace={id:id(1),membershipRevision:4,permissions:{tracking:true,capacity:true}};
const fields={workspace:id(1),report:id(2),vehicleId:id(3),route:id(4)};
const point=(label,place_ref)=>({label,place_ref});
const a=point('A',id(21)),b=point('B',id(22)),c=point('C',id(23)),d=point('D',id(24));
const vehicle={id:id(2),vehicle_id:id(3),platform_number:'LG-VEH-ONE',current_route_id:id(4),current_route_points:[a,b],planned_legs:[{route_id:id(5),route_points:[a,c,d]}]};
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

test('Tracking-only workspace members can open an accepted partner handoff without reading private capacity',async()=>{
 const filename='src/app/app/business/tracking/page.tsx',source=ts.createSourceFile(filename,readFileSync(filename,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const noImports=ts.createPrinter().printFile(ts.factory.updateSourceFile(source,source.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(noImports,{fileName:filename,compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const scoped={...workspace,name:'Workspace',permissions:{tracking:true,capacity:false,team:false}},actor=id(11),reads=[];
 const partner={id:id(10),status:'ACCEPTED',account:{kind:'ORGANIZATION',name:'Freight',handle:'freight'}};
 let sharedReads=0;
 const ports={React,SurfaceSkeleton:'SurfaceSkeleton',businessTrackingListQuery,networkTrackingOrigin,resolveNetworkTracking,managePartnersHref,
  requireBusinessWorkspace:async permission=>{assert.equal(permission,'tracking');return {user:{id:actor},workspace:scoped};},
  listBusinessCapacity:async()=>assert.fail('No vehicle capacity read is allowed for the Tracking-only member'),
  accountDirectoryPort:(_client,{scope})=>({acceptedConnections:async user=>{reads.push({scope,user});return [partner];}}),
  listBusinessTracking:async(actorId,workspaceId,page)=>{
   sharedReads++;assert.equal(actorId,actor);assert.equal(workspaceId,scoped.id);assert.equal(page,1);
   if(sharedReads>1)throw Error('Unavailable');
   return {shipments:[],page:1,pageCount:1};
  },
  Text:'Text',Link:'Link',PageHeader:'PageHeader',ClipboardCheck:'ClipboardCheck',Package:'Package',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',
  BusinessTrackingSessions:'BusinessTrackingSessions',styles:{},
 };
 const exports={};new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);
 const open=query=>exports.default({searchParams:Promise.resolve(query)});
 const rendered=await open({workspace:scoped.id,connection:partner.id});
 assert.deepEqual(reads,[{scope:{id:scoped.id,membershipRevision:scoped.membershipRevision},user:actor}]);
 const [header,sessions]=rendered.props.children;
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
