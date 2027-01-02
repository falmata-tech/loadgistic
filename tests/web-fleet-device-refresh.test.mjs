import test from 'node:test';
import {formatWeekdayDate} from '../src/lib/date-calendar.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {parseFleetDeviceWorkspace} from '../src/lib/telematics-workspace.ts';
import {nextCapacityPrivacyRadius} from '../src/lib/location-privacy.js';
import {isDemoAdminSpare,gpsDeviceDisplayLabel} from '../src/lib/demo-admin-spare.js';
import {commandStateLabel,telematicsAlarmLabel} from '../src/lib/telematics-copy.js';
const workspace=page=>({canManage:true,page,pageSize:20,total:1,pageCount:1,devices:[],vehicles:[],commands:[]});
function harness(fetcher){
 let slots=[],cursor=0;const effects=[],timers=new Set();
 const changed=(a,b)=>!a||a.length!==b.length||a.some((value,index)=>value!==b[index]);
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),useRef:initial=>{const i=cursor++;return slots[i]||(slots[i]={current:initial});},useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},useCallback:(fn,deps)=>{const i=cursor++;if(!slots[i]||changed(slots[i].deps,deps))slots[i]={deps,value:fn};return slots[i].value;},useEffect:(fn,deps)=>{const i=cursor++;if(!slots[i]||changed(slots[i].deps,deps)){const old=slots[i];slots[i]={deps};effects.push(()=>{old?.cleanup?.();slots[i].cleanup=fn();});}}};
 const document={visibilityState:'visible',activeElement:null},host={getClientRects:()=>[{}],contains:()=>false};
 const file=readFileSync('src/components/fleet-devices.tsx','utf8'),parsed=ts.createSourceFile('fleet-devices.tsx',file,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))))+'\nexport {useFleetDevices,SourceForm,SourceSummary,DeviceRow};';
 const exports={},code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText;
 const ports={SurfaceSkeleton:"SurfaceSkeleton",React,formatWeekdayDate,window:{setInterval:fn=>{timers.add(fn);return fn;},clearInterval:fn=>timers.delete(fn)},document,fetch:fetcher,browserRequest:async(url,options)=>{const response=await fetcher(url,options);return {response,data:await response.json()};},parseFleetDeviceWorkspace,nextCapacityPrivacyRadius,isDemoAdminSpare,gpsDeviceDisplayLabel,useTranslation:()=>({t:value=>value,locale:'en'}),Text:'Text',FeedbackText:'FeedbackText',Link:'Link',ManualTruckLocation:'ManualTruckLocation',Satellite:'Satellite',Smartphone:'Smartphone',Pencil:'Pencil',RefreshCw:'RefreshCw',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',Truck:'Truck',CapacityEditDialog:'CapacityEditDialog',styles:new Proxy({},{get:(_target,key)=>String(key)}),telematicsAlarmLabel,commandStateLabel,exports};
 new Function(...Object.keys(ports),code)(...Object.values(ports));
 return {document,host,render(name='useFleetDevices',props){cursor=0;const value=exports[name](props);if(value?.host)value.host.current=host;while(effects.length)effects.shift()();return value;},tick(){for(const fn of timers)fn();},close(){for(const slot of slots)slot?.cleanup?.();}};
}
const settle=async()=>{for(let i=0;i<15;i++)await Promise.resolve();};
const response=value=>({ok:true,json:async()=>value});
test('web completed device POST plus failed reread retains an unconfirmed save outcome',async()=>{
 let writes=0,recover=false;const h=harness(async(_url,options)=>{if(options.method==='POST'){writes++;return response({ok:true});}if(writes&&!recover)throw new TypeError('private network detail');return response(workspace(1));});
 let state=h.render();await settle();state=h.render();state.markDirty('source',true);assert.equal(await state.save('SOURCE',{}),false);state=h.render();assert.equal(state.data.page,1);assert.equal(state.error,'Could not load GPS devices.');assert.equal(state.verifySave,true);assert.equal(await state.save('SOURCE',{}),false);assert.equal(writes,1);recover=true;assert.equal(await state.reload(),true);state=h.render();assert.equal(state.dirty,true);assert.equal(state.verifySave,false);assert.equal(writes,1);h.close();
});
test('web refresh pauses for dirty drafts, focused forms, hidden sections and background tabs',async()=>{
 let reads=0;const h=harness(async()=>{reads++;return response(workspace(1));});let state=h.render();await settle();state=h.render();
 state.markDirty('source',true);state=h.render();h.tick();await settle();assert.equal(reads,1);
 state.markDirty('source',false);state=h.render();h.host.contains=()=>true;h.tick();await settle();assert.equal(reads,1);
 h.host.contains=()=>false;h.host.getClientRects=()=>[];h.tick();await settle();assert.equal(reads,1);
 h.host.getClientRects=()=>[{}];h.document.visibilityState='hidden';h.tick();await settle();assert.equal(reads,1);
 h.document.visibilityState='visible';h.tick();await settle();assert.equal(reads,2);h.close();
});
test('web replaced or unmounted reads are aborted and cannot overwrite current device data',async()=>{
 const calls=[];const h=harness((_url,options)=>new Promise(resolve=>calls.push({options,resolve})));let state=h.render();assert.equal(calls.length,1);
 void state.reload();assert.equal(calls.length,2);assert.equal(calls[0].options.signal.aborted,true);
 calls[1].resolve(response(workspace(1)));await settle();calls[0].resolve(response({...workspace(1),total:99}));await settle();state=h.render();assert.equal(state.data.total,1);void state.reload();assert.equal(calls.length,3);h.close();assert.equal(calls[2].options.signal.aborted,true);
});

test('web GPS cache clears after authoritative read denial while transient failure retains saved data',async()=>{
 for(const status of [401,403,404,503]){
  let failed=false;const h=harness(async()=>failed?{ok:false,status,json:async()=>({error:{message:'Could not load GPS devices.'}})}:response(workspace(1)));
  let state=h.render();await settle();state=h.render();assert.ok(state.data);failed=true;await state.reload();state=h.render();assert.equal(state.data===null,status!==503);h.close();
 }
});

const treeNodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(treeNodes):[tree,...treeNodes(tree.props?.children)];
const control=(tree,type,predicate)=>treeNodes(tree).find(node=>node.type===type&&predicate(node.props));
const button=(tree,message)=>control(tree,'button',props=>treeNodes(props.children).some(node=>node.props?.message===message));
test('web dirty source keeps its original revision through an explicit reread; Cancel adopts current server state',async()=>{
 const saves=[],h=harness(async()=>response(workspace(1))),markDirty=()=>{};
 let vehicle={id:'truck',selection:{canChangeLocationSource:true,source:'GPS',precisionKm:20,revision:'r1',deviceId:'device',manualPoint:null}},props=()=>({vehicle,busy:false,markDirty,save:async(action,input)=>{saves.push({action,input});return false;}});
 let tree=h.render('SourceForm',props());control(tree,'label',p=>treeNodes(p.children).some(n=>n.props?.message==='Driver’s phone')).props.children.find(n=>n.type==='input').props.onChange();
 tree=h.render('SourceForm',props());control(tree,'select',()=>true).props.onChange({target:{value:'5'}});
 vehicle={...vehicle,selection:{canChangeLocationSource:true,...vehicle.selection,revision:'r2',precisionKm:10}};tree=h.render('SourceForm',props());
 assert.equal(control(tree,'select',()=>true).props.value,5);assert.equal(control(tree,'ManualTruckLocation',()=>true),undefined);
 await tree.props.onSubmit({preventDefault(){}});assert.equal(saves[0].input.expectedRevision,'r1');assert.equal(saves[0].input.source,'MOBILE');assert.equal(saves[0].input.manualLongitude,undefined);
 button(tree,'Cancel').props.onClick();h.render('SourceForm',props());tree=h.render('SourceForm',props());assert.equal(control(tree,'select',()=>true).props.value,10);assert.equal(control(tree,'ManualTruckLocation',()=>true),undefined);
 control(tree,'select',()=>true).props.onChange({target:{value:'5'}});tree=h.render('SourceForm',props());await tree.props.onSubmit({preventDefault(){}});assert.equal(saves[1].input.expectedRevision,'r2');h.close();
});
test('web dirty device assignment cannot silently adopt a concurrent binding revision',async()=>{
 const saves=[],h=harness(async()=>response(workspace(1))),markDirty=()=>{},data={...workspace(1),vehicles:[{id:'A',label:'Truck A'},{id:'B',label:'Truck B'},{id:'C',label:'Truck C'}]};
 let device={id:'device',label:'Device',vehicleId:'A',revision:'r1',connection:'UNKNOWN',capabilities:[],position:null},props=()=>({device,workspace:data,busy:false,markDirty,save:async(action,input)=>{saves.push({action,input});return false;}});
 let tree=h.render('DeviceRow',props());assert.equal(control(tree,'select',()=>true),undefined,'viewing the device must not open assignment editing');button(tree,'Change assignment').props.onClick();tree=h.render('DeviceRow',props());control(tree,'select',()=>true).props.onChange({target:{value:'B'}});device={...device,vehicleId:'C',revision:'r2'};tree=h.render('DeviceRow',props());assert.equal(control(tree,'select',()=>true).props.value,'B');
 await control(tree,'form',()=>true).props.onSubmit({preventDefault(){}});assert.deepEqual(saves[0],{action:'ASSIGN',input:{deviceId:'device',vehicleId:'B',expectedRevision:'r1'}});
 button(tree,'Cancel').props.onClick();h.render('DeviceRow',props());tree=h.render('DeviceRow',props());assert.equal(control(tree,'select',()=>true),undefined,'cancel returns to the saved view');button(tree,'Change assignment').props.onClick();tree=h.render('DeviceRow',props());assert.equal(control(tree,'select',()=>true).props.value,'C');h.close();
});

test('web location source starts as saved facts, editing opens deliberately and dismissal writes nothing',()=>{
 const writes=[],marks=[],h=harness(async()=>response(workspace(1)));
 const props={vehicle:{id:'truck',label:'Truck A',selection:{canChangeLocationSource:true,source:'GPS',precisionKm:20,revision:'r1',deviceId:'device',manualPoint:null},published:null},busy:false,markDirty:(...args)=>marks.push(args),save:async(...args)=>{writes.push(args);return true;}};
 let tree=h.render('SourceSummary',props);assert.equal(control(tree,'CapacityEditDialog',()=>true),undefined);assert.equal(control(tree,'input',()=>true),undefined);
 button(tree,'Edit location source').props.onClick();tree=h.render('SourceSummary',props);const dialog=control(tree,'CapacityEditDialog',()=>true);assert.ok(dialog);assert.ok(marks.some(([key,value])=>key==='source-editor-truck'&&value===true));
 dialog.props.onClose();tree=h.render('SourceSummary',props);assert.equal(control(tree,'CapacityEditDialog',()=>true),undefined);assert.deepEqual(writes,[]);h.close();
});

test('provider cannot edit a manual Capacity source selected by the assigned driver',()=>{
 const h=harness(async()=>response(workspace(1)));
 const vehicle={id:'truck',label:'Truck A',selection:{canChangeLocationSource:true,source:null,precisionKm:5,revision:'r1',deviceId:'device',manualPoint:{latitude:40,longitude:-105},canChangeLocationSource:false},published:{source:null,updatedAt:'2026-10-18T12:00:00Z'}};
 const props={vehicle,busy:false,markDirty:()=>{},save:async()=>{throw Error('Owner must not save driver choice');}};
 const tree=h.render('SourceSummary',props);
 assert.equal(button(tree,'Edit location source'),undefined);
 assert.equal(control(tree,'CapacityEditDialog',()=>true),undefined);
 assert.ok(treeNodes(tree).some(node=>node.props?.message==='Assigned driver must choose a location source.'));
 h.close();
});

test('web source editor closes only after the saved change is confirmed by reread',async()=>{
 const h=harness(async()=>response(workspace(1)));let confirmed=false,closed=0;
 const props={vehicle:{id:'truck',selection:{canChangeLocationSource:true,source:'GPS',precisionKm:20,revision:'r1',deviceId:'device',manualPoint:null}},busy:false,markDirty:()=>{},save:async()=>confirmed,onSaved:()=>closed++};
 let tree=h.render('SourceForm',props);control(tree,'select',()=>true).props.onChange({target:{value:'5'}});tree=h.render('SourceForm',props);
 await tree.props.onSubmit({preventDefault(){}});tree=h.render('SourceForm',props);assert.equal(closed,0);assert.equal(control(tree,'select',()=>true).props.value,5,'an unconfirmed change keeps its draft');
 confirmed=true;await tree.props.onSubmit({preventDefault(){}});assert.equal(closed,1);h.close();
});

const reportDevice=overrides=>({id:'00000000-0000-4000-8000-000000000001',label:'Test GPS',imei:'990000000000001',protocol:'gt06',protocolDeviceId:'990000000000001',gatewayDeviceId:1,modelProfile:'UNVERIFIED',synthetic:false,active:true,revision:'2026-10-25T10:00:00Z',vehicleId:null,lastSeenAt:'2026-10-25T10:06:00Z',connection:'ONLINE',capabilities:[],position:{latitude:9,longitude:38,speedKph:0,course:0,ignition:null,battery:0,observedAt:'2026-10-25T10:00:00Z',receivedAt:'2026-10-25T10:05:00Z'},...overrides});
const reportProps=(device,commands=[],save=async()=>false)=>({device,workspace:{...workspace(1),devices:[device],commands},busy:false,markDirty:()=>{},save});
const reportFact=(tree,label)=>{const row=control(tree,'div',props=>props.children?.some(child=>child?.type==='dt'&&treeNodes(child).some(node=>node.props?.message===label)));return row?.props.children.find(child=>child?.type==='dd')?.props.children.join('');};

test('web GPS report shows zero heading/speed/battery and distinct location/receipt times without inventing ignition',()=>{
 const h=harness(async()=>response(workspace(1))),device=reportDevice(),tree=h.render('DeviceRow',reportProps(device));
 assert.equal(reportFact(tree,'Heading'),'0°');assert.equal(reportFact(tree,'Speed'),'0 km/h');assert.equal(reportFact(tree,'Battery'),'0%');
 assert.equal(reportFact(tree,'Location time'),formatWeekdayDate(device.position.observedAt,'en',{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}));
 assert.equal(reportFact(tree,'Received at'),formatWeekdayDate(device.position.receivedAt,'en',{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}));
 assert.equal(reportFact(tree,'Last report'),formatWeekdayDate(device.lastSeenAt,'en',{time:true,timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone}));
 assert.equal(reportFact(tree,'Ignition'),undefined);h.close();
});

test('web GPS report keeps missing telemetry unavailable while a reported false ignition remains Off',()=>{
 const h=harness(async()=>response(workspace(1))),device=reportDevice({position:null}),props=reportProps(device);let tree=h.render('DeviceRow',props);
 for(const label of ['Heading','Speed','Battery','Location time','Received at'])assert.equal(reportFact(tree,label),'—',label);
 props.device={...device,position:{...reportDevice().position,course:null,battery:null,ignition:false}};tree=h.render('DeviceRow',props);
 assert.equal(reportFact(tree,'Heading'),'—');assert.equal(reportFact(tree,'Battery'),'—');assert.equal(reportFact(tree,'Ignition'),'Off');h.close();
});

test('web list and device header describe report age without claiming TCP connectivity',async()=>{
 for(const [connection,label] of [['ONLINE','Recent report'],['STALE','Older report'],['UNKNOWN','Not reported yet']]){
  const device=reportDevice({connection}),data={...workspace(1),devices:[device]},h=harness(async()=>response(data));h.render('FleetDevices');await settle();const list=h.render('FleetDevices');
  assert.ok(treeNodes(list).some(node=>node.props?.message===label),`list ${connection}`);
  const detail=harness(async()=>response(data)),tree=detail.render('DeviceRow',reportProps(device));assert.ok(treeNodes(tree).some(node=>node.props?.message===label),`detail ${connection}`);
  for(const view of [list,tree])assert.equal(treeNodes(view).some(node=>['Connected','Not reporting','Not connected yet'].includes(node.props?.message)),false);
  h.close();detail.close();
 }
});

test('web receive-only commands omit engine help and actions; a capable synthetic locate sends the existing scoped request',async()=>{
 const writes=[],h=harness(async()=>response(workspace(1)));let device=reportDevice(),props=reportProps(device,[],async(...args)=>{writes.push(args);return true;}),tree=h.render('DeviceRow',props);
 button(tree,'Device commands').props.onClick();tree=h.render('DeviceRow',props);
 assert.equal(treeNodes(tree).some(node=>node.props?.message==='Engine control is not enabled for this installation.'),false);
 for(const label of ['Request location','Restart GPS device','Reporting interval'])assert.equal(button(tree,label),undefined);
 assert.deepEqual(writes,[]);
 props={...props,device:{...device,synthetic:true,modelProfile:'SYNTHETIC_GT06',capabilities:['LOCATE','ENGINE_CUT']}};tree=h.render('DeviceRow',props);
 assert.ok(treeNodes(tree).some(node=>node.props?.message==='Engine control is not enabled for this installation.'));
 await button(tree,'Request location').props.onClick();assert.equal(writes.length,1);assert.equal(writes[0][0],'COMMAND');assert.equal(writes[0][1].deviceId,device.id);assert.equal(writes[0][1].command,'LOCATE');assert.ok(writes[0][1].idempotencyKey);h.close();
});

test('web simulated command activity distinguishes Sending from sent, confirmed, failed, expired and unknown',()=>{
 const device=reportDevice({synthetic:true}),states=['REQUESTED','DISPATCHING','DISPATCHED','ACKNOWLEDGED','FAILED','EXPIRED','UNKNOWN'];
 for(const [index,state] of states.entries()){
  const h=harness(async()=>response(workspace(1))),props=reportProps(device,[{id:`command-${index}`,deviceId:device.id,command:'LOCATE',state,requestedAt:'2026-10-25T10:00:00Z'}]);let tree=h.render('DeviceRow',props);button(tree,'Device commands').props.onClick();tree=h.render('DeviceRow',props);
  const expected={REQUESTED:'Waiting to send',DISPATCHING:'Sending…',DISPATCHED:'Sent · waiting for device',ACKNOWLEDGED:'Device confirmed',FAILED:'Failed',EXPIRED:'Expired',UNKNOWN:'Delivery not confirmed'}[state];
  assert.ok(treeNodes(tree).some(node=>node.props?.message===expected),state);h.close();
 }
});


test('web legacy Manual is read-only until an allowed source is deliberately selected',async()=>{
 const saves=[],h=harness(async()=>response(workspace(1))),vehicle={id:'truck',selection:{canChangeLocationSource:true,source:null,precisionKm:5,revision:'r1',deviceId:null,manualPoint:{latitude:40,longitude:-105}}},props={vehicle,busy:false,markDirty:()=>{},save:async(action,input)=>{saves.push({action,input});return false;}};
 let tree=h.render('SourceForm',props);assert.equal(control(tree,'ManualTruckLocation',()=>true),undefined);assert.equal(control(tree,'label',p=>treeNodes(p.children).some(n=>n.props?.message==='Manually entered')),undefined);
 assert.equal(control(tree,'input',p=>p.checked),undefined);control(tree,'select',()=>true).props.onChange({target:{value:'10'}});tree=h.render('SourceForm',props);assert.equal(button(tree,'Save location source').props.disabled,true);await tree.props.onSubmit({preventDefault(){}});assert.deepEqual(saves,[]);
 control(tree,'label',p=>treeNodes(p.children).some(n=>n.props?.message==='Driver’s phone')).props.children.find(n=>n.type==='input').props.onChange();tree=h.render('SourceForm',props);await tree.props.onSubmit({preventDefault(){}});assert.deepEqual(saves,[{action:'SOURCE',input:{vehicleId:'truck',source:'MOBILE',precisionKm:10,expectedRevision:'r1'}}]);h.close();
});


const truckA='00000000-0000-4000-8000-000000000011';
const truckB='00000000-0000-4000-8000-000000000012';
function scopedVehicle(vehicleId){
 const device=reportDevice({vehicleId});
 return {...workspace(1),devices:[device],vehicles:[{id:vehicleId,label:'Box truck',selection:{source:'GPS',
  deviceId:device.id,revision:device.revision,precisionKm:5,selectedAt:device.revision,canChangeLocationSource:true},published:null}]};
}
test('scoped reads target the selected vehicle on first load, refresh, timer and source confirmation',async()=>{
 const calls=[];
 const h=harness(async(url,options)=>{
  calls.push([options.method||'GET',url]);
  return response(options.method==='POST'?{ok:true}:scopedVehicle(truckA));
 });
 const render=()=>h.render('useFleetDevices',truckA);
 let state=render();await settle();state=render();
 assert.equal(state.data.vehicles[0].id,truckA);
 assert.equal(await state.reload(),true);
 h.tick();await settle();state=render();
 assert.equal(await state.save('SOURCE',{vehicleId:truckA,source:'GPS'}),true);
 const read=['GET','/api/fleet/devices?vehicleId='+truckA];
 assert.deepEqual(calls,[read,read,read,['POST','/api/fleet/devices'],read]);
 h.close();
});
test('a replaced vehicle cannot inherit stale reads or overlapping device results',async()=>{
 const calls=[];
 const h=harness((url,options)=>new Promise(resolve=>calls.push({url,options,resolve})));
 const render=id=>h.render('useFleetDevices',id);
 render(truckA);calls[0].resolve(response(scopedVehicle(truckA)));await settle();
 const old=render(truckA);void old.reload();
 assert.equal(render(truckB).data,null);
 assert.equal(calls[1].options.signal.aborted,true);
 calls[2].resolve(response(scopedVehicle(truckB)));await settle();
 calls[1].resolve(response(scopedVehicle(truckA)));await settle();
 assert.equal(render(truckB).data.vehicles[0].id,truckB);
 assert.equal(await old.reload(),false);assert.equal(calls.length,3);
 void render(truckB).reload();
 const wrong=scopedVehicle(truckB);wrong.devices[0].vehicleId=truckA;
 calls[3].resolve(response(wrong));await settle();
 assert.equal(render(truckB).data,null);
 assert.equal(render(truckB).error,'Vehicle unavailable');
 h.close();
});
test('the vehicle panel can recover from a timeout and sends reassignment to full inventory',async()=>{
 let count=0;
 const h=harness(async(url)=>{
  assert.equal(url,'/api/fleet/devices?vehicleId='+truckA);
  if(!count++)throw new DOMException('private transport detail','TimeoutError');
  return response(scopedVehicle(truckA));
 });
 const devicesHref='/app/home/vehicles?layout=list&view=devices';
 const render=()=>h.render('TruckLocationSource',{vehicleId:truckA,devicesHref});
 render();await settle();let panel=render();
 assert.ok(control(panel,'FeedbackText',p=>p.message==='The connection took too long. Try again.'));
 button(panel,'Refresh').props.onClick();await settle();panel=render();
 button(panel,'View device').props.onClick();panel=render();
 const device=treeNodes(panel).find(n=>n.type?.name==='DeviceRow');
 assert.equal(device.props.devicesHref,devicesHref);
 const row=harness(async()=>response(workspace(1)));
 const details=row.render('DeviceRow',device.props);
 assert.equal(button(details,'Change assignment'),undefined);
 assert.ok(control(details,'Link',p=>p.href===devicesHref));
 h.close();row.close();
});
test('fleet inventory keeps paged reads without a vehicle filter',async()=>{
 const urls=[];
 const h=harness(async url=>{urls.push(url);return response({...workspace(urls.length),pageCount:2});});
 let state=h.render();await settle();state=h.render();state.setPage(2);h.render();await settle();
 assert.deepEqual(urls,['/api/fleet/devices?page=1','/api/fleet/devices?page=2']);
 h.close();
});

test('locked GPS keeps its status visible without offering reassignment, reboot or interval changes',()=>{
 const device=reportDevice({vehicleId:'vehicle',tripGpsLocked:true,capabilities:['LOCATE','REBOOT','REPORT_INTERVAL']});
 const h=harness(async()=>response(workspace(1))),props=reportProps(device);
 let tree=h.render('DeviceRow',props);
 assert.equal(button(tree,'Change assignment'),undefined);
 assert.ok(treeNodes(tree).some(node=>node.props?.message==='GPS assigned to active trips'));
 button(tree,'Device commands').props.onClick();
 tree=h.render('DeviceRow',props);
 assert.ok(button(tree,'Request location'));
 for(const label of ['Restart GPS device','Reporting interval'])assert.equal(button(tree,label),undefined);
 assert.throws(()=>parseFleetDeviceWorkspace({...workspace(1),devices:[{...device,tripGpsLocked:'false'}]}));
 h.close();
});
