import test from 'node:test';
import assert from 'node:assert/strict';
import {corridorMidpoint,directoryCorridorLabels,directoryFleet,directoryGroupKind,directoryGroups,directoryMarkerLabel,directoryPreferredCoverage,directoryResultDetail,directorySelectedTruck,directoryVehicleRows,directoryMarkers,directoryProviderDocuments,directoryOptions,directoryProviderKind,filterDirectory,emptyDirectoryFilters,readDirectory} from '../src/lib/transporter-directory.ts';
const stop=(label,x)=>({label,point:[x,0]});
const route=[stop('A',0),stop('B',1),stop('C',10)];
const box={id:'box',name:'Box',number:'1',configuration:'Box',licence:false,ownership:false,permission:false,routes:[route]};
const flat={...box,id:'flat',configuration:'Flat',licence:true,routes:[[stop('D',20),stop('E',21)]]};
const fleet={name:'Fleet',handle:'fleet',city:'Depot',base:[25,10],company:true,trucks:[box,flat]};
test('the truck sits halfway along the preferred line, including unequal segments and repeated stops',()=>{
 assert.deepEqual(corridorMidpoint(route),[5,0]);assert.deepEqual(corridorMidpoint([route[0],...route]),[5,0]);assert.equal(corridorMidpoint([]),null);
 assert.deepEqual(directoryMarkers([fleet])[0].point,fleet.base);
 assert.deepEqual(directoryMarkers([fleet],fleet,box).map(marker=>marker.key),[fleet.handle,box.id]);
 assert.equal(directoryMarkers([],{...fleet,trucks:[]})[0].company,true);
 const [depot,...vehicles]=directoryMarkers([fleet],fleet);
 assert.deepEqual(depot.point,fleet.base);assert.equal(depot.company,true);assert.equal(depot.truck,undefined);
 assert.deepEqual(vehicles[0].point,[5,0]);assert.deepEqual(vehicles[1].point,[20.5,0]);
 assert.deepEqual(directoryMarkers([{...fleet,trucks:[{...box,routes:[]}]}])[0].point,fleet.base);
});
test('combined directory filters match one vehicle and one preferred corridor, in either direction',()=>{
 const match=filterDirectory([fleet],{...emptyDirectoryFilters,from:'C',to:'A',equipment:'Box'},'fleet');
 assert.deepEqual(match[0].trucks,[box]);assert.equal(directoryMarkers(match)[0].company,true);
 for(const filters of [{equipment:'Flat',from:'A'},{from:'A',to:'E'},{base:'Other'}])assert.equal(filterDirectory([fleet],{...emptyDirectoryFilters,...filters},'').length,0);
});
test('preferred areas match published catalog points on the same vehicle and in the same area',()=>{
 const boundary=(prefix,x)=>[
  {label:prefix+' NW',point:[x,2]},{label:prefix+' SW',point:[x,0]},
  {label:prefix+' SE',point:[x+2,0]},{label:prefix+' NE',point:[x+2,2]}
 ];
 const west={...box,routes:[],areas:[boundary('West',0)]},east={...flat,routes:[],areas:[boundary('East',4)]};
 const coveredFleet={...fleet,trucks:[west,east]};
 const places=[{...fleet,handle:'inside',city:'Market',base:[1,1],trucks:[]},{...fleet,handle:'outside',city:'Airport',base:[3,1],trucks:[]}];
 const rows=[coveredFleet,...places];
 const matching=(from,to,equipment='')=>filterDirectory(rows,{...emptyDirectoryFilters,from,to,equipment},'');
 assert.deepEqual(matching('Market','West NE')[0].trucks,[west]);
 assert.deepEqual(matching('West NE','Market')[0].trucks,[west]);
 assert.deepEqual(matching('West NE','East NE'),[]);
 assert.deepEqual(matching('Market','Airport'),[]);
 assert.deepEqual(matching('Market','West NE','Flat'),[]);
 assert.ok(directoryOptions(rows,'from',emptyDirectoryFilters).includes('Market'));
 assert.deepEqual(directoryOptions(rows,'to',{...emptyDirectoryFilters,from:'Market'}),['West NE','West NW','West SE','West SW']);
 assert.deepEqual(filterDirectory([{...coveredFleet,trucks:[{...west,areas:[...west.areas,...east.areas]}]}],{...emptyDirectoryFilters,from:'West NE',to:'East NE'},''),[]);
});
test('independent providers and fleets each reveal vehicle pins without moving their base anchor',()=>{
 const company={...fleet,trucks:[box]},independent={...company,name:'Owner',handle:'owner',company:false,trucks:[{...box,id:'owner-truck',number:'2'}]};
 const [companyPin,ownerPin]=directoryMarkers([company,independent]);
 assert.deepEqual(companyPin.point,company.base);assert.equal(companyPin.company,true);assert.equal(companyPin.truck,undefined);
 assert.equal(directorySelectedTruck(company,''),undefined);assert.equal(directorySelectedTruck(company,box.id),box);
 assert.equal(directorySelectedTruck(company,independent.trucks[0].id),undefined);
 assert.deepEqual(directoryMarkers([company],company)[0],companyPin);
 assert.deepEqual(ownerPin.point,independent.base);assert.equal(ownerPin.company,false);assert.equal(directorySelectedTruck(independent,''),independent.trucks[0]);
 const [driver,vehicle]=directoryMarkers([company,independent],independent);
 assert.deepEqual(driver,ownerPin);assert.deepEqual(vehicle.point,[5,0]);
 assert.equal(directoryMarkerLabel(companyPin),'Fleet · @fleet');assert.equal(directoryMarkerLabel(ownerPin),'Owner · @owner');
 assert.equal(directoryMarkerLabel(vehicle),'Owner · @owner · Box · 2');
 assert.deepEqual(directoryGroups(directoryMarkers([],{...independent,base:[5,0]})).map(directoryGroupKind),['driver','truck']);
 const sameCity={...ownerPin,point:companyPin.point};
 for(const [fleets,drivers] of [[1,1],[2,1],[1,2],[2,2]]){
  const members=[...Array.from({length:fleets},(_,i)=>({...companyPin,key:'fleet'+i})),...Array.from({length:drivers},(_,i)=>({...sameCity,key:'driver'+i}))];
  const groups=directoryGroups(members);
  assert.deepEqual(groups.map(directoryGroupKind),['company','driver']);
  assert.deepEqual(groups.map(g=>g.length),[fleets,drivers]);
  assert.ok(groups.every(g=>g.every(m=>m.company===g[0].company)));
 }
 assert.equal(directoryMarkers([{...independent,trucks:[]}])[0].company,false);
 const personalFleet={...fleet,company:false};
 const [filtered]=filterDirectory([personalFleet],{...emptyDirectoryFilters,operator:'Independent driver',equipment:'Box'},'');
 assert.equal(directoryFleet(filtered),true);assert.equal(directorySelectedTruck(filtered,''),undefined);
 assert.equal(filterDirectory([filtered],{...emptyDirectoryFilters,from:'A'},'')[0].totalTrucks,2);
});
test('preferred coverage keeps the selected vehicle’s public route and area separate',()=>{
 const area=[stop('North',20),stop('Central',21),{label:'East',point:[20,1]}];
 const vehicle={...box,areas:[area]},provider={...fleet,company:false,trucks:[vehicle],serviceRoutes:[flat.routes[0]]};
 assert.deepEqual(directoryPreferredCoverage(provider),{routes:provider.serviceRoutes,areas:[area]});
 assert.deepEqual(directoryPreferredCoverage(provider,vehicle),{routes:[route],areas:[area]});
 assert.deepEqual(directoryPreferredCoverage({...provider,serviceRoutes:undefined}),{routes:[route],areas:[area]});
});
test('overlapping fleet trucks with identical makes have distinct identities within one transporter',()=>{
 const company={...fleet,trucks:[box,{...box,id:'second',number:'2'}]};
 const root=directoryMarkers([company]);assert.equal(root.length,1);assert.equal(root[0].provider,company);
 const [garage,cluster]=directoryGroups(directoryMarkers([company],company));
 assert.deepEqual(garage,root);
 assert.deepEqual(cluster.map(directoryMarkerLabel),['Fleet · @fleet · Box · 1','Fleet · @fleet · Box · 2']);
 assert.deepEqual(cluster.map(marker=>marker.key),['box','second']);assert.ok(cluster.every(marker=>marker.provider===company));
});
test('directory walks every bounded page and refuses a stuck cursor',async()=>{
 let calls=0;assert.equal((await readDirectory('',async()=>++calls===1?{items:[fleet],next:'fleet'}:{items:[{...fleet,handle:'two'}],next:null})).length,2);
 await assert.rejects(readDirectory('',async()=>({items:[],next:'repeat'})),/cursor/);
});

test('the card prioritizes published service and reviewed trucks without changing the directory payload',()=>{
 const plain={...box,id:'draft-service',routes:[]},reviewed={...plain,id:'documented',ownership:true};
 const rows=[plain,reviewed,flat,box];
 assert.deepEqual(directoryVehicleRows(rows).map(v=>v.id),['flat','box','documented','draft-service']);
 assert.equal(rows[0],plain);
 const within=['Adama, Ethiopia','Awash, Ethiopia'].map((v,i)=>stop(v,i));
 const across=['Nairobi, Kenya','Kampala, Uganda'].map((v,i)=>stop(v,i));
 assert.deepEqual(directoryCorridorLabels(within),['Adama','Awash']);
 assert.deepEqual(directoryCorridorLabels(across),across.map(s=>s.label));
 assert.deepEqual(directoryCorridorLabels([stop('Depot',0),stop('Port',1)]),['Depot','Port']);
});

test('account results keep the public handle and vehicle number searchable in either format',()=>{
 const driver={...fleet,company:false,handle:'freight-driver',trucks:[{...box,number:'LG-VEH-O05'}]};
 const old={...driver,trucks:[{...box,number:'LG-TRK-O05'}]};
 for(const p of [driver,old])for(const term of ['@freight-driver','lg-trk-o05','LG-VEH-O05']){
  assert.deepEqual(filterDirectory([p],emptyDirectoryFilters,term),[p]);
 }
 assert.equal(directoryResultDetail(driver,'Independent driver'),'@freight-driver · LG-VEH-O05 · Independent driver');
 assert.equal(directoryResultDetail(fleet,'Fleet operator'),'@fleet · Fleet operator');
});

test('a basic provider can be found by handle without implying a published fleet size',()=>{
 const basic={...fleet,name:'@independent',handle:'independent',company:false,hasPublicProfile:false,trucks:[],history:{brokers:0,deliveries:0}};
 const [marker]=directoryMarkers([basic]);
 assert.equal(directoryMarkerLabel(marker),'@independent');
 assert.equal(directoryResultDetail(basic,'Independent driver'),'Independent driver');
 assert.deepEqual(filterDirectory([basic],emptyDirectoryFilters,'@independent'),[basic]);
 assert.deepEqual(filterDirectory([basic],{...emptyDirectoryFilters,fleetSize:'0'},''),[]);
});

test('public discovery matches the provider and a single published service corridor',()=>{
 const owner={...fleet,company:false,providerDocuments:['IDENTITY','DRIVER_IDENTITY'],history:{brokers:1,deliveries:5},trucks:[flat]};
 const company={...fleet,providerDocuments:['BUSINESS_LICENSE'],serviceRoutes:[[stop('North',0),stop('Central',1),stop('East',2)],[stop('West',3),stop('South',4)]],history:{brokers:5,deliveries:25}};
 const candidates=[owner,company];
 const matches=(fields,rows=candidates)=>filterDirectory(rows,{...emptyDirectoryFilters,...fields},'');
 assert.deepEqual(directoryProviderDocuments(owner),['National ID','Driving licence']);
 assert.equal(directoryProviderKind(owner),'Independent driver');
 assert.deepEqual(matches({operator:'Independent driver',accountProof:'National ID',brokers:'1+',deliveries:'5+'}),[owner]);
 assert.deepEqual(matches({operator:'Fleet operator',accountProof:'Business license',brokers:'5+',deliveries:'25+'}),[company]);
 assert.equal(matches({operator:'Self-managed driver'}).length,0);
 assert.equal(matches({accountProof:'Driving licence',equipment:'Box'}).length,0);
 assert.equal(matches({from:'North',to:'West'}).length,0);
 assert.equal(matches({from:'North',to:'A'}).length,0);
 assert.deepEqual(matches({from:'East',to:'North',equipment:'Box'})[0].trucks,[box]);
 assert.deepEqual(matches({from:'East',to:'North'},[{...company,trucks:[]}])[0].trucks,[]);
 assert.deepEqual(directoryOptions(candidates,'to',{...emptyDirectoryFilters,from:'East'}),['Central','North']);
 assert.deepEqual(matches({from:'E',to:'D',equipment:'Flat',operator:'Independent driver'}).map(r=>r.handle),[owner.handle]);
 for(const [total,group] of [[0,'0'],[1,'1'],[2,'2–5'],[5,'2–5'],[6,'6–20'],[20,'6–20'],[21,'21+']]){
  const provider={...company,totalTrucks:total};
  assert.equal(matches({fleetSize:group},[provider]).length,1);
  assert.equal(matches({fleetSize:group==='21+'?'6–20':'21+'},[provider]).length,0);
 }
 assert.equal(matches({accountProof:'Not published'}).length,0);
 assert.equal(matches({brokers:'not a threshold'}).length,0);
});
