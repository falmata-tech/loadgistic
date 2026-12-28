import test from 'node:test';
import assert from 'node:assert/strict';
import {corridorMidpoint,directoryCorridorLabels,directoryFleet,directoryGroupKind,directoryGroups,directoryMarkerLabel,directoryPreferredCoverage,directoryResultDetail,directorySelectedTruck,directoryVehicleRows,directoryMarkers,directoryProviderDocuments,directoryOptions,directoryProviderKind,filterDirectory,emptyDirectoryFilters,readDirectory} from '../src/lib/transporter-directory.ts';
import {directoryActiveFilterCount,directorySelectedFilterValues,directoryVehicleHasCoverage,toggleDirectoryFilterValue} from '../src/lib/transporter-directory.ts';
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
test('curated fleets spread preview vehicles along a shared public corridor while real anchors stay put',()=>{
 const example={...fleet,example:true,trucks:[
  {...box,id:'forward',number:'LG-VEH-F0101'},
  {...box,id:'reverse',number:'LG-VEH-F0107',routes:[[...route].reverse()]},
  {...box,id:'other',number:'LG-VEH-OTHER'}
 ]};
 const [office,forward,reverse,other]=directoryMarkers([example],example);
 assert.deepEqual(office.point,fleet.base);
 assert.notDeepEqual(forward.point,reverse.point);
 for(const marker of [forward,reverse]){
  assert.equal(marker.point[1],0);
  assert.ok(marker.point[0]>=3.2&&marker.point[0]<=6.8);
  assert.deepEqual(directoryMarkers([example],example,marker.truck)[1].point,marker.point);
 }
 assert.deepEqual(other.point,[5,0]);
 for(const ordinary of [{...example,example:false},{...example,company:false}]){
  assert.ok(directoryMarkers([ordinary],ordinary).slice(1).every(marker=>marker.point[0]===5));
 }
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
test('public vehicle pins require published coverage and the depot remains selectable',()=>{
 const absent={...box,id:'unmapped',routes:[],currentLocation:[60,4],plannedRoutes:[route],availableSpace:80};
 const invalid={...box,id:'invalid',routes:[[stop('Repeat',3),stop('Repeat again',3)]],areas:[[stop('Line A',1),stop('Line B',2),stop('Line C',3)]]};
 const triangle=[{label:'North',point:[20,2]},stop('West',19),stop('East',21)];
 const areaOnly={...box,id:'area-only',routes:[],areas:[[...triangle,triangle[0]]]};
 const provider={...fleet,trucks:[absent,invalid,areaOnly,box],serviceRoutes:[[stop('Provider only',40),stop('Provider branch',44)]]};
 assert.deepEqual(directoryMarkers([provider],provider).map(marker=>marker.key),[provider.handle,areaOnly.id,box.id]);
 assert.deepEqual(directoryMarkers([provider],provider,areaOnly)[1].point,[20,2/3]);
 for(const v of [absent,invalid]){
  assert.equal(directoryVehicleHasCoverage(v),false);
  assert.deepEqual(directoryMarkers([provider],provider,v).map(marker=>marker.point),[provider.base]);
  assert.deepEqual(directoryPreferredCoverage(provider,v),{routes:[],areas:[]});
  assert.equal(directorySelectedTruck(provider,v.id),v);
 }
 assert.equal(directoryVehicleHasCoverage(areaOnly),true);
 assert.equal(directoryVehicleHasCoverage({...box,routes:[invalid.routes[0],route]}),true);
 assert.equal(directoryVehicleHasCoverage({...box,routes:[[stop('Out of bounds',200),route[0]]]}),false);
 assert.deepEqual(directoryVehicleRows(provider.trucks).map(v=>v.id),[areaOnly.id,box.id,absent.id,invalid.id]);
 assert.deepEqual(filterDirectory([provider],{...emptyDirectoryFilters,from:'Repeat'},''),[]);
 assert.deepEqual(filterDirectory([provider],{...emptyDirectoryFilters,from:'North',to:'East'},'')[0].trucks.map(v=>v.id),[areaOnly.id]);
 assert.equal(filterDirectory([provider],{...emptyDirectoryFilters,from:'Provider only'},'')[0],provider);
});

test('a concave preferred area anchors to its own boundary when its center is outside',()=>{
 const area=[[0,0],[4,0],[4,4],[3,4],[3,1],[1,1],[1,4],[0,4]].map((point,i)=>({label:'Place '+i,point}));
 const triangle={...box,number:'LG-VEH-F0101',routes:[],areas:[area]};
 const provider={...fleet,example:true,trucks:[triangle]};
 assert.deepEqual(directoryMarkers([provider],provider,triangle)[1].point,area[0].point);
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
 const owner={...fleet,company:false,operatingModel:'OWNER_OPERATOR',providerDocuments:['IDENTITY','DRIVER_IDENTITY'],history:{brokers:1,deliveries:5},trucks:[flat]};
 const company={...fleet,providerDocuments:['BUSINESS_LICENSE'],serviceRoutes:[[stop('North',0),stop('Central',1),stop('East',2)],[stop('West',3),stop('South',4)]],history:{brokers:5,deliveries:25}};
 const candidates=[owner,company];
 const matches=(fields,rows=candidates)=>filterDirectory(rows,{...emptyDirectoryFilters,...fields},'');
 assert.deepEqual(directoryProviderDocuments(owner),['National ID','Driving licence']);
 assert.equal(directoryProviderKind(owner),'Solo Owner Operator');
 const selfManaged={...owner,handle:'self-managed',operatingModel:'SELF_MANAGED_DRIVER'};
 assert.deepEqual(directoryOptions([owner,selfManaged,company],'operator',emptyDirectoryFilters),['Multi Fleet Operator','Solo Owner Operator','Self-Managed Driver']);
 assert.deepEqual(matches({operator:'Solo Owner Operator'},[owner,selfManaged]),[owner]);
 // Links saved before the label changed still select only owner operators.
 assert.deepEqual(matches({operator:'Single Owner Operator'},[owner,selfManaged]),[owner]);
 assert.deepEqual(matches({operator:'Self-Managed Driver'},[owner,selfManaged]),[selfManaged]);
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

test('vehicle type alternatives and required reviewed documents combine with coverage on the same vehicle',()=>{
 const qualified={...fleet,providerDocuments:['IDENTITY','BUSINESS_LICENSE']};
 const onlyOneDocument={...qualified,handle:'one-document',providerDocuments:['BUSINESS_LICENSE']};
 const boxOnly={...qualified,handle:'box-only',trucks:[box]};
 const wrongVehicleOnLane={...qualified,handle:'wrong-vehicle',trucks:[{...box,configuration:'Pickup'},flat]};
 const rows=[qualified,onlyOneDocument,boxOnly,wrongVehicleOnLane];
 const options={...emptyDirectoryFilters,equipment:['Box','Flat'],accountProof:['National ID','Business license']};
 assert.deepEqual(filterDirectory(rows,options,'').map(p=>[p.handle,p.trucks.map(v=>v.id)]),[
  ['fleet',['box','flat']],['box-only',['box']],['wrong-vehicle',['flat']],
 ]);
 assert.deepEqual(filterDirectory(rows,{...options,from:'A',to:'C'},'').map(p=>[p.handle,p.trucks.map(v=>v.id)]),[
  ['fleet',['box']],['box-only',['box']],
 ]);
 assert.deepEqual(filterDirectory(rows,{...options,accountProof:[],equipment:[]},''),rows);
 assert.deepEqual(filterDirectory(rows,{...options,accountProof:'Business license',equipment:'Box'},'').map(p=>p.handle),['fleet','one-document','box-only']);
});

test('directory drafts toggle multiple choices without losing the old scalar or counting empty selections',()=>{
 assert.deepEqual(directorySelectedFilterValues('Box'),['Box']);
 assert.deepEqual(toggleDirectoryFilterValue('Box','Flat'),['Box','Flat']);
 assert.deepEqual(toggleDirectoryFilterValue(['Box','Flat'],'Box'),['Flat']);
 assert.deepEqual(toggleDirectoryFilterValue(['Box','Flat'],''),[]);
 assert.equal(directoryActiveFilterCount({...emptyDirectoryFilters,equipment:['Box','Flat'],accountProof:[],operator:'Fleet operator'}),2);
});
