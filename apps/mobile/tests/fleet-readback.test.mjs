import test from 'node:test';import assert from 'node:assert/strict';import{readFileSync}from'node:fs';import ts from'typescript';import{ApiError}from'../src/api/response.ts';
// Actual fleet handlers and actual query return semantics. Native hosts and HTTP
// are substituted; this is not persistence, permission or installed-device proof.
function fixture(kind){
 const stores=new Map();let slots=[],cursor=0,canRead=false;const calls=[];
 const React={createElement:(type,props,...children)=>({type,key:props?.key,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const hooks={useState(initial){const saved=slots,index=cursor++;if(!(index in saved))saved[index]=typeof initial==='function'?initial():initial;return[saved[index],value=>{saved[index]=typeof value==='function'?value(saved[index]):value;}];},useRef(initial){const index=cursor++;return slots[index]||(slots[index]={current:initial});},useCallback:fn=>fn,useLayoutEffect:effect=>{effect();}};
 const port={removed:0,write:async()=>({ok:true,delivery:'sent'})};
 const account={session:{user:{id:'11111111-1111-4111-8111-111111111111'}},request:async(path,body)=>{calls.push({path,body});if(body)return port.write(body);if(!canRead)throw new ApiError(503,'UNAVAILABLE','Temporary read failure');return{vehicles:[],retired:[],invitations:[]};}};
 const hosts=Object.fromEntries(['Button','Card','Copy','ErrorText','Field','View','Text','Switch','Modal','SafeAreaView','ScrollView','WorkspaceTaskHeader','WorkspaceFact','ConfirmationButton','Title'].map(n=>[n,n]));
 const values={React,...hooks,...hosts,ApiError,useAccount:()=>account,useLanguage:()=>({t:x=>x,locale:'en'}),useFocusEffect(){},palette:{},formatDeviceDate:()=> 'December 12'};
 function compile(path){const parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(n=>!ts.isImportDeclaration(n)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};new Function(...Object.keys(values),'exports',code)(...Object.values(values),exports);return exports;}
 const useQuery=compile('../src/hooks/account-query.ts').useAccountQuery,controls=compile('../src/components/fleet-management.tsx');
 function Parent(){const query=useQuery('/api/mobile/fleet'),reload=async()=>{if(!await query.reloadConfirmed())throw Error('Your change is saved. Refresh to load the updated details.');};if(kind==='DriverContact')return React.createElement(controls.DriverContact,{driver:{id:'driver',name:'Fleet driver',phone:'0912345678'},reload,onRemoved:()=>port.removed++});return React.createElement(controls[kind],kind==='VehicleLifecycle'?{id:'22222222-2222-4222-8222-222222222222',retired:true,reload}:{item:{id:'33333333-3333-4333-8333-333333333333',name:'Owned Driver',email:'owned@example.invalid',expiresAt:'2026-12-20T00:00:00Z',sentAt:null},reload});}
 function resolve(tree,path='root'){if(Array.isArray(tree))return tree.map((n,i)=>resolve(n,path+'/'+i));if(!tree||typeof tree!=='object')return tree;if(typeof tree.type==='function'){const key=path+tree.type.name;slots=stores.get(key)||[];stores.set(key,slots);cursor=0;return resolve(tree.type(tree.props),key+'/body');}return{...tree,props:{...tree.props,children:resolve(tree.props.children,path+'/children')}};}
 return{calls,port,canRead:value=>{canRead=value;},render:()=>resolve(React.createElement(Parent,{}))};
}
const nodes=t=>!t||typeof t!=='object'?[]:Array.isArray(t)?t.flatMap(nodes):[t,...nodes(t.props?.children)];
const find=(t,type,message)=>nodes(t).find(n=>n.type===type&&(!message||n.props.message===message||n.props.label===message));
const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
const posts=h=>h.calls.filter(c=>c.body);
function prepareRestore(h){let t=h.render();find(t,'Button','Restore vehicle').props.onPress();t=h.render();find(t,'Field').props.onChangeText('Completed authorized repair');find(t,'Switch').props.onValueChange(true);return h.render();}

test('restored vehicle keeps committed reason and confirmation across actual failed query, Refresh never repeats',async()=>{
 const h=fixture('VehicleLifecycle');let t=prepareRestore(h);find(t,'Button','Confirm').props.onPress();await settle();t=h.render();assert.equal(find(t,'Field').props.value,'Completed authorized repair');assert.equal(find(t,'Switch').props.value,true);assert.equal(find(t,'Button','Confirm').props.disabled,true);find(t,'Button','Confirm').props.onPress();await settle();assert.equal(posts(h).length,1);h.canRead(true);find(t,'Button','Refresh').props.onPress();await settle();t=h.render();assert.equal(find(t,'Field'),undefined);assert.equal(posts(h).length,1);
});
test('uncertain restore requires successful read and explicit Resume without erasing reason',async()=>{
 const h=fixture('VehicleLifecycle');h.port.write=async()=>{throw Error('ACK lost');};let t=prepareRestore(h);find(t,'Button','Confirm').props.onPress();await settle();t=h.render();find(t,'Button','Refresh').props.onPress();await settle();t=h.render();assert.equal(find(t,'Button','Resume draft'),undefined);h.canRead(true);find(t,'Button','Refresh').props.onPress();await settle();t=h.render();assert.equal(find(t,'Button','Confirm').props.disabled,true);find(t,'Button','Resume draft').props.onPress();t=h.render();assert.equal(find(t,'Field').props.value,'Completed authorized repair');assert.equal(find(t,'Button','Confirm').props.disabled,false);assert.equal(posts(h).length,1);
});
test('invitation SEND and CANCEL wait for actual confirmed list read and cannot repeat acknowledged actions',async()=>{
 for(const operation of ['SEND','CANCEL']){const h=fixture('FleetInvitation');let t=h.render();if(operation==='SEND')find(t,'Button','Send invitation email').props.onPress();else find(t,'ConfirmationButton','Cancel invitation').props.onConfirm();await settle();t=h.render();assert.equal(find(t,'Button','Send invitation email').props.disabled,true);assert.equal(find(t,'ConfirmationButton','Cancel invitation').props.disabled,true);find(t,'Button','Send invitation email').props.onPress();await settle();assert.equal(posts(h).length,1);h.canRead(true);find(t,'Button','Refresh').props.onPress();await settle();t=h.render();assert.equal(find(t,'Button','Send invitation email').props.disabled,false);assert.ok(nodes(t).some(n=>n.type==='Copy'&&n.props.children.includes(operation==='SEND'?'Invitation email sent.':'Invitation cancelled.')));assert.equal(posts(h).length,1);}
});
test('malformed SEND never claims cancellation and needs explicit Resume; 403 remains a rejection',async()=>{
 const h=fixture('FleetInvitation');h.port.write=async()=>({ok:true});let t=h.render();find(t,'Button','Send invitation email').props.onPress();await settle();t=h.render();assert.ok(!nodes(t).some(n=>n.type==='Copy'&&n.props.children.includes('Invitation cancelled.')));h.canRead(true);find(t,'Button','Refresh').props.onPress();await settle();t=h.render();assert.equal(find(t,'Button','Send invitation email').props.disabled,true);find(t,'Button','Resume draft').props.onPress();t=h.render();assert.equal(find(t,'Button','Send invitation email').props.disabled,false);h.port.write=async()=>{throw new ApiError(403,'FORBIDDEN','Only the owner can send');};find(t,'Button','Send invitation email').props.onPress();await settle();t=h.render();assert.equal(find(t,'Button','Refresh'),undefined);assert.equal(find(t,'ErrorText').props.message,'Only the owner can send');
});

test('restoring the last retired vehicle retains the actual fleet action back to its active roster',async()=>{
 const {fleetRosterFilters,fleetVehicleMatches,fleetPublicationLabel}=await import('../../../src/lib/fleet-roster.js');
 const slots=[];let cursor=0;
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const hooks={useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},useRef(initial){const i=cursor++;return slots[i]||(slots[i]={current:initial});},useMemo:fn=>fn(),useEffect(){}};
 const id='22222222-2222-4222-8222-222222222222';let data={canManage:true,canManageDrivers:true,canAddTruck:false,retired:[{id,label:'Owned retired vehicle'}],retiredPage:1,retiredPageCount:1,vehicles:[],drivers:[],invitations:[],configurations:[],driverPage:1,driverPageCount:1};
 const hosts=Object.fromEntries(['Page','Title','ErrorText','LoadingSpinner','LoadingSkeleton','PracticeEntry','WorkspaceTaskHeader','Card','Button','Copy','WorkspaceTabs','View','Text','VehicleLifecycle','WorkspaceTaskPane','FleetDevices','Modal','SafeAreaView','ScrollView','Pressable','Image','AppIcon'].map(n=>[n,n]));
 const values={React,...hooks,...hosts,apiOrigin:'http://localhost:8084',fleetRosterFilters,fleetVehicleMatches,fleetPublicationLabel,StyleSheet:{create:v=>v},palette:{},useAccount:()=>({session:{user:{id:'11111111-1111-4111-8111-111111111111'}}}),useLanguage:()=>({t:(text,values={})=>text.replace(/\{(\w+)\}/g,(_,k)=>values[k]??'')}),useAccountQuery:()=>({data,error:'',reload:async()=>{},reloadConfirmed:async()=>true,refreshing:false})};
 const path='../src/screens/fleet.tsx',parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(n=>!ts.isImportDeclaration(n)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};
 const OwnerFleet=new Function(...Object.keys(values),'exports',code+'\nreturn OwnerFleet;')(...Object.values(values),exports),draw=()=>{cursor=0;return OwnerFleet({embeddedHome:false,active:true,selection:null});};
 let tree=draw();find(tree,'Button','Retired vehicles').props.onPress();tree=draw();assert.ok(find(tree,'Button','Active vehicles'));
 data={...data,retired:[],vehicles:[{id,make:'Owned',model:'Restored',platformNumber:'LG-VEH-OWNED',configuration:'Cargo van',publicationState:'DRAFT'}]};tree=draw();
 const active=find(tree,'Button','Active vehicles');assert.ok(active,'confirmed empty archive must retain its exit');assert.equal(find(tree,'VehicleLifecycle'),undefined);active.props.onPress();tree=draw();assert.ok(nodes(tree).some(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Manage vehicle: Owned Restored · LG-VEH-OWNED'));assert.equal(find(tree,'Button','Retired vehicles'),undefined,'empty archive does not add a useless retired entry on active roster');
});

test('driver removal closes once on a confirmed response without reading a deleted driver',async()=>{
 const h=fixture('DriverContact');
 const button=find(h.render(),'ConfirmationButton','Remove driver from fleet');
 button.props.onConfirm();button.props.onConfirm();
 await settle();
 assert.deepEqual(h.calls,[{path:'/api/mobile/fleet',body:{action:'REMOVE_DRIVER',driverId:'driver',confirm:true}}]);
 assert.equal(h.port.removed,1);
});
test('a rejected or unconfirmed driver removal stays in the editor',async()=>{
 for(const write of [async()=>({}),async()=>{throw Error('Active tracking');}]){
  const h=fixture('DriverContact');h.port.write=write;
  find(h.render(),'ConfirmationButton','Remove driver from fleet').props.onConfirm();
  await settle();
  assert.equal(h.port.removed,0);
  assert.ok(find(h.render(),'ErrorText').props.message);
 }
});
