import {vehicleUseLabel} from '../../../src/lib/tracking-sessions/next-delivery.ts';
import * as groupContract from '../../../src/lib/business-workspaces/dispatch-groups.ts';
import * as mobileShifts from '../src/api/fleet-shifts.ts';
import {fleetCommand} from '../../../src/lib/fleet-shifts.ts';
import {businessTrackingListQuery,networkTrackingOrigin,resolveNetworkTracking} from '../../../src/lib/tracking-sessions/network-origin.js';
import {addTransporterToNetworkHref,nativeNetworkDestination,nativePartnersHref,withNetworkReturn} from '../src/navigation/network-return.ts';
import {customerAppLinkTask,customerAppLinkDestination,customerAppLinkHref,customerLinkUuid,customerTrackingPage} from '../src/navigation/customer-app-link.ts';
import {trackingSessionId,savedTrackingStop} from '../../../src/lib/tracking-sessions/contracts.ts';
import {readStopPin} from '../src/api/tracking-stop-draft.ts';
import {z} from 'zod';
import {networkPartnersIntent} from '../../../src/lib/network-return-intent.js';
import {partnerVehicleAccessLabel} from '../../../src/lib/capacity-sharing.js';
import {partnerApiPath} from '../../../src/lib/partner-workspace.js';
import {transporterKindLabel} from '../../../src/lib/transporter-kind.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as navigation from '../src/navigation/destinations.ts';
import * as discovery from '../src/api/discovery.ts';
import {providerHomeTab,providerHomeTabs} from '../../../src/lib/provider-workspace.js';
import {fleetRosterFilters,fleetVehicleMatches} from '../../../src/lib/fleet-roster.js';
import {businessAccountGroups} from '../src/navigation/business-account-groups.ts';
import {availableSpacePercent} from '../../../src/lib/capacity-space-estimate.js';
import {exampleDispatchGroups,exampleWorkflowDescriptions,previewAssignmentCheck,previewStopChoices} from '../../../src/lib/dispatch-examples.js';
import * as transporterPreview from '../../../src/lib/transporter-preview.ts';
import * as logisticsLinks from '../../../src/lib/logistics-directory-links.ts';
import {logisticsDirectoryFilters} from '../../../src/lib/logistics-directory-links.ts';
import {signupBenefits} from '../../../src/lib/platform-copy.js';
import {isNumericEmailOtp,normalizeManagedAuthEmail} from '../../../src/lib/auth-flow.js';
import {parseConnectionsPage} from '../src/api/connections.ts';
import {ApiError} from '../src/api/response.ts';
import {supportHistoryPage} from '../src/api/support.ts';

// Execute the actual entry, Home and shell handlers. Native hosts, session and
// transport are bounded ports; installed workflows and authorization remain
// separate evidence. Pane drafts expose actual component remounts.
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...(['WorkspaceTaskPane','TrackingDetailTask'].includes(tree.type)&&!tree.props.active?[]:nodes(tree.props?.children))];
const find=(tree,type,predicate=()=>true)=>nodes(tree).find(node=>node.type===type&&predicate(node));
const settle=async()=>{for(let index=0;index<8;index++)await Promise.resolve();};
const provider=(extra={})=>({state:'ACTIVE',user:{id:'synthetic-provider',role:'TRANSPORTER',operatingModel:'FLEET_TRANSPORTER',ownsProviderAccount:true,canManageFleet:true,drivesTruck:true,...extra},access:{granted:true,status:'FREE_ACCESS'}});
const truck='11111111-1111-4111-8111-111111111111';
function runtime({session=provider(),params={},path='/account',busy=false}={}){
 const stores=new Map();let slots=[],cursor=0,dirty=false;
 const hooks={
  useState(initial){const state=slots,index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return[state[index],value=>{const next=typeof value==='function'?value(state[index]):value;if(!Object.is(next,state[index])){state[index]=next;dirty=true;}}];},
  useRef(initial){const index=cursor++;return slots[index]||(slots[index]={current:initial});},useMemo:compute=>compute(),useCallback:value=>value,useEffect(){},useContext:()=>false,
 };
 const React={createElement:(type,props,...children)=>({type,key:props?.key,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const calls=[],account={session,busy,error:'',request:async()=>({}),requestCode:async()=>'synthetic-handoff',verifyCode:async()=>account.session};
 const router={push:href=>calls.push({method:'push',href}),navigate:href=>calls.push({method:'navigate',href}),replace:href=>calls.push({method:'replace',href}),setParams:next=>{calls.push({method:'setParams',params:next});Object.assign(params,next);},canGoBack:()=>false};
 const hosts=Object.fromEntries(['View','Text','Pressable','Image','ScrollView','Modal','SafeAreaView','StatusBar','AppIcon','Button','Field','ErrorText','LoadingSpinner','LoadingSkeleton','Page','Copy','Title','Card','Switch','Redirect','WorkspaceTabs','WorkspaceTaskPane','WorkspaceTaskHeader','WorkspaceFact','WorkspaceAction','TrackingDetailTask','ChatUpdatesButton','ExternalButton','ActionLink','AppLink'].map(name=>[name,name]));
 const common={DeliveryRuns:'DeliveryRuns',useDispatchPermission:w=>({allowed:!!w?.permissions?.team&&!!w.permissions.tracking}),StaffDispatchAccess:'StaffDispatchAccess',PracticeEntry:'PracticeEntry',PracticeLink:'PracticeLink',ApiError,BusinessPartners:'BusinessPartners',BusinessDocuments:'BusinessDocuments',PartnerInviteActions:'PartnerInviteActions',businessTrackingListQuery,networkTrackingOrigin,customerAppLinkTask,customerAppLinkDestination,customerLinkUuid,customerTrackingPage,supportHistoryPage,withNetworkReturn,addTransporterToNetworkHref,nativeNetworkDestination,nativePartnersHref,networkPartnersIntent,React,...hooks,...hosts,...navigation,...discovery,providerHomeTab,providerHomeTabs,signupBenefits,router,require:()=>0,
  ...logisticsLinks,TextInput:'TextInput',LogisticsChoices:'LogisticsChoices',OfferingSummary:'OfferingSummary',
  useGuestDispatchGroup:()=>['',()=>{}],ExampleDispatchGroups:'ExampleDispatchGroups',
  ProfileSignInProvider:'ProfileSignInProvider',ProfileSignIn:'ProfileSignIn',
  useWindowDimensions:()=>({width:360,fontScale:1}),isNumericEmailOtp,normalizeManagedAuthEmail,
  useAccount:()=>account,useFocusEffect(){},useTrackingActivityOpen(){},TrackingActivityButton:'TrackingActivityButton',TrackingCustomerAccess:'TrackingCustomerAccess',useLocalSearchParams:()=>params,useGlobalSearchParams:()=>params,usePathname:()=>path,useLanguage:()=>({t:message=>message}),useAccountQuery:()=>({data:null}),
  StyleSheet:{create:value=>value,absoluteFill:{}},Keyboard:{dismiss(){},addListener:()=>({remove(){}})},palette:{ink:'#0b1d3a'},
  languages:[],BackgroundNoticeLayout:{},navigationHeaderEdges:()=>['top'],blockChatReading(){},useChatUpdates:()=>({unreadCount:0,open(){}}),
 };
 function compile(file,values={},extra=''){
  const parsed=ts.createSourceFile(file,readFileSync(new URL(file,import.meta.url),'utf8')+extra,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
  const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={},ports={...common,...values};
  new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);return exports;
 }
 function draftPane(name){return function Pane(props){const [draft,setDraft]=hooks.useState('');return React.createElement('Pane',{...props,name,draft,onChange:setDraft});};}
 function resolve(tree,pathKey='root'){
  if(Array.isArray(tree))return tree.map((child,index)=>resolve(child,`${pathKey}/${index}`));
  if(!tree||typeof tree!=='object')return tree;
  if(typeof tree.type==='function'){
   const key=`${pathKey}:${tree.type.name}:${tree.key||''}`;slots=stores.get(key)||[];stores.set(key,slots);cursor=0;
   return resolve(tree.type(tree.props),`${key}/component`);
  }
  return{...tree,props:{...tree.props,children:resolve(tree.props.children,`${pathKey}/children`)}};
 }
 function render(component,props={},deep=true){for(let pass=0;pass<10;pass++){dirty=false;slots=stores.get('shallow')||[];stores.set('shallow',slots);cursor=0;const tree=deep?resolve(React.createElement(component,props)):component(props);if(!dirty)return tree;}throw Error('Unsettled screen');}
 return{account,params,calls,compile,render,draftPane,setPath:next=>{path=next;}};
}

test('assigned stop changes replace only the driver Home detail and preserve the normal Tracking path',()=>{
 for(const fromHome of [true,false]){
  const view=runtime({path:'/shipment-detail'});
  const stops=['first','second'].map(shipmentId=>({shipmentId,vehicleLabel:'Van'}));
  const {AssignedDeliveryRun}=view.compile('../src/components/assigned-delivery-run.tsx',{
   useForegroundRefresh(){},TRACKING_REFRESH_INTERVAL_MS:60000,TRACKING_SESSION_REFRESH_INTERVAL_MS:30000,
   useAccountQuery:()=>({refresh(){}}),runPath:()=>'',readRuns:()=>({manifests:[{id:'run',stops}]}),
   MapFilterSheet:'Sheet',DeliveryRunDetail:'DeliveryRunDetail',
  });
  const draw=()=>view.render(AssignedDeliveryRun,{shipmentId:'first',disabled:false,fromHome});
  for(const stop of stops){
   find(draw(),'Button').props.onPress();
   find(draw(),'DeliveryRunDetail').props.onOpen(stop);
   assert.equal(find(draw(),'Sheet'),undefined);
  }
  assert.deepEqual(view.calls,[{method:fromHome?'replace':'push',href:{pathname:'/shipment-detail',
   params:fromHome?{id:'second',from:'driver-home'}:{id:'second'}}}]);
 }
});

test('return from an assigned shipment restores the same delivery stop until the run is closed',()=>{
 const view=runtime({path:'/business-tracking'});
 const stops=['first','second'].map(name=>({sessionId:name+' session',shipmentId:name+' job',vehicleLabel:'Van'}));
 const run={id:'morning',title:'Morning run',stops},opened=[];
 let focus,blur;
 const {DeliveryRuns}=view.compile('../src/components/delivery-runs.tsx',{
  useFocusEffect(fn){if(!focus){focus=fn;blur=fn();}},
  useForegroundRefresh(){},useAccountQuery:()=>({}),runPath:()=>'',TRACKING_SESSION_REFRESH_INTERVAL_MS:30000,
  readRuns:()=>({manifests:[run],candidates:[],page:1}),
  MapFilterSheet:'MapFilterSheet',WorkspaceAction:'WorkspaceAction',RunPagination:'RunPagination',DeliveryRunDetail:'DeliveryRunDetail',
 });
 const draw=()=>view.render(DeliveryRuns,{workspaceId:'team',active:true,onOpen:id=>opened.push(id)});
 find(draw(),'WorkspaceAction').props.onPress();
 find(draw(),'DeliveryRunDetail').props.onOpen(stops[1]);
 assert.deepEqual(opened,['second session']);
 blur();
 assert.equal(find(draw(),'DeliveryRunDetail'),undefined);
 run.stops=[...stops].reverse();
 focus();
 assert.equal(find(draw(),'DeliveryRunDetail').props.current,'second job');
 find(draw(),'MapFilterSheet').props.onClose();
 find(draw(),'WorkspaceAction').props.onPress();
 assert.equal(find(draw(),'DeliveryRunDetail').props.current,undefined);
});

test('preview vehicle card groups signal choices and restores the open sheet after inspecting a route',()=>{
 const preview=runtime({session:null,path:'/for-transporters'});
 const {FleetPreviewActions}=preview.compile('../src/screens/for-transporters.tsx',{
  ...transporterPreview,TransporterPreviewSheet:'TransporterPreviewSheet',VehicleSharingPreview:'VehicleSharingPreview',CapacityDraft:'CapacityDraft'
 },'\nexport {FleetPreviewActions};');
 const signalChoices={type:'SignalChoices',props:{}},calls=[];
 const draw=signal=>preview.render(FleetPreviewActions,{
  vehicle:transporterPreview.transporterPreviewVehicles.fleet[0],signal,signalChoices,onSignIn:href=>calls.push(href),
 });
 const card=draw();
 assert.deepEqual(nodes(card).filter(node=>node.type==='Button').map(node=>node.props.message),['Manage vehicle','Capacity signals']);
 assert.equal(find(card,'SignalChoices'),undefined);
 find(card,'Button',node=>node.props.message==='Capacity signals').props.onPress();
 assert.ok(find(find(draw(),'TransporterPreviewSheet'),'SignalChoices'));
 const route=draw('planned');
 assert.equal(find(route,'TransporterPreviewSheet'),undefined);
 assert.equal(find(route,'Button').props.message,'Edit planned route');
 const restored=find(draw(),'TransporterPreviewSheet');
 assert.ok(find(restored,'SignalChoices'));
 find(restored,'Button',node=>node.props.message==='Manage vehicle capacity').props.onPress();
 const edit=find(draw(),'TransporterPreviewSheet');
 assert.equal(find(edit,'CapacityDraft').props.space,transporterPreview.transporterPreviewVehicles.fleet[0].space);
 edit.props.back();
 assert.ok(find(find(draw(),'TransporterPreviewSheet'),'SignalChoices'));
 restored.props.close();
 assert.equal(find(draw(),'TransporterPreviewSheet'),undefined);
 assert.deepEqual(calls,[]);
 find(draw('current'),'Button').props.onPress();
 find(draw('current'),'CapacityDraft').props.publish();
 assert.deepEqual(calls,['/account?tab=vehicles']);
});

test('Transporters preview stays guest-only and member links open real workspaces',()=>{
 const preview=runtime({session:null,busy:true,path:'/for-transporters'});
 const screen=preview.compile('../src/screens/for-transporters.tsx',{
  ...transporterPreview,logisticsDirectoryFilters,
  useWindowDimensions:()=>({width:360,height:740}),
  PublicWorkspaceHeader:'PublicWorkspaceHeader',WorkspaceModeTabs:'WorkspaceModeTabs',
  PartnerSharingPreview:'PartnerSharingPreview',LogisticsDirectory:'LogisticsDirectory',FleetDispatchMap:'FleetDispatchMap',WorkspaceRecovery:'WorkspaceRecovery'
 }).default;
 const draw=()=>preview.render(screen);
 assert.ok(find(draw(),'LoadingSkeleton'));
 preview.account.busy=false;
 preview.account.restoreRetryable=true;
 preview.account.error='Could not reconnect.';
 const recovery=draw();
 assert.ok(find(recovery,'WorkspaceRecovery'));
 assert.equal(find(recovery,'FleetDispatchMap'),undefined);
 preview.account.restoreRetryable=false;
 assert.equal(find(draw(),'Redirect').props.href,'/account');
 preview.account.error='';
 const guest=draw();
 assert.equal(find(guest,'PublicWorkspaceHeader').props.compact,true);
 assert.deepEqual(find(guest,'WorkspaceModeTabs').props.items,[['workspace','Manage Fleet','Fleet'],['partners','Manage partners','Partners'],['directory','Discover logistics providers','Discover']]);
 assert.ok(find(guest,'FleetDispatchMap'));
 const fleet=provider({drivesTruck:false}),owner=provider({role:'DRIVER',operatingModel:'OWNER_OPERATOR'});
 const team=provider({role:'CUSTOMER',selectedBusinessWorkspace:{permissions:{capacity:true}}});
 for(const user of [fleet,owner,team]){
  preview.account.session=user;
  const home=draw();
  assert.equal(find(home,'Redirect').props.href,navigation.workspaceHome(user));
  assert.equal(find(home,'FleetDispatchMap'),undefined);
 }
 preview.account.session=null;
 Object.assign(preview.params,{view:'partners',role:'owner'});
 const sharing=draw();
 assert.equal(find(sharing,'PartnerSharingPreview').props.role,'owner');
 assert.equal(find(sharing,'FleetDispatchMap'),undefined);
 assert.equal(find(sharing,'LogisticsDirectory'),undefined);
 find(sharing,'PartnerSharingPreview').props.onManage();
 assert.deepEqual(preview.calls.at(-1),{method:'push',href:'/account'});
 preview.account.session=fleet;
 assert.equal(find(draw(),'Redirect').props.href,'/network');
 preview.account.session=team;
 delete preview.params.role;
 Object.assign(preview.params,{view:'partners',q:'  brokerage  ',examples:'0'});
 assert.equal(find(draw(),'Redirect').props.href,'/business-capacity');
 preview.account.session=fleet;
 const member=draw(),directory=find(member,'LogisticsDirectory');
 assert.equal(find(member,'PublicWorkspaceHeader'),undefined);
 assert.equal(find(member,'WorkspaceModeTabs'),undefined);
 assert.equal(directory.props.partner,true);
 assert.equal(directory.props.initialQuery,'brokerage');
 assert.equal(directory.props.initiallyHideExamples,true);
});

test('fleet placeholders stay below the selected tab and current roster filters',()=>{
 const view=runtime();
 let data=null;
 const {OwnerFleet}=view.compile('../src/screens/fleet.tsx',{
  fleetRosterFilters,fleetVehicleMatches,FleetDevices:'FleetDevices',
  useAccountQuery:()=>({data,error:'',loading:!data,refreshing:Boolean(data)})
 },'\nexport {OwnerFleet};');
 const draw=()=>view.render(OwnerFleet,{embeddedHome:true,active:true,selection:null,initialTask:null});
 const check=(tree,tab,layout)=>{
  const visible=nodes(tree),tabs=find(tree,'WorkspaceTabs'),skeleton=find(tree,'LoadingSkeleton');
  assert.equal(tabs.props.value,tab);
  assert.deepEqual(tabs.props.items.map(item=>item.id),['TRUCKS','DRIVERS','DEVICES']);
  assert.equal(skeleton.props.layout,layout);
  assert.ok(visible.indexOf(tabs)<visible.indexOf(skeleton));
  return tabs.props.onChange;
 };
 check(draw(),'TRUCKS','map')('DRIVERS');
 check(draw(),'DRIVERS','list')('DEVICES');
 check(draw(),'DEVICES','list')('TRUCKS');
 data={canManage:true,activeTotal:2,vehicles:[],drivers:[],retired:[],configurations:[],mapAvailable:true};
 const ready=draw();
 assert.equal(find(ready,'LoadingSkeleton'),undefined);
 find(ready,'WorkspaceTabs',node=>node.props.value==='MAP').props.onChange('LIST');
 find(draw(),'Field',node=>node.props.message==='Search vehicles').props.onChangeText('van');
 data=null;
 const list=draw(),field=find(list,'Field'),visible=nodes(list);
 check(list,'TRUCKS','list');
 assert.equal(field.props.value,'van');
 assert.ok(visible.indexOf(field)<visible.indexOf(find(list,'LoadingSkeleton')));
});

test('workspace feedback belongs to the business group and stays out of personal settings',()=>{
 const workspace={id:truck,name:'Business',handle:'business',kind:'BROKER'};
 const view=runtime({session:{state:'ACTIVE',user:{id:truck,role:'CUSTOMER',selectedBusinessWorkspace:workspace}}});
 const {Account}=view.compile('../src/screens/business-account.tsx',{
  businessAccountGroups,AccountSecurity:'AccountSecurity',
  useAccountQuery:()=>({data:null,error:'',loading:true}),
 },'\nexport {Account};');
 const draw=()=>view.render(Account,{workspaceId:truck});
 const account=draw();
 assert.ok(find(find(account,'View',node=>node.props.testID==='business-account-group-business'),'LoadingSkeleton'));
 find(account,'WorkspaceAction',node=>node.props.message==='Email and account security').props.onPress();
 const security=draw();
 assert.ok(find(security,'AccountSecurity'));
 assert.equal(find(security,'LoadingSkeleton'),undefined);
});

test('a loading directory profile keeps its handle but offers no contact actions until authorized',()=>{
 const handle='abay-grain',view=runtime({session:null,params:{handle}});
 const screen=view.compile('../src/screens/logistics-provider.tsx',{
  logisticsHandle:()=>true,logisticsDirectoryPath:'/test',parseLogisticsDirectoryPage:value=>value,
  usePublicQuery:()=>({data:null,loading:true,error:''})
 }).default;
 const tree=view.render(screen);
 assert.ok(find(tree,'LoadingSkeleton'));
 assert.ok(find(tree,'Text',node=>node.props.children.join('')==='@'+handle));
 assert.equal(find(tree,'Button'),undefined);
 assert.equal(find(tree,'ExternalButton'),undefined);
});

test('the native partner workspace separates connections, invitations and a direct connection task',()=>{
 const view=runtime();let listener;
 const {BusinessPartners}=view.compile('../src/components/business-partners.tsx',{AccountDirectoryNative:'AccountDirectoryNative',WorkspaceTaskHeader:'WorkspaceTaskHeader',
  useFocusEffect(callback){listener=undefined;callback();},BackHandler:{addEventListener(name,callback){assert.equal(name,'hardwareBackPress');listener=callback;return{remove(){listener=undefined;}};}}});
 const workspace={id:'test-workspace',name:'Test workspace',example:false,permissions:{capacity:true,team:true}};
 const props={workspace,initialView:'find',initialQuery:'@test-provider'};
 let tree=view.render(BusinessPartners,props);
 assert.equal(tree.type,'Page');
 assert.equal(find(tree,'AccountDirectoryNative').props.view,'FIND');
 assert.equal(find(tree,'AccountDirectoryNative').props.initialQuery,'@test-provider');
 assert.equal(find(tree,'WorkspaceTabs'),undefined);
 assert.equal(listener(),true);
 tree=view.render(BusinessPartners,props);
 assert.equal(listener,undefined);
 assert.equal(find(tree,'AccountDirectoryNative').props.fromPartnersSheet,true);
 assert.equal(find(tree,'WorkspaceTabs').props.value,'CONNECTIONS');
 assert.deepEqual(find(tree,'WorkspaceTabs').props.items.map(item=>item.id),['CONNECTIONS','INVITATIONS']);
 assert.equal(find(tree,'ActionLink').props.href,'/?view=directory');
 find(tree,'WorkspaceTabs').props.onChange('INVITATIONS');tree=view.render(BusinessPartners,props);
 assert.equal(find(tree,'AccountDirectoryNative'),undefined);
 assert.equal(find(tree,'PartnerInviteActions').props.workspace.id,workspace.id);
 for(const example of [true,undefined]){
  tree=view.render(BusinessPartners,{workspace:{...workspace,example}});
  assert.equal(find(tree,'PartnerInviteActions'),undefined);
  assert.equal(find(tree,'WorkspaceTabs'),undefined);
  assert.equal(find(tree,'ActionLink').props.href,'/?view=directory');
 }
});

test('an authorized Discovery connection is addressed to the transporter and requires a deliberate connection request',async()=>{
 const workspace={id:truck,kind:'BROKER',name:'Local logistics',example:false,membershipRevision:4,permissions:{capacity:true,team:true,tracking:false}};
 const session={state:'ACTIVE',user:{role:'CUSTOMER',selectedBusinessWorkspace:workspace}};
 const href=addTransporterToNetworkHref(session,'selected-fleet',false);
 const params=Object.fromEntries(new URL(href,'https://loadgistic.com').searchParams);
 const navigation=runtime({session,params});
 const route=navigation.compile('../src/screens/network.tsx').default;
 const entry=navigation.render(route);
 assert.equal(entry.type,'BusinessPartners');assert.equal(entry.props.initialQuery,'@selected-fleet');
 const partners=runtime({session});
 const {BusinessPartners}=partners.compile('../src/components/business-partners.tsx',{AccountDirectoryNative:'AccountDirectoryNative'});
 const props=find(partners.render(BusinessPartners,entry.props),'AccountDirectoryNative').props;
 const view=runtime({session}),requests=[];let focus;
 const id='11111111-1111-4111-8111-111111111112';
 view.account.request=async(path,body)=>{
  requests.push({path,body});
  if(body)return {id,status:'PENDING'};
  return {items:[{id,handle:'selected-fleet',kind:'ORGANIZATION',name:'Selected Fleet',networkSize:2,connectionStatus:requests.length===1?null:'PENDING'}],page:1,pageCount:1,pageSize:8,total:1};
 };
 const {AccountDirectoryNative}=view.compile('../src/components/account-directory.tsx',{
  transporterKindLabel,partnerApiPath,useFocusEffect:callback=>{focus=callback;},setTimeout:callback=>{callback();return 1;},clearTimeout(){},
 });
 const render=()=>view.render(AccountDirectoryNative,props);
 render();const blur=focus();await settle();const tree=render();
 assert.deepEqual(requests,[{path:`/api/account-directory?q=%40selected-fleet&page=1&workspaceId=${truck}&membershipRevision=4`,body:undefined}]);
 assert.equal(find(tree,'Field').props.value,'@selected-fleet');
 const request=find(tree,'Button',node=>node.props.message==='Request connection');
 request.props.onPress();request.props.onPress();await settle();
 assert.equal(requests.length,2);
 assert.deepEqual(requests[1],{path:`/api/account-connections?workspaceId=${truck}&membershipRevision=4`,body:{kind:'ORGANIZATION',targetId:id}});
 blur();render();focus();await settle();
 const pending=render();
 assert.ok(find(pending,'Copy',node=>node.props.message==='Request pending'));
 assert.equal(find(pending,'Button',node=>node.props.message==='Request connection'),undefined);
});

test('the preselected dispatch vehicle stays primary only before a manual search',()=>{
 const view=runtime(),selected=[];
 const row={vehicleId:truck,label:'LG-VEH-1',connected:true};
 const workflow={query:row.label,target:{items:[row]},suggestedVehicle:true,select:item=>selected.push(item),searched:true};
 const {TrackingRequests}=view.compile('../src/components/connect-tracking.tsx',{
  useTrackingRequests:()=>workflow,RouteStops:'RouteStops',PartialLoadWarning:'PartialLoadWarning',requestStatusMessages:{},
 });
 const render=()=>view.render(TrackingRequests,{sessionId:'session',initialVehicleId:truck});
 const action=tree=>find(tree,'Button',node=>node.props.message==='Request tracking');
 const initial=render();
 assert.equal(action(initial).props.secondary,false);
 assert.ok(nodes(initial).indexOf(action(initial))<nodes(initial).indexOf(find(initial,'Field')));
 workflow.suggestedVehicle=false;
 const manual=render();
 assert.equal(action(manual).props.secondary,true);
 assert.ok(nodes(manual).indexOf(action(manual))>nodes(manual).indexOf(find(manual,'Field')));
 assert.deepEqual(selected,[]);
 action(manual).props.onPress();assert.deepEqual(selected,[row]);
 workflow.target.items=[];
 workflow.target.acceptancePaused=true;
 workflow.target.selected='Fuso';
 const empty=render();
 assert.ok(find(empty,'Copy',node=>node.props.message==='This vehicle can’t accept the request. Check the shipment with your partner.'));
 assert.ok(find(empty,'Button',node=>node.props.message==='Withdraw tracking request'));
 assert.equal(action(empty),undefined);
 assert.ok(find(empty,'Copy',node=>node.props.message==='No shared vehicles match your search. Ask a connected transporter to share a vehicle.'));
});

test('an unverified business owner keeps existing partners with one scoped document action',()=>{
 const view=runtime(),{BusinessPartners}=view.compile('../src/components/business-partners.tsx',{AccountDirectoryNative:'AccountDirectoryNative',WorkspaceTaskHeader:'WorkspaceTaskHeader'});
 const workspace={id:truck,name:'Current business',permissions:{capacity:false,team:true,owner:true}};
 const tree=view.render(BusinessPartners,{workspace});
 assert.equal(find(tree,'AccountDirectoryNative').props.view,'CONNECTIONS');
 const action=find(tree,'ActionLink');
 assert.equal(action.props.message,'Required business documents');
 assert.equal(action.props.href,`/business-account?workspace=${truck}&view=documents`);
 assert.equal(find(tree,'PartnerInviteActions'),undefined);
 assert.equal(find(tree,'BusinessDocuments'),undefined);
});

test('a native Account documents task is owner scoped and starts at its existing focused workspace',()=>{
 const workspace={id:truck,kind:'SHIPPER',membershipRevision:1,permissions:{owner:true,team:true,capacity:false,tracking:true}};
 const session={state:'ACTIVE',user:{id:truck,role:'CUSTOMER',selectedBusinessWorkspace:workspace,businessWorkspaces:[workspace]}};
 const view=runtime({session,params:{workspace:truck,view:'documents'}});
 const screen=view.compile('../src/screens/business-account.tsx').default;
 const tree=view.render(screen,{},false);
 assert.equal(tree.type.name,'Account');assert.equal(tree.props.workspaceId,truck);assert.equal(tree.props.initialTask,'DOCUMENTS');
 const parent=runtime({session,params:{workspace:truck,view:undefined}}),parentTree=parent.render(parent.compile('../src/screens/business-account.tsx').default,{},false);
 assert.equal(parentTree.type.name,'Account');assert.equal(parentTree.props.initialTask,'');
 for(const params of [{view:'edit'},{workspace:[truck],view:'documents'}]){
  const invalid=runtime({session,params}),bad=invalid.render(invalid.compile('../src/screens/business-account.tsx').default,{},false);
  assert.equal(bad.props.href,'/link-unavailable');
 }
 const member=runtime({session:{...session,user:{...session.user,selectedBusinessWorkspace:{...workspace,permissions:{...workspace.permissions,owner:false}},businessWorkspaces:[]}},params:{workspace:truck,view:'documents'}});
 assert.equal(member.render(member.compile('../src/screens/business-account.tsx').default,{},false).props.href,'/link-unavailable');
});

test('Back from a linked Account documents task retires that intent before another account task',()=>{
 const workspace={id:truck,name:'Current business',handle:'current-business',kind:'SHIPPER',permissions:{owner:true,team:true,capacity:false,tracking:true}};
 const view=runtime({session:{state:'ACTIVE',user:{id:truck,role:'CUSTOMER',selectedBusinessWorkspace:workspace}},params:{workspace:truck,view:'documents'}});
 const {Account}=view.compile('../src/screens/business-account.tsx',{
  WorkspaceTaskHeader:'WorkspaceTaskHeader',WorkspaceAction:'WorkspaceAction',AppState:{},
  businessAccountGroups:()=>[],parseBusinessDirectory:value=>value,useAccountQuery:()=>({data:{workspace,members:[],invitations:[]},error:'',loading:false}),
 },'\nexport {Account};');
 const render=()=>view.render(Account,{workspaceId:truck,initialTask:'DOCUMENTS'});
 assert.ok(find(render(),'BusinessDocuments'));
 find(render(),'WorkspaceTaskHeader').props.onBack();
 assert.deepEqual(view.calls,[{method:'setParams',params:{view:undefined}}]);
 assert.equal(find(render(),'BusinessDocuments'),undefined);
});

test('one Back leaves a directly opened single-vehicle sharing record',()=>{
 for(const useHardware of [false,true]){
  const view=runtime({params:{view:'vehicles',vehicle:truck}});
  let listener;
  const screen=view.compile('../src/screens/network.tsx',{
   WorkspaceTaskHeader:'WorkspaceTaskHeader',WorkspaceAction:'WorkspaceAction',AccountDirectoryNative:'AccountDirectoryNative',AccountVehicleSharing:'AccountVehicleSharing',BusinessCapacitySharing:'BusinessCapacitySharing',LogisticsPartnerDirectory:'LogisticsPartnerDirectory',WorkspaceTaskPane:({active,children})=>active?children:null,
   capacitySharingLabel:value=>value,canonicalVehicleNumber:value=>value, useFocusEffect:fn=>{listener=undefined;fn();},
   BackHandler:{addEventListener:(_,fn)=>{listener=fn;return {remove(){listener=undefined;}};}},
   useAccountQuery:path=>({data:path==='/api/mobile/network'?{vehicles:[{id:truck,label:'Vehicle A',driver:'Driver A',sharingMode:'PRIVATE'}]}:{items:[]}})
  }).default;
  let tree=view.render(screen);
  assert.equal(find(tree,'WorkspaceTaskHeader').props.backMessage,'Manage partners');
  assert.equal(find(tree,'AccountVehicleSharing').props.vehicleId,truck);
  if(useHardware)assert.equal(listener(),true);else find(tree,'WorkspaceTaskHeader').props.onBack();
  tree=view.render(screen);
  assert.equal(find(tree,'WorkspaceTabs').props.value,'CONNECTIONS');
  assert.equal(find(tree,'AccountVehicleSharing'),undefined);
  assert.equal(listener,undefined);
 }
});

test('an explicit vehicle shortcut returns from sharing to its caller rather than another vehicle',()=>{
 const view=runtime({params:{view:'vehicles',vehicle:truck}});
 let backs=0;
 const screen=view.compile('../src/screens/network.tsx',{
  router:{canGoBack:()=>true,back:()=>{backs++;}},
  AccountVehicleSharing:'AccountVehicleSharing',BusinessCapacitySharing:'BusinessCapacitySharing',
  canonicalVehicleNumber:value=>value,
  useAccountQuery:()=>({data:{vehicles:[
   {id:'22222222-2222-4222-8222-222222222222',label:'Other vehicle',sharingMode:'PRIVATE'},
   {id:truck,label:'Selected vehicle',sharingMode:'PRIVATE'}
  ]}})
 }).default;
 const tree=view.render(screen);
 assert.equal(find(tree,'WorkspaceTaskHeader').props.backMessage,'Back');
 assert.equal(find(tree,'AccountVehicleSharing').props.vehicleId,truck);
 find(tree,'WorkspaceTaskHeader').props.onBack();
 assert.equal(backs,1);
});

test('vehicle picker shows effective access for just the selected partner, never a previous grant during refresh',()=>{
 const view=runtime(),target={id:'active-connection',name:'Logistics team'};
 const cases=[
  {label:'Visible',accountGrants:[{connectionId:target.id,effective:true}]},
  {label:'Exclusive',accountGrants:[{connectionId:target.id,effective:true,exclusive:true}]},
  {label:'Paused',externallyShareable:false,accountGrants:[{connectionId:target.id,effective:true,exclusive:true}]},
  {label:'Other',accountGrants:[{connectionId:'unrelated',effective:true,exclusive:true}]}
 ];
 const vehicles=cases.map((item,index)=>({...item,id:'test-'+index,driver:'Driver '+index}));
 const inventory={data:{vehicles},refresh(){},error:'',loading:false,refreshing:false};
 const screen=view.compile('../src/screens/network.tsx',{
  AccountDirectoryNative:'AccountDirectoryNative',LogisticsPartnerDirectory:'LogisticsPartnerDirectory',
  partnerVehicleAccessLabel,canonicalVehicleNumber:value=>value,useAccountQuery:()=>inventory,
 }).default;
 const labels=()=>nodes(view.render(screen)).filter(node=>node.type==='WorkspaceAction').map(node=>node.props.detail);
 const drivers=vehicles.map(item=>item.driver);
 find(view.render(screen),'AccountDirectoryNative').props.onShareVehicles(target);
 assert.deepEqual(labels(),['Can see capacity · Driver 0','Exclusive share · Driver 1','Exclusive share paused · Driver 2','Not shared · Driver 3']);
 inventory.refreshing=true;assert.deepEqual(labels(),drivers);
 inventory.refreshing=false;inventory.error='Offline';assert.deepEqual(labels(),drivers);
 inventory.error='';inventory.data.vehicles[0].accountGrants=[];
 assert.equal(labels()[0],'Not shared · Driver 0');
 inventory.data.vehicles[0].businessGrants=[{id:'older-share'}];
 assert.equal(labels()[0],'Driver 0');
 find(view.render(screen),'WorkspaceTabs').props.onChange('SHARED');
 assert.deepEqual(labels(),drivers);
});

test('a stale sharing link asks for an available vehicle without silently selecting it',()=>{
 const view=runtime({params:{view:'vehicles',vehicle:'22222222-2222-4222-8222-222222222222'}});
 const screen=view.compile('../src/screens/network.tsx',{
  WorkspaceTaskHeader:'WorkspaceTaskHeader',WorkspaceAction:'WorkspaceAction',AccountDirectoryNative:'AccountDirectoryNative',AccountVehicleSharing:'AccountVehicleSharing',BusinessCapacitySharing:'BusinessCapacitySharing',LogisticsPartnerDirectory:'LogisticsPartnerDirectory',WorkspaceTaskPane:({active,children})=>active?children:null,
  capacitySharingLabel:value=>value,canonicalVehicleNumber:value=>value,useFocusEffect(){},
  useAccountQuery:path=>({data:path==='/api/mobile/network'?{vehicles:[{id:truck,label:'Vehicle A',driver:'Driver A',sharingMode:'PRIVATE'}]}:{items:[]}})
 }).default;
 const tree=view.render(screen);
 assert.equal(find(tree,'WorkspaceTabs').props.value,'SHARED');
 assert.equal(find(tree,'AccountVehicleSharing'),undefined);
 assert.ok(find(tree,'Copy',node=>node.props.message==='This vehicle is no longer available in your workspace.'));
 find(tree,'WorkspaceAction',node=>node.props.label==='Vehicle A').props.onPress();
 assert.equal(find(view.render(screen),'AccountVehicleSharing').props.vehicleId,truck);
});

test('transporters find logistics providers with the same partner tabs as web',()=>{
 for(const role of ['TRANSPORTER','DRIVER']){
  const view=runtime({session:provider({role,operatingModel:role==='DRIVER'?'COMPANY_DRIVER':'FLEET_TRANSPORTER',ownsProviderAccount:role==='TRANSPORTER'})});
  const screen=view.compile('../src/screens/network.tsx',{
   WorkspaceAction:'WorkspaceAction',WorkspaceTaskHeader:'WorkspaceTaskHeader',AccountDirectoryNative:'AccountDirectoryNative',LogisticsPartnerDirectory:'LogisticsPartnerDirectory',WorkspaceTaskPane:({active,children})=>active?children:null,
   capacitySharingLabel:value=>value,canonicalVehicleNumber:value=>value,
   useAccountQuery:path=>({data:path==='/api/mobile/network'?{vehicles:role==='DRIVER'?[{id:truck,label:'Vehicle A',driver:'Driver A',sharingMode:'PRIVATE'}]:[]}:{items:[]}})
  }).default;
  let tree=view.render(screen);
  const tabs=()=>find(tree,'WorkspaceTabs').props;
  assert.equal(tabs().value,'CONNECTIONS');
  assert.deepEqual(tabs().items.map(item=>item.id),['CONNECTIONS','SHARED','FIND']);
  const invites=()=>find(tree,'Pressable',node=>node.props.accessibilityLabel==='Invitations');
  if(role==='TRANSPORTER'){
   invites().props.onPress();tree=view.render(screen);
   assert.ok(find(tree,'PartnerInviteActions'));
   assert.equal(find(tree,'WorkspaceTabs'),undefined);
   assert.equal(find(tree,'WorkspaceTaskHeader').props.hardwareBack,true);
   find(tree,'WorkspaceTaskHeader').props.onBack();tree=view.render(screen);
   assert.equal(tabs().value,'CONNECTIONS');
  }else assert.equal(invites(),undefined);
  assert.equal(tabs().items.find(item=>item.id==='FIND').message,'Discover logistics providers');
  tabs().onChange('FIND');tree=view.render(screen);
  const directory=find(tree,'LogisticsPartnerDirectory');
  assert.equal(directory.props.active,true);
  assert.equal(find(tree,'AccountDirectoryNative'),undefined);
  assert.equal(find(tree,'AccountVehicleSharing'),undefined);
 }
});

test('an unassigned company driver sees fleet assignment help without querying connections',()=>{
 const view=runtime({session:provider({role:'DRIVER',operatingModel:'COMPANY_DRIVER',ownsProviderAccount:false})});
 const paths=[];
 const screen=view.compile('../src/screens/network.tsx',{LogisticsPartnerDirectory:'LogisticsPartnerDirectory',useAccountQuery(path){paths.push(path);return {data:{vehicles:[]}};}}).default;
 const tree=view.render(screen);
 assert.ok(find(tree,'Copy',node=>node.props.message==='Ask your fleet owner to assign a vehicle before sharing capacity.'));
 assert.ok(find(tree,'LogisticsPartnerDirectory'));
 assert.equal(find(tree,'WorkspaceTabs'),undefined);
 assert.deepEqual(paths,['/api/mobile/network']);
});

test('recoverable saved sign-in retries account restoration without requesting an email code',async()=>{
 const view=runtime({session:null});
 const screen=view.compile('../src/screens/account.tsx').AuthEntry;
 let reloads=0,requests=0,resolveReload;
 Object.assign(view.account,{restoreRetryable:true,reload:()=>{reloads++;return new Promise(resolve=>{resolveReload=resolve;});},requestCode:async()=>{requests++;}});
 const props={mode:'LOGIN'};
 const retry=tree=>find(tree,'Button',node=>node.props.message==='Try saved sign-in again');
 let tree=view.render(screen,props);assert.ok(retry(tree));
 retry(tree).props.onPress();
 retry(tree).props.onPress();
 await find(tree,'Button',node=>node.props.label==='Send code').props.onPress();
 tree=view.render(screen,props);
 assert.equal(retry(tree).props.busy,true);
 assert.equal(reloads,1);assert.equal(requests,0);
 resolveReload(null);await settle();
 tree=view.render(screen,props);assert.equal(retry(tree).props.busy,false);
 view.account.restoreRetryable=false;tree=view.render(screen,props);assert.equal(retry(tree),undefined);
});

test('Android Back dismisses the generic Support draft and preserves the Tracking return',()=>{
 for(const linked of [false,true]){
  const view=runtime(),listeners=new Set();
  const validation={success:true,data:linked?{trackingSession:truck}:{}};
  const screen=view.compile('../src/screens/support.tsx',{
   supportTrackingContextInput:{safeParse:()=>validation},useForegroundRefresh(){},formatDeviceDate:value=>value,
   useAccountQuery:()=>({data:{history:[],open:null,total:0,trackingContext:linked?{reference:'Saved shipment'}:null}}),
   supportTopic:value=>value,supportTopics:[],WorkspaceAction:'WorkspaceAction',Choices:'Choices',Link:'Link',
   BackHandler:{addEventListener:(name,callback)=>{assert.equal(name,'hardwareBackPress');listeners.add(callback);return{remove:()=>listeners.delete(callback)};}},
   useFocusEffect:callback=>{listeners.clear();callback();},
  },'\nexport {MemberSupport};').MemberSupport;
  const props=linked?{requestedCategory:'LOAD_TRACKING',trackingSession:truck}:{};
  let tree=view.render(screen,props);
  if(!linked){find(tree,'Button',node=>node.props.message==='New chat').props.onPress();tree=view.render(screen,props);}
  const message=()=>find(tree,'Field',node=>node.props.message==='What do you need help with?');
  assert.ok(message());message().props.onChangeText('Local draft');
  if(linked){assert.equal(listeners.size,0);continue;}
  assert.equal([...listeners][0](),true);
  tree=view.render(screen,props);assert.equal(message(),undefined);assert.equal(listeners.size,0);
  find(tree,'Button',node=>node.props.message==='New chat').props.onPress();tree=view.render(screen,props);
  assert.equal(message().props.value,'Local draft');
 }
});

test('a native new-chat retry reads Support before sending another uncertain request',async()=>{
 for(const committed of [false,true]){
  const view=runtime();let writes=0,reads=0;
  let data={history:[],open:null,total:0};
  view.account.request=async()=>{writes++;throw new ApiError(503,'UNAVAILABLE','Lost response');};
  const screen=view.compile('../src/screens/support.tsx',{
   supportTrackingContextInput:{safeParse:()=>({success:true,data:{}})},useForegroundRefresh(){},formatDeviceDate:value=>value,
   supportTopic:value=>value,supportTopics:[],WorkspaceAction:'WorkspaceAction',Choices:'Choices',Link:'Link',
   useAccountQuery:()=>({data,reloadConfirmed:async()=>{reads++;if(reads===1)return false;if(committed)data={...data,open:{id:truck,category:'ACCOUNT',preview:'Saved first message',updatedAt:'2026-12-06T12:00:00Z'}};return true;}}),
  },'\nexport {MemberSupport};').MemberSupport;
  const render=()=>view.render(screen),button=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
  button(render(),'New chat').props.onPress();
  find(render(),'Field').props.onChangeText('Please help with my account');
  button(render(),'Send to support').props.onPress();await settle();
  assert.equal(button(render(),'Send to support').props.disabled,true);
  button(render(),'Send to support').props.onPress();await settle();assert.equal(writes,1);
  button(render(),'Refresh Support').props.onPress();await settle();
  assert.equal(button(render(),'Send to support').props.disabled,true);
  button(render(),'Refresh Support').props.onPress();await settle();
  const recovered=render();assert.equal(writes,1);assert.equal(reads,2);
  if(committed){assert.equal(find(recovered,'Field'),undefined);assert.ok(find(recovered,'Link',node=>node.props.href.params.id===truck));}
  else{assert.equal(find(recovered,'Field').props.value,'Please help with my account');assert.equal(button(recovered,'Send to support').props.disabled,false);}
 }
});

test('Expo Team access refreshes a failed mutation without sending it again and drops denied viewers',async()=>{
 const view=runtime(),shipmentId=truck,viewerId='22222222-2222-4222-8222-222222222222';
 let reads=0,writes=0,denied=false,lastRead;
 class ApiError extends Error{constructor(status){super('Sharing unavailable');this.status=status;}}
 const account={request:async(_path,input)=>{
  if(input){writes++;throw new ApiError(409);}
  reads++;if(denied)throw new ApiError(403);
  return {shipmentId,revision:reads,viewers:[{id:viewerId,name:'Local viewer'}],business:null,staff:[],canInvite:false};
 }};
 const {SharingDialog}=view.compile('../src/components/tracking-team-access.tsx',{
  account,ApiError,useAccount:()=>account,useLanguage:()=>({t:text=>text}),ownerSharingSchema:{parse:value=>value},
  KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'android'},
  useEffect(fn,deps){const revision=deps.at(-1);if(revision!==lastRead){lastRead=revision;fn();}}
 },'\nexport {SharingDialog};');
 const props={shipmentId,endpoint:'/test-sharing',businesses:[],close(){}};
 const render=()=>view.render(SharingDialog,props);
 const action=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 render();await settle();let tree=render();
 assert.ok(find(tree,'Copy',node=>node.props.message==='No workspace available for sharing.'));
 action(tree,'Remove viewer').props.onPress();await settle();tree=render();
 assert.equal(action(tree,'Remove viewer').props.disabled,true);
 assert.deepEqual([reads,writes],[1,1]);
 action(tree,'Refresh').props.onPress();render();await settle();tree=render();
 assert.equal(action(tree,'Remove viewer').props.disabled,false);
 assert.deepEqual([reads,writes],[2,1]);
 action(tree,'Remove viewer').props.onPress();await settle();tree=render();denied=true;
 action(tree,'Refresh').props.onPress();render();await settle();tree=render();
 assert.equal(action(tree,'Remove viewer'),undefined);
 assert.deepEqual([reads,writes],[3,2]);
});

test('native connections clear previously available partner actions on permission loss',async()=>{
 const workspace={id:truck,permissions:{capacity:true,tracking:true,team:true}};
 const view=runtime({session:provider({selectedBusinessWorkspace:workspace})});
 let focus,denied=false,reads=0;
 class ApiError extends Error { constructor(){super('Connections unavailable');this.status=403;} }
 view.account.request=async path=>{
  assert.equal(path,'/api/account-connections?page=1&transporterModel=1&agreements=1');
  reads++;if(denied)throw new ApiError();
  return {page:1,pageCount:1,pageSize:8,total:1,items:[{
   id:truck,account:{kind:'ORGANIZATION',id:truck,name:'Fleet partner',handle:'fleet',managerName:null,city:null},
   status:'ACCEPTED',direction:'INCOMING',canManage:true,createdAt:'2026-12-05T12:00:00Z',updatedAt:'2026-12-05T12:00:00Z'
  }]};
 };
 const {AccountDirectoryNative}=view.compile('../src/components/account-directory.tsx',{
  transporterKindLabel,Link:'Link',ApiError,parseConnectionsPage,agreementLabel:()=> 'Dedicated vehicles',ConfirmationButton:'ConfirmationButton',networkTrackingHref:()=>'/tracking',partnerApiPath:path=>path,
  useFocusEffect:callback=>{focus=callback;},setTimeout:callback=>{callback();return 1;},clearTimeout(){},
 });
 const render=()=>view.render(AccountDirectoryNative,{view:'CONNECTIONS',workspace});
 render();const blur=focus();await settle();let tree=render();
 assert.ok(JSON.stringify(tree).includes('Multi Fleet Operator'));
 assert.deepEqual(find(tree,'Link').props.href,{pathname:'/transporter',params:{handle:'fleet',origin:'partners'}});
 assert.equal(find(tree,'ActionLink',node=>node.props.message==='Shared vehicles').props.inline,true);
 assert.equal(find(tree,'ActionLink',node=>node.props.message==='Open Tracking').props.inline,true);
 assert.equal(find(tree,'ConfirmationButton',node=>node.props.message==='Disconnect').props.inline,true);
 workspace.permissions.tracking=false;
 assert.equal(find(render(),'ActionLink',node=>node.props.message==='Open Tracking'),undefined);
 blur();denied=true;focus();await settle();tree=render();
 assert.equal(find(tree,'ActionLink'),undefined);
 assert.equal(find(tree,'Link'),undefined);
 assert.equal(find(tree,'ConfirmationButton'),undefined);
 assert.equal(find(tree,'Copy',node=>node.props.message==='No connections'),undefined);
 assert.ok(find(tree,'Button',node=>node.props.message==='Retry'));
 assert.equal(reads,2);
});

test('native Past chats returns to the page that opened a closed conversation',()=>{
 const paths=[],past={id:truck,category:'ACCOUNT',status:'CLOSED',preview:'Previous question',updatedAt:'2026-12-06T12:00:00Z'};
 const listPorts={supportTrackingContextInput:{safeParse:()=>({success:true,data:{}})},useForegroundRefresh(){},formatDeviceDate:value=>value,supportTopic:value=>value,supportTopics:[],Link:'Link',
  useAccountQuery(path){paths.push(path);const page=Number(path.split('page=')[1]);return{data:{history:page===2?[past]:[],open:null,page,pageCount:2}};}};
 const list=runtime();const listScreen=list.compile('../src/screens/support.tsx',listPorts).default;
 const next=find(list.render(listScreen),'Button',node=>node.props.message==='Next chats');next.props.onPress();
 const row=find(list.render(listScreen),'Link',node=>node.props.href.params.id===truck);
 const open=row.props.href;
 assert.deepEqual(open,{pathname:'/support-chat',params:{id:truck,page:'2'}});
 const chat=runtime({params:open.params});
 const chatScreen=chat.compile('../src/screens/support-chat.tsx',{
  KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'android'},useFileSelection:()=>({file:null,setFile(){}}),useForegroundRefresh(){},supportTopic:value=>value,
  useChatReadReceipts:()=>({pageProps:{},messageLayout(){}}),useAccountQuery:()=>({data:{...past,messages:[]}}),
 }).default;
 let tree=chat.render(chatScreen);
 const back=find(tree,'AppLink',node=>node.props.message==='Back to past chats');
 assert.deepEqual(back.props.href,{pathname:'/support',params:{page:'2'}});
 assert.equal(find(tree,'AppLink',node=>node.props.message==='Return to Support to start a new chat').props.href,'/support');
 const returned=runtime({params:back.props.href.params});
 const returnedScreen=returned.compile('../src/screens/support.tsx',listPorts).default;
 assert.ok(find(returned.render(returnedScreen),'Link',node=>node.props.href.params.id===truck));
 assert.equal(paths.at(-1),'/api/mobile/support?page=2');
 chat.params.page=['2','3'];tree=chat.render(chatScreen);
 assert.equal(find(tree,'AppLink',node=>node.props.message==='Support home').props.href,'/support');
});

test('a failed older-message read keeps a path back to the live chat and its unsent draft',()=>{
 const view=runtime(),paths=[];
 const {MemberThread}=view.compile('../src/screens/support-chat.tsx',{
  KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'android'},ConfirmationButton:'ConfirmationButton',FilePicker:'FilePicker',
  useFileSelection:()=>({file:null,setFile(){}}),useForegroundRefresh(){},supportTopic:value=>value,
  useChatReadReceipts:()=>({pageProps:{},messageLayout(){}}),
  useAccountQuery:path=>{
   paths.push(path);
   return path.includes('?before=')?{data:null,error:'Offline'}:
    {data:{status:'OPEN',category:'General',messages:[],hasOlder:true,nextBefore:'old'}};
  },
 },'\nexport {MemberThread};');
 const render=()=>view.render(MemberThread,{id:truck});
 const action=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 let tree=render();
 find(tree,'Field').props.onChangeText('Unsent message');
 action(tree,'Older messages').props.onPress();
 tree=render();
 assert.equal(find(tree,'ErrorText').props.message,'Offline');assert.equal(find(tree,'Field'),undefined);
 action(tree,'Latest messages').props.onPress();
 tree=render();
 assert.equal(find(tree,'Field').props.value,'Unsent message');
 const path='/api/mobile/support/'+truck;
 assert.deepEqual(paths,[path,path+'?before=old',path]);
});

test('native support keeps a draft during lost readback and refresh does not resend it',async()=>{
 const view=runtime(),draft='Tracking confirmation needed';let writes=0,reads=0;
 view.account.request=async(_path,body)=>{writes++;assert.equal(body.body,draft);return{ok:true};};
 const {MemberThread}=view.compile('../src/screens/support-chat.tsx',{
  KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'android'},ConfirmationButton:'ConfirmationButton',FilePicker:'FilePicker',
  useFileSelection:()=>({file:null,setFile(){}}),useForegroundRefresh(){},supportTopic:value=>value,
  useChatReadReceipts:()=>({pageProps:{},messageLayout(){}}),
  useAccountQuery:()=>({data:{status:'OPEN',category:'General',messages:[],hasOlder:true,nextBefore:'old'},reloadConfirmed:async()=>++reads===2}),
 },'\nexport {MemberThread};');
 const render=()=>view.render(MemberThread,{id:truck});
 const field=tree=>find(tree,'Field',node=>node.props.message==='Message');
 const action=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 let tree=render();field(tree).props.onChangeText(draft);tree=render();
 action(tree,'Send message').props.onPress();await settle();tree=render();
 assert.equal(field(tree).props.value,draft);
 assert.equal(action(tree,'Send message').props.disabled,true);
 assert.equal(action(tree,'Older messages').props.disabled,true);
 assert.ok(find(tree,'ErrorText',node=>node.props.message==='Your change was saved. Reload to see the latest details.'));
 action(tree,'Refresh chat').props.onPress();await settle();tree=render();
 assert.equal(field(tree).props.value,'');
 assert.deepEqual([writes,reads],[1,2]);
});

test('native business Account refreshes an acknowledged workspace change without writing it twice',async()=>{
 const view=runtime(),data={workspace:{id:truck,version:2}};let writes=0,reads=0;
 view.account.request=async(path,body)=>{
  writes++;assert.equal(path,`/api/business-workspaces/${truck}`);
  assert.deepEqual(body,{action:'UPDATE_DETAILS',name:'Local office',expectedVersion:2});
  return {action:'UPDATE_DETAILS',workspaceId:truck,version:3};
 };
 const {useCommand}=view.compile('../src/screens/business-account.tsx',{},'\nexport {useCommand};');
 const onChanged=async(action,saved)=>{assert.equal(action,'UPDATE_DETAILS');assert.equal(saved,true);return ++reads===2;};
 const operation=()=>view.render(()=>useCommand(data,onChanged),{},false);
 const change={action:'UPDATE_DETAILS',name:'Local office'};
 await operation().command(change);
 assert.equal(operation().saved,true);
 assert.equal(operation().error,'Your change was saved. Reload to see the latest details.');
 await operation().command(change);
 assert.equal(operation().error,'');
 assert.deepEqual([writes,reads],[1,2]);
});

test('native business Account requires revalidation after losing command permission',async()=>{
 const view=runtime(),data={workspace:{id:truck,version:2}};let writes=0,reads=0;
 class ApiError extends Error {constructor(){super('Editing is unavailable');this.status=403;}}
 view.account.request=async()=>{writes++;throw new ApiError();};
 const {useCommand}=view.compile('../src/screens/business-account.tsx',{ApiError},'\nexport {useCommand};');
 const onChanged=async(_action,saved)=>{assert.equal(saved,false);reads++;return false;};
 const operation=()=>view.render(()=>useCommand(data,onChanged),{},false);
 const change={action:'UPDATE_DETAILS',name:'Local office'};
 await operation().command(change);
 assert.equal(operation().error,'Editing is unavailable');
 assert.equal(operation().saved,true);
 await operation().command(change);
 assert.equal(operation().saved,true);
 assert.deepEqual([writes,reads],[1,1]);
});

test('native workspace details discard a stale draft after readback and retain it for unrelated revisions',async()=>{
 const changes=[{name:'Other admin’s name'},{city:'Moyale',cityPlaceRef:'builtin:moyale'},{cityPlaceRef:'builtin:other-adama'},{}];
 for(const concurrent of changes){
  const view=runtime(),requests=[];
  const prior={id:truck,name:'Office A',handle:'office-a',city:'Adama',cityPlaceRef:'builtin:adama',version:3,permissions:{team:true,owner:false}};
  let data={workspace:prior},reads=0;
  class ApiError extends Error {constructor(){super('Version changed');this.status=409;}}
  view.account.request=async(_path,body)=>{
   requests.push(body);
   if(body.expectedVersion===3)throw new ApiError();
   return {workspaceId:truck,action:'UPDATE_DETAILS',version:5};
  };
  const {BusinessDetails}=view.compile('../src/screens/business-account.tsx',{
   ApiError,WorkspaceFact:'WorkspaceFact',BusinessDocuments:'BusinessDocuments',PlacePicker:'PlacePicker'
  },'\nexport {BusinessDetails};');
  const onChanged=async(action,saved)=>{
   assert.equal(action,'UPDATE_DETAILS');reads++;
   if(!saved)data={workspace:{...prior,...concurrent,version:4}};
   return true;
  };
  const render=()=>view.render(BusinessDetails,{data,onChanged});
  const button=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
  const field=tree=>find(tree,'Field',node=>node.props.message==='Business name');
  button(render(),'Edit workspace details').props.onPress();
  field(render()).props.onChangeText('Local draft');
  button(render(),'Save changes').props.onPress();await settle();
  button(render(),'Refresh').props.onPress();await settle();
  const recovered=render();
  assert.equal(reads,1);
  assert.deepEqual(requests,[{action:'UPDATE_DETAILS',name:'Local draft',expectedVersion:3}]);
  if(Object.keys(concurrent).length){
   assert.equal(field(recovered),undefined);
   assert.equal(button(recovered,'Save changes'),undefined);
   assert.ok(find(recovered,'ErrorText',node=>node.props.message==='Workspace details changed while you were editing. Review the latest details and reopen the form.'));
   assert.equal(find(recovered,'WorkspaceFact',node=>node.props.message==='Business name').props.value,data.workspace.name);
   assert.equal(find(recovered,'WorkspaceFact',node=>node.props.message==='Office city').props.value,data.workspace.city);
  }else{
   assert.equal(field(recovered).props.value,'Local draft');
   button(recovered,'Save changes').props.onPress();await settle();
   assert.deepEqual(requests[1],{action:'UPDATE_DETAILS',name:'Local draft',expectedVersion:4});
  }
 }
});

test('a focused Android task shares the visible Back action and releases its listener on blur',()=>{
 const view=runtime();let handler,dispose,back=0;
 const {WorkspaceTaskHeader}=view.compile('../src/components/workspace-task.tsx',{
  useFocusEffect:callback=>{dispose?.();dispose=callback();},
  BackHandler:{addEventListener(name,callback){assert.equal(name,'hardwareBackPress');handler=callback;return{remove(){handler=undefined;}};}},
 });
 const props={title:'Vehicle details',backMessage:'Back to vehicles',onBack:()=>{back++;}};
 view.render(WorkspaceTaskHeader,props);
 assert.equal(handler,undefined);
 const opened=view.render(WorkspaceTaskHeader,{...props,hardwareBack:true});
 assert.equal(handler(),true);
 find(opened,'Pressable').props.onPress();
 assert.equal(back,2);
 const pending=view.render(WorkspaceTaskHeader,{...props,hardwareBack:true,disabled:true});
 assert.equal(find(pending,'Pressable').props.disabled,true);
 assert.equal(handler(),true);assert.equal(back,2,'Pending Android Back is consumed without exiting the task.');
 dispose();assert.equal(handler,undefined);
});

test('business Account Back retains an in-flight or uncertain details task until readback settles',async()=>{
 const workspace={id:truck,actorId:truck,actorRole:'CUSTOMER',name:'Current workspace',handle:'current-workspace',kind:'SHIPPER',city:null,version:1,membershipRole:'OWNER',membershipRevision:1,permissions:{capacity:true,tracking:true,team:true,owner:true}};
 const view=runtime({session:{state:'ACTIVE',user:{id:truck,role:'CUSTOMER',selectedBusinessWorkspace:workspace}}});
 const data={workspace,members:[],invitations:[]};let rejectWrite,writes=0,reads=0;
 view.account.reload=async()=>({...view.account.session});
 view.account.request=async()=>{writes++;return new Promise((_resolve,reject)=>{rejectWrite=reject;});};
 const {Account}=view.compile('../src/screens/business-account.tsx',{
  AppState:{addEventListener:()=>({remove(){}})},WorkspaceAction:'WorkspaceAction',WorkspaceFact:'WorkspaceFact',WorkspaceTaskHeader:'WorkspaceTaskHeader',PlacePicker:'PlacePicker',
  businessAccountGroups:()=>[{id:'workspace',title:'Workspace',icon:'profile',actions:[{id:'DETAILS',message:'Workspace details',icon:'profile'}]}],
  parseBusinessDirectory:value=>value,
  useAccountQuery:()=>({data,error:'',loading:false,refresh(){},reloadConfirmed:async()=>{reads++;return true;}}),
 },'\nexport {Account};');
 const render=()=>view.render(Account,{workspaceId:truck}),button=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 assert.ok(find(render(),'Text',node=>node.props.children.includes('Business workspace')));
 find(render(),'WorkspaceAction',node=>node.props.message==='Workspace details').props.onPress();
 button(render(),'Edit workspace details').props.onPress();
 find(render(),'Field',node=>node.props.message==='Business name').props.onChangeText('Retained draft');
 button(render(),'Save changes').props.onPress();
 let header=find(render(),'WorkspaceTaskHeader');assert.equal(header.props.disabled,true);header.props.onBack();
 assert.equal(find(render(),'Field',node=>node.props.message==='Business name').props.value,'Retained draft');
 rejectWrite(new ApiError(503,'UNAVAILABLE','Response interrupted'));await settle();
 header=find(render(),'WorkspaceTaskHeader');assert.equal(header.props.disabled,true);header.props.onBack();
 assert.ok(button(render(),'Refresh'));
 button(render(),'Refresh').props.onPress();await settle();
 header=find(render(),'WorkspaceTaskHeader');assert.equal(header.props.disabled,false);header.props.onBack();
 assert.equal(find(render(),'Field'),undefined);assert.equal(writes,1);assert.equal(reads,1);
});

test('a Tracking link waits for account restore, retains the session through sign-in and shows invalid-link recovery',()=>{
 const continuation=customerAppLinkHref('/account',`/tracking-update?sessionId=${truck}`);
 for(const [session,busy,sessionId,expected] of [[null,true,truck,'LoadingSkeleton'],[null,false,truck,continuation],[provider(),false,'broken','/link-unavailable'],[provider(),false,truck,'TrackingSessionManager']]){
  const view=runtime({session,params:{sessionId},busy});
  const screen=view.compile('../src/app/(workspace)/tracking-update.tsx',{trackingSessionId,customerAppLinkHref,TrackingSessionManager:'TrackingSessionManager'}).default;
  const tree=view.render(screen);
  if(expected.startsWith('/'))assert.equal(tree.props.href,expected);
  else assert.ok(find(tree,expected));
 }
});

test('a legacy shared-shipment review opens web Terms and reloads after a lost update read',async()=>{
 const view=runtime();let reads=0,writes=0;
 view.account.request=async(path,body)=>{
  assert.equal(path,`/api/business-workspaces/${truck}/tracking/${truck}/actions`);
  assert.deepEqual(body,{action:'REVIEW',rating:5,note:'Synthetic review',termsAccepted:true});writes++;
  return {ok:true};
 };
 const data={events:[],isOwner:true,canReview:true,status:'COMPLETED',route:[]};
 const {Shipment}=view.compile('../src/screens/business-tracking.tsx',{
  parseBusinessTrackingDetail:value=>value,TrackingWorkspace:({overviewActions,children})=>[overviewActions,children],PartialLoadWarning:'PartialLoadWarning',TrackingSharing:'TrackingSharing',TrackingShipmentLinks:'TrackingShipmentLinks',Choices:'Choices',
  useForegroundRefresh(){},useAccountQuery:()=>({data,reloadConfirmed:async()=>++reads===2}),
 },'\nexport {Shipment};');
 const render=()=>view.render(Shipment,{workspaceId:truck,shipmentId:truck});
 const action=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 let tree=render();action(tree,'Review your transporter').props.onPress();tree=render();const terms=find(tree,'AppLink',node=>node.props.message==='Terms');
 assert.equal(terms.props.href,'https://loadgistic.com/terms');
 find(tree,'Choices').props.onChange('5');find(tree,'Field').props.onChangeText('Synthetic review');
 find(tree,'Pressable',node=>node.props.accessibilityRole==='checkbox').props.onPress();tree=render();
 action(tree,'Publish review').props.onPress();await settle();tree=render();
 assert.equal(action(tree,'Publish review'),undefined);
 assert.equal(find(tree,'Field').props.value,'Synthetic review');
 action(tree,'Refresh updates').props.onPress();await settle();
 assert.deepEqual([writes,reads],[1,2]);
});

test('native deletion clears an expired or missing receipt before asking for email verification again',async()=>{
 for(const expired of [true,false]){
  const view=runtime();let restore,clears=0;const actions=[];
  class ApiError extends Error {constructor(){super('Verify your email again to check the request.');this.code='RECEIPT_EXPIRED';}}
  const {AccountDeletion}=view.compile('../src/components/account-deletion.tsx',{
   ApiError,useEffect:callback=>{restore=callback;},Storage:{getItemAsync:async()=>JSON.stringify({receipt:'local-receipt',request:{status:'HELD',retentionReason:null}}),deleteItemAsync:async()=>{clears++;}},
   apiRequest:async(_path,{body})=>{actions.push(body);if(expired)throw new ApiError();return {request:null};},
  });
  const render=()=>view.render(AccountDeletion,{email:'operator@example.test'});
  render();restore();await settle();let tree=render();
  find(tree,'Button',node=>node.props.message==='Check request status').props.onPress();await settle();tree=render();
  assert.equal(clears,1);
  assert.deepEqual(actions,[{step:'STATUS',receipt:'local-receipt'}]);
  assert.equal(find(tree,'Button',node=>node.props.message==='Check request status'),undefined);
  assert.ok(find(tree,'Field',node=>node.props.message==='Account email'));
  assert.equal(find(tree,'ErrorText').props.message,'Verify your email again to check the request.');
 }
});

test('provider tracking opens the exact row, keeps distinct landmarks, and suppresses stale rows after access loss',()=>{
 const view=runtime();
 const data={canManage:true,shipments:[
  {id:'first',code:'LGX-first',origin:'Addis Ababa',destination:'Addis Ababa',cargo:'Coffee',status:'LOADING'},
  {id:'second',code:'LGX-second',origin:'Bole',destination:'Kera',cargo:'Tea',status:'IN_TRANSIT'},
 ]};
 const {default:Shipments}=view.compile('../src/screens/shipments.tsx',{
  providerShipmentHistoryParams:()=>'',useAccountQuery:()=>({data}),isDemoTrackingShipment:()=>false,statusLabel:s=>s,
  TrackingRequests:'TrackingRequests',TrackingListTools:'TrackingListTools',RouteStops:'RouteStops',
 });
 const tree=view.render(Shipments);
 const rows=nodes(tree).filter(n=>n.type==='Pressable'&&n.props.accessibilityRole==='link');
 assert.equal(rows.length,2);
 assert.deepEqual(find(rows[0],'RouteStops').props.stops,['Addis Ababa']);
 assert.deepEqual(find(rows[1],'RouteStops').props.stops,['Bole','Kera']);
 assert.match(rows[1].props.accessibilityLabel,/Open shipment · LGX-second · IN_TRANSIT · Bole · Kera/);
 rows[1].props.onPress();
 assert.deepEqual(view.calls,[{method:'push',href:{pathname:'/shipment-detail',params:{id:'second'}}}]);
 data.canManage=false;
 assert.equal(find(view.render(Shipments),'Pressable'),undefined);
});

for(const response of ['timeout','missing identifier','created'])test('fleet tracking recovery and ordinary Back have distinct destinations · '+response,async()=>{
 const {dateOnly}=await import('../../../src/lib/date-calendar.js');
 const view=runtime({params:{fleetVehicle:truck}});
 const {default:Shipments}=view.compile('../src/screens/shipments.tsx',{
  dateOnly,providerShipmentHistoryParams:()=>'',WorkspaceTaskHeader:'WorkspaceTaskHeader',PlacePicker:'PlacePicker',DatePicker:'DatePicker',
  emptyPlace:()=>({placeRef:'',label:''}),useAccountQuery:()=>({data:{canManage:true,vehicles:[{id:truck,label:'Hino'}],shipments:[]}}),
  router:{canGoBack:()=>true,back:()=>view.calls.push('back'),replace:href=>view.calls.push(href)},
 });
 const draw=()=>view.render(Shipments);
 const tree=draw();
 find(tree,'WorkspaceTaskHeader').props.onBack();
 assert.deepEqual(view.calls,['back']);
 const places=nodes(tree).filter(node=>node.type==='PlacePicker');
 places[0].props.onChange({placeRef:'a',label:'Holeta'});
 places[2].props.onChange({placeRef:'b',label:'Adama'});
 find(tree,'Field',node=>node.props.message==='Cargo').props.onChangeText('Pallets');
 find(tree,'DatePicker',node=>node.props.message==='Expected delivery').props.onChange('2027-01-15');
 let writes=0;
 const id='11111111-0000-4000-8000-000000000002';
 view.account.request=async()=>{
  writes++;
  if(response==='timeout')throw new ApiError(0,'REQUEST_TIMEOUT','Offline');
  return response==='created'?{id}:{};
 };
 find(draw(),'Button',node=>node.props.message==='Create shipment').props.onPress();await settle();
 if(response==='created'){
  assert.equal(writes,1);
  assert.deepEqual(view.calls,['back',{pathname:'/shipment-detail',params:{id}}]);return;
 }
 const uncertain=draw();
 assert.equal(find(uncertain,'Button',node=>node.props.message==='Create shipment').props.disabled,true);
 find(uncertain,'Button',node=>node.props.message==='Check saved shipments').props.onPress();
 assert.equal(writes,1);
 assert.deepEqual(view.calls,['back','/shipments']);
});

test('Fleet Map Tracking opens the authorized exact vehicle with blank route cities',()=>{
 for(const eligible of [true,false]){
  const view=runtime({params:{fleetVehicle:truck}});
  const {default:Shipments}=view.compile('../src/screens/shipments.tsx',{
   providerShipmentHistoryParams:()=>'',BackHandler:{},WorkspaceTaskHeader:'WorkspaceTaskHeader',PlacePicker:'PlacePicker',DatePicker:'DatePicker',Choices:'Choices',
   emptyPlace:()=>({placeRef:'',label:''}),useAccountQuery:()=>({data:{canManage:true,vehicles:eligible?[{id:truck,label:'Hino 500 · Test driver'}]:[{id:'other',label:'Other vehicle'}],shipments:[]}}),
  });
  const tree=view.render(Shipments);
  if(eligible){
   assert.equal(find(tree,'WorkspaceTaskHeader').props.backMessage,'Back to vehicles');
   assert.ok(find(tree,'Copy',node=>node.props.children.includes('Hino 500 · Test driver')));
   assert.equal(find(tree,'Choices'),undefined);
   assert.deepEqual(nodes(tree).filter(node=>node.type==='PlacePicker').map(node=>node.props.value.placeRef),['','','']);
  }else{
   assert.ok(find(tree,'Copy',node=>node.props.message==='This vehicle is no longer available in your workspace.'));
   assert.equal(find(tree,'PlacePicker'),undefined);
  }
 }
});

test('provider Home eligibility is explicit and every other actor retains public discovery',()=>{
 assert.equal(typeof navigation.hasProviderHome,'function');
 for(const role of ['TRANSPORTER','DRIVER'])assert.equal(navigation.hasProviderHome(provider({role})),true);
 const active=provider();
 for(const session of [null,{...active,state:'ONBOARDING'},{...active,state:'JOIN_FLEET'},{...active,access:null},{...active,access:{granted:false}},...['ADMIN','SUPPORT'].map(role=>provider({role}))])assert.equal(navigation.hasProviderHome(session),false);
 assert.equal(navigation.workspaceHome(active),'/account?tab=capacity');
 assert.equal(navigation.workspaceHome({...active,access:{granted:false}}),'/account');
});

test('provider entry carries only bounded existing public search and identity context',()=>{
 assert.equal(typeof navigation.providerHomeHref,'function');
 const href=navigation.providerHomeHref(provider(),{q:'  አዲስ & Adama  ',provider:'safe-provider',truck,view:'private',redirect:'https://foreign.test',token:'private'});
 const params=new URL(href,'https://local.test').searchParams;
 assert.equal(href.split('?')[0],'/account');assert.deepEqual([...params.keys()].sort(),['provider','q','tab','truck']);
 assert.equal(params.get('tab'),'market');assert.equal(params.get('q'),'አዲስ & Adama');assert.equal(params.get('provider'),'safe-provider');assert.equal(params.get('truck'),truck);
 for(const invalid of [{},{view:'private'},{q:'x'.repeat(121),provider:'../private',truck:'bad'},{q:['Adama'],provider:['safe-provider'],truck:[truck]},{q:'x',provider:'a',truck:'http://foreign.test'}])assert.equal(navigation.providerHomeHref(provider(),invalid),'/account?tab=capacity');
 assert.equal(new URL(navigation.providerHomeHref(provider(),{q:'x'.repeat(120)}),'https://local.test').searchParams.get('q').length,120);
 for(const [capabilities,tab] of [[{drivesTruck:true,canManageFleet:true},'capacity'],[{drivesTruck:false,canManageFleet:true},'vehicles'],[{drivesTruck:false,canManageFleet:false},'network']]){
  const session=provider(capabilities);assert.equal(navigation.providerHomeHref(session),tab==='network'?'/network':`/account?tab=${tab}`);assert.equal(navigation.workspaceHome(session),tab==='network'?'/network':`/account?tab=${tab}`);
  for(const context of [{q:'Adama'},{provider:'safe-provider'},{truck}])assert.equal(new URL(navigation.providerHomeHref(session,context),'https://local.test').searchParams.get('tab'),'market');
 }
});

test('pure Home navigation preserves current tabs and leaves non-provider destinations unchanged',()=>{
 assert.equal(navigation.navigationTarget('/account','/account',provider()),null);
 assert.equal(navigation.navigationTarget('/account','/account',provider(),'market'),'/account?tab=capacity');
 assert.equal(navigation.navigationTarget('/account','/account?tab=vehicles',provider(),'capacity'),'/account?tab=vehicles');
 for(const path of ['/shipments','/about','/fleet','/'])assert.equal(navigation.navigationTarget(path,'/account',provider()),'/account?tab=capacity');
 assert.equal(navigation.navigationTarget('/account','/shipments',provider()),'/shipments');
 for(const session of [null,{...provider(),state:'ONBOARDING'},{...provider(),state:'JOIN_FLEET'},{...provider(),access:{granted:false}},provider({role:'CUSTOMER'})])assert.equal(navigation.navigationTarget('/','/account',session),'/account');
 const customer={...provider({role:'CUSTOMER'}),user:{...provider({role:'CUSTOMER'}).user,selectedBusinessWorkspace:{permissions:{capacity:true,tracking:true}}}};
 assert.equal(navigation.workspaceHome(customer),'/business-capacity');
});

test('actual root entry restores before choosing context and redirects only eligible providers',()=>{
 const view=runtime({params:{q:'Adama',provider:'safe-provider',truck},busy:true});
 const screen=view.compile('../src/screens/capacity.tsx').default;
 let tree=view.render(screen,{},false);assert.ok(find(tree,'LoadingSkeleton'));assert.equal(find(tree,'Redirect'),undefined);assert.notEqual(tree.type.name,'Capacity');
 view.account.busy=false;tree=view.render(screen,{},false);assert.equal(tree.type,'Redirect');assert.equal(tree.props.href,navigation.providerHomeHref(view.account.session,view.params));
 for(const session of [null,{...provider(),state:'ONBOARDING'},{...provider(),state:'JOIN_FLEET'},{...provider(),access:{granted:false}},...['ADMIN','SUPPORT'].map(role=>provider({role}))]){
  view.account.session=session;tree=view.render(screen,{},false);assert.equal(tree.type.name,'Capacity');assert.equal(find(tree,'Redirect'),undefined);
 }
 view.account.session=provider({role:'CUSTOMER'});tree=view.render(screen,{},false);assert.equal(tree.type,'Page');assert.ok(find(tree,'Copy'));
});

test('actual ordinary root entry opens work while valid public intent opens Market',()=>{
 for(const [capabilities,tab] of [[{drivesTruck:true,canManageFleet:true},'capacity'],[{drivesTruck:false,canManageFleet:true},'vehicles'],[{drivesTruck:false,canManageFleet:false},'network']]){
  for(const params of [{},{view:'private'},{q:'x'},{q:['Adama'],provider:['safe-provider'],truck:[truck]}]){
   const view=runtime({session:provider(capabilities),params}),screen=view.compile('../src/screens/capacity.tsx').default;
   assert.equal(view.render(screen,{},false).props.href,tab==='network'?'/network':`/account?tab=${tab}`);
  }
  for(const params of [{q:'Adama'},{provider:'safe-provider'},{truck}]){
   const view=runtime({session:provider(capabilities),params}),screen=view.compile('../src/screens/capacity.tsx').default;
   const target=new URL(view.render(screen,{},false).props.href,'https://local.test');assert.equal(target.searchParams.get('tab'),'market');
   for(const [key,value] of Object.entries(params))assert.equal(target.searchParams.get(key),value);
  }
 }
});

test('actual private entry retains guest/business access boundaries without a provider redirect loop',()=>{
 const guest=runtime({session:null,params:{view:'private'}}),privateTree=guest.render(guest.compile('../src/screens/capacity.tsx').default,{},false);assert.equal(privateTree.type.name,'Capacity');assert.equal(privateTree.props.initialMode,'private');assert.equal(privateTree.props.showModeSwitch,true);assert.equal(privateTree.props.business,undefined);assert.deepEqual(guest.calls,[]);
 for(const [session,href] of [[provider(),'/account?tab=capacity'],[{...provider(),state:'ONBOARDING'},'/signup'],[{...provider(),state:'JOIN_FLEET'},'/account'],[{...provider(),access:{granted:false}},'/']]){
  const view=runtime({session,params:{view:'private'}}),screen=view.compile('../src/screens/capacity.tsx').default;
  assert.equal(view.render(screen,{},false).props.href,href);
  if(href==='/'){delete view.params.view;assert.equal(view.render(screen,{},false).type.name,'Capacity');}
 }
 for(const granted of [true,false]){
  const session=provider({role:'CUSTOMER',selectedBusinessWorkspace:{id:'synthetic-workspace',kind:'SHIPPER',permissions:{capacity:granted,owner:false}}});
  const view=runtime({session,params:{view:'private'}}),screen=view.compile('../src/screens/capacity.tsx').default,tree=view.render(screen,{},false);
  if(granted){assert.equal(tree.type.name,'Capacity');assert.equal(tree.props.initialMode,'private');assert.equal(tree.props.business.workspaceId,'synthetic-workspace');}
  else{assert.equal(tree.type,'Page');assert.equal(find(tree,'Copy').props.message,'Your team access does not include that page. Contact your workspace admin.');assert.equal(find(tree,'AppLink').props.href,'/business-account');}
 }
});

test('broker and enterprise private entry offer required business verification only to the owner',()=>{
 for(const kind of ['BROKER','SHIPPER'])for(const membershipRole of ['OWNER','ADMIN','STAFF']){
  const owner=membershipRole==='OWNER';
  const session=provider({role:'CUSTOMER',selectedBusinessWorkspace:{id:'synthetic-broker',kind,membershipRole,permissions:{capacity:false,owner}}});
  const view=runtime({session,params:{view:'private'}}),screen=view.compile('../src/screens/capacity.tsx').default;
  const tree=view.render(screen,{},false);
  assert.equal(tree.type,'Page');
  const documents=find(tree,'BusinessDocuments');
  if(owner){
   assert.ok(documents.props.activation&&documents.props.canManage);
   assert.equal(documents.props.verificationRequired,true);
   assert.equal(documents.props.workspaceId,'synthetic-broker');
   assert.equal(find(tree,'BusinessPartners'),undefined);
  }else{
   assert.equal(documents,undefined);
   assert.equal(find(tree,'Copy').props.message,'Your team access does not include that page. Contact your workspace admin.');
   const action=find(tree,'AppLink');
   assert.equal(action.props.href,'/business-account');
   assert.equal(action.props.message,'Account');
  }
 }
});

test('the native stale workspace guard preserves only a valid scoped partners task',()=>{
 const workspace='7c2cc023-fec4-418b-a594-9537ccffc34f';
 const session=provider({role:'CUSTOMER',selectedBusinessWorkspace:{id:'other-workspace',kind:'SHIPPER',permissions:{capacity:true}}});
 const legacy=runtime({session,params:{view:'private',workspace,partners:'connections'}});
 const redirect=legacy.render(legacy.compile('../src/screens/capacity.tsx').default,{},false);
 assert.equal(redirect.props.href,`/network?partners=connections&workspace=${workspace}`);
 const scoped=runtime({session,params:{workspace,partners:'connections'}});
 const target=scoped.render(scoped.compile('../src/screens/network.tsx').default,{},false);
 assert.equal(target.props.href,withNetworkReturn('/workspaces',`/?view=private&partners=connections&workspace=${workspace}`));
 const discovery=runtime({session,params:{partners:'find'}});
 assert.equal(discovery.render(discovery.compile('../src/screens/network.tsx').default,{},false).props.href,'/?view=directory');
 const invalid=runtime({session,params:{view:'private',workspace,partners:'find',partnerQuery:'https://untrusted.example'}});
 const untrusted=invalid.render(invalid.compile('../src/screens/capacity.tsx').default,{},false);
 assert.equal(find(untrusted,'AppLink').props.href,'/workspaces');
});

test('actual provider Home displays one authorized workspace without a second navigation row',()=>{
 for(const [capabilities,viewId] of [
  [{drivesTruck:true,canManageFleet:true},'capacity'],
  [{drivesTruck:false,canManageFleet:true},'vehicles'],
  [{role:'DRIVER',operatingModel:'COMPANY_DRIVER',ownsProviderAccount:false,drivesTruck:true,canManageFleet:false},'capacity'],
  [{drivesTruck:false,canManageFleet:false},'network'],
 ]){
  const view=runtime({session:provider(capabilities)}),screen=view.compile('../src/screens/account.tsx',{DriverHome:view.draftPane('capacity'),FleetScreen:view.draftPane('vehicles'),PublicCapacityHome:view.draftPane('market')}).default;
  const tree=view.render(screen);
  assert.equal(find(tree,'WorkspaceTabs'),undefined);
  if(viewId==='network')assert.equal(find(tree,'Redirect').props.href,'/network');
  else{assert.equal(tree.props.testID,'provider-home-'+viewId);assert.equal(find(tree,'Pane').props.name,viewId);}
  view.params.tab='market';const explicit=view.render(screen);assert.equal(explicit.props.testID,'provider-home-market');assert.ok(find(explicit,'Pane',node=>node.props.name==='market'));
 }
});

test('rendered balanced provider tabs fill the row equally and permit translated wrapping without changing other tab rows',()=>{
 const flatten=style=>Object.assign({},...[style].flat(Infinity).filter(value=>value&&typeof value==='object'));
 const catalogs=[{},JSON.parse(readFileSync(new URL('../../../src/lib/i18n/messages/am.json',import.meta.url),'utf8')),JSON.parse(readFileSync(new URL('../../../src/lib/i18n/messages/om.json',import.meta.url),'utf8'))];
 for(const capabilities of [{drivesTruck:true,canManageFleet:true},{drivesTruck:false,canManageFleet:true},{drivesTruck:true,canManageFleet:false}])for(const catalog of catalogs){
  const view=runtime(),calls=[],t=label=>catalog[label]||label,screen=view.compile('../src/components/workspace-task.tsx',{useLanguage:()=>({t})}).WorkspaceTabs;
  const items=providerHomeTabs(capabilities).map(tab=>({id:tab.id,message:tab.label}));
  const tree=view.render(screen,{balanced:true,value:items[0].id,items,onChange:value=>calls.push(value)});
  assert.equal(tree.type,'View');assert.equal(tree.props.accessibilityRole,'tablist');const row=flatten(tree.props.style);assert.equal(row.width,'100%');assert.equal(row.flexDirection,'row');assert.equal(row.flexShrink,0);assert.equal(row.height,undefined);assert.equal(row.maxHeight,undefined);
  const buttons=nodes(tree).filter(node=>node.type==='Pressable');assert.equal(buttons.length,items.length);
  for(const [index,button] of buttons.entries()){
   const cell=flatten(button.props.style),text=find(button,'Text'),label=flatten(text.props.style);assert.equal(cell.flex,1);assert.equal(cell.minWidth,0);assert.ok(cell.minHeight>=44);assert.equal(cell.justifyContent,'center');assert.equal(label.textAlign,'center');assert.equal(label.flex,1);assert.equal(label.fontSize,14);assert.equal(text.props.numberOfLines,undefined);assert.equal(text.props.adjustsFontSizeToFit,undefined);assert.equal(button.props.accessibilityLabel,t(items[index].message));assert.equal(button.props['aria-selected'],index===0);
  }
  buttons.at(-1).props.onPress();assert.deepEqual(calls,[items.at(-1).id]);
  const legacy=view.render(screen,{value:items[0].id,items,onChange(){}});assert.equal(legacy.type,'ScrollView');assert.equal(legacy.props.horizontal,true);assert.equal(flatten(legacy.props.style).height,52);
 }
});

test('actual Account keeps invitation, onboarding, customer and limited entry before provider Home',()=>{
 for(const [session,params,type,href] of [
  [{...provider(),state:'JOIN_FLEET'},{tab:'market'},'Invitations'],
  [{...provider(),state:'ONBOARDING'},{tab:'market'},'Redirect','/signup'],
  [{...provider(),state:'ONBOARDING'},{setup:'provider',tab:'market'},'Onboarding'],
  [provider({role:'CUSTOMER'}),{tab:'market'},'Redirect','/business-capacity'],
  [{...provider(),access:{granted:false}},{tab:'market'},'Dashboard'],
 ]){
  const view=runtime({session,params}),screen=view.compile('../src/screens/account.tsx',{businessHome:()=>'/business-capacity'}).default;
  const tree=view.render(screen,{},false);assert.equal(typeof tree.type==='string'?tree.type:tree.type.name,type);if(href)assert.equal(tree.props.href,href);
 }
});

test('actual Home URL tab changes retain visited drafts while explicit public identity resets only Market',()=>{
 const view=runtime({params:{tab:'capacity',q:'Adama',provider:'safe-provider',truck}});
 const screen=view.compile('../src/screens/account.tsx',{DriverHome:view.draftPane('capacity'),FleetScreen:view.draftPane('vehicles'),PublicCapacityHome:view.draftPane('market')}).default;
 let tree=view.render(screen);find(tree,'Pane',node=>node.props.name==='capacity').props.onChange('unsaved capacity');tree=view.render(screen);
 view.params.tab='vehicles';tree=view.render(screen);find(tree,'Pane',node=>node.props.name==='vehicles').props.onChange('unsaved fleet');tree=view.render(screen);
 view.params.tab='market';tree=view.render(screen);find(tree,'Pane',node=>node.props.name==='market').props.onChange('market filter');tree=view.render(screen);
 assert.equal(find(tree,'Pane',node=>node.props.name==='capacity').props.draft,'unsaved capacity');assert.equal(find(tree,'Pane',node=>node.props.name==='vehicles').props.draft,'unsaved fleet');
 assert.deepEqual(view.calls,[]);
 assert.equal(find(tree,'Pane',node=>node.props.name==='market').props.initialQuery,'Adama');assert.deepEqual(find(tree,'Pane',node=>node.props.name==='market').props.initialFilters,{provider:'safe-provider',truck});
 const calls=view.calls.length;view.params.tab='market';tree=view.render(screen);assert.equal(view.calls.length,calls);assert.equal(find(tree,'Pane',node=>node.props.name==='market').props.draft,'market filter');
 view.params.provider='other-provider';tree=view.render(screen);assert.equal(find(tree,'Pane',node=>node.props.name==='market').props.draft,'');assert.equal(find(tree,'Pane',node=>node.props.name==='capacity').props.draft,'unsaved capacity');assert.equal(find(tree,'Pane',node=>node.props.name==='vehicles').props.draft,'unsaved fleet');
 view.params.tab='capacity';tree=view.render(screen);assert.equal(tree.props.testID,'provider-home-capacity');assert.equal(find(tree,'Pane',node=>node.props.name==='capacity').props.draft,'unsaved capacity');
 view.account.session=provider({id:'different-provider'});tree=view.render(screen);assert.equal(find(tree,'Pane',node=>node.props.name==='capacity').props.draft,'','another actor cannot inherit drafts');
});

test('provider discovery opens its public directory and does not request private truck records',()=>{
 const view=runtime();
 const screen=view.compile('../src/screens/capacity.tsx',{TransporterDirectory:'Directory',useAccountQuery:()=>{throw Error('Provider discovery read private Capacity');}}).PublicCapacityHome;
 const tree=view.render(screen,{active:true},false);
 assert.equal(tree.type,'Directory');assert.equal(tree.props.signedIn,true);assert.equal(tree.props.items,undefined);
 assert.equal(view.render(screen,{active:false},false),null);
});

test('actual native marker ownership decorates only the loaded public-result intersection',()=>{
 const file=readFileSync(new URL('../src/components/CapacityMap.tsx',import.meta.url),'utf8'),source=ts.createSourceFile('CapacityMap.tsx',file,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),declarations=[];
 function visit(node){if(ts.isVariableDeclaration(node)&&['ownIds','data','ownData'].includes(node.name.getText(source)))declarations.push(node.getText(source));ts.forEachChild(node,visit);}
 visit(source);assert.equal(declarations.length,3);
 const code=ts.transpileModule(`${declarations.map(declaration=>`const ${declaration};`).join('\n')}return {data,ownData};`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 const items=[{id:'public-own'},{id:'public-other'}],actual=new Function('items','ownSignalIds','useMemo','capacityMapData','useStablePoints',code)(items,['public-own','private-own','draft-own','off-duty-own'],compute=>compute(),rows=>rows,points=>points);
 assert.deepEqual(actual.ownData,[items[0]]);assert.deepEqual(actual.data,[items[1]]);assert.deepEqual([...actual.data,...actual.ownData].map(item=>item.id).sort(),['public-other','public-own']);
});

test('actual Home controls return from an explicit directory to default work',()=>{
 for(const path of ['/shipments','/account']){
  const view=runtime({path,params:{tab:'market',q:'Adama'}}),screen=view.compile('../src/components/navigation-shell.tsx').NavigationShell;
  const tree=view.render(screen),home=find(tree,'Pressable',node=>node.props.accessibilityRole==='tab'&&node.props.accessibilityLabel==='Home');assert.ok(home);home.props.onPress();find(tree,'Pressable',node=>node.props.accessibilityRole==='button'&&node.props.accessibilityLabel==='Loadgistic home').props.onPress();
  assert.deepEqual(view.calls,path==='/account'?[{method:'setParams',params:{tab:'capacity'}},{method:'setParams',params:{tab:'capacity'}}]:[{method:'navigate',href:'/account?tab=capacity'},{method:'navigate',href:'/account?tab=capacity'}]);assert.equal(view.params.tab,path==='/account'?'capacity':'market');assert.equal(view.params.q,'Adama');
 }
});

test('the practice task leaves Back to its own labelled control',()=>{
 for(const path of ['/practice','/shipment-detail']){
  const view=runtime({path}),shell=view.compile('../src/components/navigation-shell.tsx').NavigationShell;
  const back=find(view.render(shell),'Pressable',node=>node.props.accessibilityLabel==='Back');
  assert.equal(Boolean(back),path==='/shipment-detail');
 }
});

test('the header and More keep the capacity sign-in return only from the private preview',()=>{
 for(const [params,href] of [[{view:'private'},'/account?from=capacity'],[{view:'directory'},'/account']]){
  const view=runtime({session:null,path:'/',params});
  const shell=view.compile('../src/components/navigation-shell.tsx').NavigationShell;
  const tree=view.render(shell);
  find(tree,'Pressable',node=>node.props.accessibilityLabel==='Sign in').props.onPress();
  find(tree,'Pressable',node=>node.props.accessibilityLabel==='More').props.onPress();
  const menu=find(view.render(shell),'Modal');
  find(menu,'Pressable',node=>find(node,'Text',text=>text.props.children.includes('Sign in'))).props.onPress();
  assert.deepEqual(view.calls,[{method:'navigate',href},{method:'navigate',href}]);
 }
});

test('More groups work, utilities and resources without duplicate tabs or empty dividers',()=>{
 const customer=provider({role:'CUSTOMER',operatingModel:null,ownsProviderAccount:false,canManageFleet:false,drivesTruck:false,
  selectedBusinessWorkspace:{kind:'BROKER',membershipRole:'TEAM',permissions:{capacity:false,tracking:true,team:false}}});
 const tools=['Support','Account','Updates','Language','|','About','Privacy','Terms','|','Sign out'];
 for(const [session,expected] of [
  [null,['Sign in','Language','|','About','Privacy','Terms']],
  [{...provider(),state:'ONBOARDING'},['Finish account setup','Language','|','About','Privacy','Terms','|','Sign out']],
  [customer,tools],
  [provider({drivesTruck:false}),tools],
  [provider({role:'DRIVER',ownsProviderAccount:false,canManageFleet:false,operatingModel:'COMPANY_DRIVER'}),tools],
  [provider(),['Manage vehicles','|',...tools]],
  [provider({role:'DRIVER',operatingModel:'SELF_MANAGED_DRIVER'}),['Manage vehicles','|',...tools]],
  [provider({operatingModel:'OWNER_OPERATOR'}),['Manage vehicles','|',...tools]],
 ]){
  const view=runtime({session,path:'/privacy'}),calls=[];
  const shell=view.compile('../src/components/navigation-shell.tsx',{ExternalButton:({renderButton,url})=>renderButton(()=>calls.push(url))}).NavigationShell;
  const start=view.render(shell);
  const more=find(start,'Pressable',item=>item.props.accessibilityLabel==='More');
  assert.equal(more.props.accessibilityState.selected,true);
  more.props.onPress();
  const menu=find(view.render(shell),'ScrollView');
  const rows=nodes(menu).filter(node=>node.type==='Pressable'||node.type==='View'&&node.props.style?.height===1);
  const label=row=>row.type==='View'?'|':find(row,'Text').props.children.join('');
  assert.deepEqual(rows.map(label),expected);
  const button=name=>rows.find(row=>label(row)===name);
  assert.equal(button('Privacy').props.accessibilityState.selected,true);
  button('Terms').props.onPress();
  assert.deepEqual(calls,['https://loadgistic.com/terms']);
  const target=button('Support')?'Support':'About';
  button(target).props.onPress();
  assert.deepEqual(view.calls,[{method:'navigate',href:target==='Support'?'/support':'/about'}]);
  assert.equal(find(view.render(shell),'Modal').props.visible,false);
 }
});

test('guest workspace actions preserve audience and the Dispatch return even with compact branding',()=>{
 for(const [path,params,target] of [
  ['/',{},'/signup?setup=business'],
  ['/',{view:'private'},'/signup?from=capacity&setup=business'],
  ['/for-transporters',{view:'partners'},'/signup?setup=provider'],
 ]){
  const view=runtime({path,params,session:null});
  const shell=view.compile('../src/components/navigation-shell.tsx',{useWindowDimensions:()=>({width:320,fontScale:1})}).NavigationShell;
  const tree=view.render(shell);
  assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Language'));
  assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Sign in'));
  assert.equal(find(tree,'Image').props.style.width,36);
  find(tree,'Pressable',node=>node.props.accessibilityLabel==='Sign up').props.onPress();
  assert.deepEqual(view.calls,[{method:'navigate',href:target}]);
 }
});

test('authentication, invitations, private links and pending restoration own their next step',()=>{
 for(const path of ['/account','/signup','/review-access','/partner-invite','/visitor-tracking','/visitor-shipment','/link-unavailable','/delete-account','/']){
  const view=runtime({session:null,path,busy:path==='/'});
  const shell=view.compile('../src/components/navigation-shell.tsx').NavigationShell;
  const tree=view.render(shell);
  assert.equal(find(tree,'Pressable',node=>['Sign in','Sign up'].includes(node.props.accessibilityLabel)),undefined,path);
  find(tree,'Pressable',node=>node.props.accessibilityLabel==='More').props.onPress();
  assert.equal(find(find(view.render(shell),'Modal'),'Text',node=>node.props.children.includes('Sign in')),undefined,path);
 }
 const member=runtime({path:'/',session:provider()});
 const shell=member.compile('../src/components/navigation-shell.tsx').NavigationShell;
 const tree=member.render(shell);
 assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Account'));
 assert.equal(find(tree,'Pressable',node=>['Sign in','Sign up'].includes(node.props.accessibilityLabel)),undefined);
});

test('a focused profile gate suppresses generic sign-in until the visitor leaves it',()=>{
 const view=runtime({session:null,path:'/logistics-provider'});
 const shell=view.compile('../src/components/navigation-shell.tsx').NavigationShell;
 const draw=()=>view.render(shell);
 const setOwner=find(draw(),'ProfileSignInProvider').props.value;
 let focus;
 const {ProfileSignIn}=view.compile('../src/components/profile-sign-in.tsx',{
  createContext:()=>({Provider:'ProfileSignInProvider'}),useContext:()=>setOwner,useFocusEffect:fn=>{focus=fn;},
 });
 ProfileSignIn({children:null});
 const firstBlur=focus(),secondBlur=focus();
 firstBlur();
 const gated=draw();
 assert.equal(find(gated,'Pressable',node=>node.props.accessibilityLabel==='Sign in'),undefined);
 find(gated,'Pressable',node=>node.props.accessibilityLabel==='More').props.onPress();
 assert.equal(find(find(draw(),'Modal'),'Text',node=>node.props.children.includes('Sign in')),undefined);
 secondBlur();
 const ordinary=draw();
 assert.ok(find(ordinary,'Pressable',node=>node.props.accessibilityLabel==='Sign in'));
 assert.ok(find(find(ordinary,'Modal'),'Text',node=>node.props.children.includes('Sign in')));
});

test('only a gated logistics profile owns sign-in and carries the profile search',async()=>{
 const api=await import('../src/api/logistics-directory.ts');
 const {networkProviderIntent}=await import('../../../src/lib/network-return-intent.js');
 const handle='synthetic-team',view=runtime({session:null,path:'/logistics-provider',params:{handle}});
 let query={loading:false,data:null,error:'',status:404};
 const screen=view.compile('../src/screens/logistics-provider.tsx',{...api,networkProviderIntent,usePublicQuery:()=>query,ExampleBadge:'ExampleBadge'}).default;
 const gated=find(view.render(screen),'ProfileSignIn');
 find(gated,'Button',node=>node.props.message==='Sign in').props.onPress();
 assert.deepEqual(view.calls.at(-1),{method:'push',href:{pathname:'/account',params:{from:'partner-discovery',continue:networkProviderIntent(handle)}}});
 query={loading:false,data:null,error:'Try again',status:503};
 assert.equal(find(view.render(screen),'ProfileSignIn'),undefined);
 query={loading:false,data:{items:[{handle,name:'Example team',example:true}]}};
 const example=view.render(screen);
 assert.equal(find(example,'ProfileSignIn'),undefined);
 find(example,'Button',node=>node.props.message==='Add to Network').props.onPress();
 assert.deepEqual(view.calls.at(-1),{method:'push',href:{pathname:'/account',params:{from:'partner-discovery'}}});
});

test('actual sign-in routes providers to default work while preserving invitation and onboarding precedence',async()=>{
 for(const [session,params,target] of [
  [provider(),{},'/account?tab=capacity'],[provider({role:'DRIVER',ownsProviderAccount:false,canManageFleet:false}),{},'/account?tab=capacity'],[provider({drivesTruck:false}),{},'/account?tab=vehicles'],[provider({drivesTruck:false,canManageFleet:false}),{},'/network'],[provider(),{from:'workspaces'},'/workspaces'],
  [{...provider(),state:'ONBOARDING'}, {},'/signup'],[{...provider(),state:'JOIN_FLEET'},{},null],[{...provider(),access:{granted:false}},{},null],
 ]){
  const view=runtime({session,params}),screen=view.compile('../src/screens/account.tsx').AuthEntry;
  let tree=view.render(screen,{mode:'LOGIN'});find(tree,'Field',node=>node.props.message==='Email').props.onChangeText('synthetic@example.test');tree=view.render(screen,{mode:'LOGIN'});await find(tree,'Button',node=>node.props.label==='Send code').props.onPress();await settle();tree=view.render(screen,{mode:'LOGIN'});find(tree,'Field',node=>node.props.message==='Sign-in code').props.onChangeText('123456');tree=view.render(screen,{mode:'LOGIN'});await find(tree,'Button',node=>node.props.label==='Sign in').props.onPress();await settle();
  assert.deepEqual(view.calls,target?[{method:'replace',href:target}]:[]);
 }
});

 test('personal account Home and Tracking list do not force a business or grant provider/create controls',()=>{
  for(const role of ['SHIPPER','RECEIVER']){
   const session={state:'ACTIVE',user:{id:'synthetic-personal',role,platformRole:role,providerWorkspaceAvailable:false,selectedBusinessWorkspace:null,ownsProviderAccount:false,canManageFleet:false,drivesTruck:false,currentDriverId:null,currentDrivenVehicleId:null,businessWorkspaces:[]},access:{granted:true,status:'ACCOUNT_ACCESS'}};
   const view=runtime({session}),account=view.compile('../src/screens/account.tsx').default;assert.equal(view.render(account,{},false).props.href,'/business-tracking');
   const tracking=view.compile('../src/screens/business-tracking.tsx',{BusinessTrackingSessions:'BusinessTrackingSessions'}).default,tree=view.render(tracking);assert.equal(find(tree,'Redirect'),undefined);const list=find(tree,'BusinessTrackingSessions');assert.ok(list);assert.equal(list.props.workspaceId,undefined);assert.notEqual(list.props.canCreate,true);list.props.onOpen(truck);assert.deepEqual(view.calls.at(-1),{method:'push',href:{pathname:'/business-tracking-task',params:{id:truck}}});
  }
 });

test('explicit directory links select the provider market without carrying private vehicle filters',()=>{
 for(const view of ['directory','open']){
  assert.equal(navigation.providerHomeHref(provider(),{view}),'/account?tab=market');
  assert.equal(navigation.providerHomeHref(provider(),{view,q:'fleet',truck,provider:'private-provider',status:'FULL'}),'/account?tab=market&q=fleet');
 }
});

test('guest directory links discard private vehicle identity and operating filters before rendering',()=>{
 for(const viewName of ['open','directory']){
  const view=runtime({params:{view:viewName,truck,provider:'private-provider',status:'FULL',q:'carrier'}});
  view.account.session=null;view.account.busy=false;
  const result=view.render(view.compile('../src/screens/capacity.tsx').default,{},false);
  assert.equal(result.type.name,'Capacity');assert.equal(result.props.initialMode,'open');
  assert.equal(result.props.initialQuery,'carrier');assert.deepEqual(result.props.initialFilters,{});
 }
});

test('business members and new verified users reach business setup without a personal username',()=>{
 const pending={state:'ONBOARDING',user:{id:'synthetic-owner',role:'DRIVER',usernameChosen:false,businessWorkspaceEligible:true},access:null};
 for(const session of [pending,{...pending,state:'JOIN_FLEET'}]){
  const view=runtime({session,params:{setup:'business'},path:'/account'});
  const account=view.compile('../src/screens/account.tsx',{BusinessWorkspaces:'BusinessWorkspaces',ChooseUsername:'ChooseUsername'}).default;
  assert.equal(view.render(account,{},false).type,'BusinessWorkspaces');
 }
 for(const role of ['OWNER','ADMIN','STAFF']){
  const workspace={id:'workspace',handle:'freight-desk',membershipRole:role,permissions:{capacity:true,tracking:true}};
  const viewer=provider({role:'CUSTOMER',usernameChosen:false,selectedBusinessWorkspace:workspace});
  const view=runtime({session:viewer,path:'/business-account'}),shell=view.compile('../src/components/navigation-shell.tsx',{ChooseUsername:'ChooseUsername'}).NavigationShell;
  assert.ok(find(view.render(shell,{children:'Business account'}),'Pressable'));assert.equal(find(view.render(shell),'ChooseUsername'),undefined);
 }
 const view=runtime({session:pending,params:{setup:'provider'}});
 const account=view.compile('../src/screens/account.tsx',{ChooseUsername:'ChooseUsername'}).default;
 assert.equal(view.render(account,{},false).type,'ChooseUsername');
 view.account.session={...pending,state:'JOIN_FLEET'};delete view.params.setup;
 assert.equal(view.render(account,{},false).type,'ChooseUsername');
});

test('linked business Tracking resumes its page and rejects a detail from a different selected workspace',()=>{
 const id='11111111-1111-4111-8111-111111111111',workspaceId='22222222-2222-4222-8222-222222222222';
 const workspace={id:workspaceId,permissions:{tracking:true,capacity:false},membershipRevision:2};
 const view=runtime({session:provider({role:'CUSTOMER',selectedBusinessWorkspace:workspace}),params:{page:'3'}}),requests=[];
 const screen=view.compile('../src/screens/business-tracking.tsx',{BusinessTrackingSessions:'BusinessTrackingSessions',WorkspaceTaskPane:({active,children})=>active?children:null,
  useAccountQuery:path=>{requests.push(path);return {data:null,loading:true};},useForegroundRefresh:()=>{}});
 view.render(screen.default);
 assert.deepEqual(requests,[`/api/business-workspaces/${workspaceId}/tracking?page=3`]);
 view.params.id=id;view.params.workspace=id;requests.length=0;
 assert.equal(find(view.render(screen.BusinessShipment),'Redirect').props.href,'/link-unavailable');
 assert.deepEqual(requests,[]);
 view.params.workspace=workspaceId;
 const detail=view.render(screen.BusinessShipment);
 assert.deepEqual(requests,[`/api/business-workspaces/${workspaceId}/tracking/${id}`]);
 find(detail,'Button',node=>node.props.message==='Tracking').props.onPress();
 assert.deepEqual(view.calls.at(-1),{method:'replace',href:'/business-tracking?page=3&view=shared'});
});


function partnerRow(id){
 return {id,status:'ACCEPTED',direction:'OUTGOING',canManage:true,createdAt:'2026-12-01',updatedAt:'2026-12-02',
  account:{id,name:'Northstar',kind:'ORGANIZATION',handle:'northstar',managerName:null,city:null}};
}
test('group dispatch narrows first and retries only the exact vehicle after an authorized empty result',()=>{
 const workspaceId='22222222-2222-4222-8222-222222222222';
 const dispatchGroup='33333333-3333-4333-8333-333333333333';
 const workspace={id:workspaceId,kind:'BROKER',permissions:{tracking:true,team:true,capacity:true},membershipRevision:7};
 for(const state of ['ok','removed','denied','invalid','different']){
  const view=runtime({session:provider({role:'CUSTOMER',selectedBusinessWorkspace:workspace}),params:{
   workspace:workspaceId,vehicle:'LG-VEH-F0102',vehicleId:truck,dispatchGroup,
  }});
  const reads=new Set();
  const screen=view.compile('../src/screens/business-tracking.tsx',{
   resolveNetworkTracking,partnerApiPath,parseConnectionsPage,CreateTrackingSession:'CreateTrackingSession',
   useAccountQuery:path=>{
    const query=new URL(path,'https://local.invalid').searchParams;
    assert.equal(query.get('vehicle'),'LG-VEH-F0102');
    reads.add(query.get('dispatchGroup'));
    if(state==='denied')return {error:'Not available'};
    if(state==='invalid')return {data:{items:[],filterError:true}};
    if(state!=='ok'&&query.has('dispatchGroup'))return {data:{items:[]}};
    return {data:{items:[{vehicle_id:state==='different'?dispatchGroup:truck,platform_number:'LG-VEH-F0102'}]}};
   },
  });
  const tree=view.render(screen.default);
  assert.deepEqual([...reads],['removed','different'].includes(state)?[dispatchGroup,null]:[dispatchGroup]);
  const draft=find(tree,'CreateTrackingSession');
  assert.equal(Boolean(draft),['ok','removed'].includes(state));
  assert.equal(draft?.props.trip.dispatchGroup,state==='ok'?dispatchGroup:undefined);
  assert.equal(Boolean(find(tree,'Copy',item=>item.props.message==='The group filter no longer applies to this vehicle.')),state==='removed');
  if(draft){
   draft.props.onCancel();
   assert.deepEqual(view.calls.at(-1).href,{pathname:'/',params:{view:'private',workspace:workspaceId,...(state==='ok'?{dispatchGroup}:{})}});
  }
 }
});
test('partner Tracking stops at the exact older connection and bounds automatic lookups',()=>{
 const connection='11111111-1111-4111-8111-111111111111',workspaceId='22222222-2222-4222-8222-222222222222';
 for(const match of [2,4]){
  const workspace={id:workspaceId,kind:'BROKER',permissions:{tracking:true,team:true,capacity:false},membershipRevision:7};
  const view=runtime({session:provider({role:'CUSTOMER',selectedBusinessWorkspace:workspace}),params:{workspace:workspaceId,connection}});
  const requests=new Set();
  const screen=view.compile('../src/screens/business-tracking.tsx',{
   resolveNetworkTracking,partnerApiPath,parseConnectionsPage,BusinessTrackingSessions:'BusinessTrackingSessions',
   WorkspaceTaskPane:({active,children})=>active?children:null,
   useAccountQuery:path=>{
    const query=new URL(path,'https://local.invalid').searchParams;
    assert.equal(query.get('workspaceId'),workspaceId);
    assert.equal(query.get('membershipRevision'),'7');
    assert.equal(query.get('view'),'accepted');
    const page=Number(query.get('page'));requests.add(page);
    const items=Array.from({length:100},(_,i)=>partnerRow('33333333-3333-4333-8333-'+String(page*100+i).padStart(12,'0')));
    if(page===match)items[55]=partnerRow(connection);
    return {data:{items,page,pageCount:7,total:700,pageSize:100}};
   },
  });
  let tree=view.render(screen.default);
  if(match===4){
   assert.deepEqual([...requests],[1,2,3]);
   assert.equal(find(tree,'BusinessTrackingSessions'),undefined);
   find(tree,'Button',node=>node.props.message==='Next page').props.onPress();
   tree=view.render(screen.default);
  }
  find(tree,'BusinessTrackingSessions').props.onCreate();
  assert.equal(view.calls.at(-1).href.params.search,'northstar');
  assert.deepEqual([...requests],match===2?[1,2]:[1,2,3,4]);
 }
});
test('native partner Tracking suggests a vehicle search for new requests only and respects return permissions',()=>{
 const connection='11111111-1111-4111-8111-111111111111',workspaceId='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333';
 const workspace={id:workspaceId,kind:'BROKER',permissions:{tracking:true,team:true,capacity:false},membershipRevision:2};
 const view=runtime({session:provider({role:'CUSTOMER',selectedBusinessWorkspace:workspace}),params:{workspace:workspaceId,connection}});
 const items=[partnerRow(connection)];
 const screen=view.compile('../src/screens/business-tracking.tsx',{
  resolveNetworkTracking,partnerApiPath,parseConnectionsPage,BusinessTrackingSessions:'BusinessTrackingSessions',
  WorkspaceTaskPane:({active,children})=>active?children:null,useAccountQuery:()=>({data:{items,page:1,pageSize:100,pageCount:1,total:items.length}}),
 });
 const render=()=>view.render(screen.default);
 const sessions=find(render(),'BusinessTrackingSessions');
 sessions.props.onCreate();
 assert.deepEqual(view.calls.at(-1).href.params,{workspace:workspaceId,search:'northstar'});
 sessions.props.onOpen(id);
 assert.deepEqual(view.calls.at(-1).href.params,{id,workspace:workspaceId});
 items.length=0;
 assert.equal(find(render(),'AppLink').props.href,nativePartnersHref('connections','',workspaceId));
 workspace.permissions.team=false;
 workspace.permissions.capacity=true;
 assert.equal(find(render(),'AppLink').props.href,nativePartnersHref('connections','',workspaceId));
 workspace.permissions.capacity=false;
 assert.equal(find(render(),'AppLink').props.href,'/business-tracking');
 workspace.permissions.tracking=false;
 assert.equal(find(render(),'AppLink').props.href,'/workspaces');
});

test('native Tracking stack tasks isolate creation and exact scoped record selection',()=>{
 const id='11111111-1111-4111-8111-111111111111',workspaceId='22222222-2222-4222-8222-222222222222';
 const workspace={id:workspaceId,permissions:{tracking:true,team:true},membershipRevision:2};
 const view=runtime({session:provider({role:'CUSTOMER',selectedBusinessWorkspace:workspace}),params:{workspace:workspaceId}});
 const screen=view.compile('../src/screens/business-tracking.tsx',{trackingSessionId,CreateTrackingSession:'CreateTrackingSession',TrackingSessionManager:'TrackingSessionManager'});
 let task=view.render(screen.BusinessTrackingTask);
 assert.equal(find(task,'CreateTrackingSession').props.workspaceId,workspaceId);
 find(task,'CreateTrackingSession').props.onCheckSaved();
 assert.deepEqual(view.calls,[{method:'replace',href:'/business-tracking'}]);
 assert.equal(find(task,'TrackingSessionManager'),undefined);
 view.params.id=id;task=view.render(screen.BusinessTrackingTask);
 assert.equal(find(task,'CreateTrackingSession'),undefined);
 assert.equal(find(task,'TrackingSessionManager').props.sessionId,id);
 assert.equal(find(task,'TrackingSessionManager').props.workspaceId,workspaceId);
 Object.assign(view.params,{vehicleId:id,dispatchGroup:workspaceId});
 assert.equal(find(view.render(screen.BusinessTrackingTask),'Redirect').props.href,'/link-unavailable');
 workspace.permissions.capacity=true;
 const linked=find(view.render(screen.BusinessTrackingTask),'TrackingSessionManager');
 assert.deepEqual(linked.props.dispatchOrigin,{vehicleId:id,dispatchGroup:workspaceId});
 assert.equal(linked.props.initialVehicleId,undefined);
 delete view.params.dispatchGroup;delete view.params.vehicleId;
 view.params.workspace=id;
 assert.equal(find(view.render(screen.BusinessTrackingTask),'Redirect').props.href,'/link-unavailable');
 view.params.workspace=workspaceId;delete view.params.id;workspace.permissions.team=false;
 assert.equal(find(view.render(screen.BusinessTrackingTask),'Redirect').props.href,'/business-tracking');
});

test('a focused shipment partner write holds parent navigation until its authoritative reload settles',async()=>{
 const view=runtime(),busy=[];let resolveWrite,resolveReload;const pending=new Promise(resolve=>{resolveWrite=resolve;}),reloading=new Promise(resolve=>{resolveReload=resolve;});
 view.account.request=async(path,body)=>{assert.equal(path,'/api/tracking/sessions/partner');assert.deepEqual(body,{shipmentId:truck,email:'owner@example.test'});return pending;};
 const {TrackingPartnerForm}=view.compile('../src/components/tracking-partner-form.tsx');const render=()=>view.render(TrackingPartnerForm,{shipmentId:truck,reload:()=>reloading,onBusyChange:value=>busy.push(value)});
 let tree=render();find(tree,'Field').props.onChangeText(' owner@example.test ');tree=render();find(tree,'Button').props.onPress();find(tree,'Button').props.onPress();await settle();assert.deepEqual(busy,[true]);
 resolveWrite({ok:true,data:true});await settle();assert.deepEqual(busy,[true]);resolveReload();await settle();tree=render();assert.deepEqual(busy,[true,false]);assert.ok(find(tree,'Copy',node=>node.props.message==='Partner added'));
});

test('native signup email reset preserves the selected audience and avoids another code request',async()=>{
 for(const [params,business] of [[{setup:'business'},true],[{},false]]){
  const view=runtime({session:null,params,path:'/signup'}),screen=view.compile('../src/screens/account.tsx').AuthEntry;let requested=0;
  view.account.requestCode=async()=>{requested++;return 'synthetic-handoff';};const props={mode:'SIGNUP'},draw=()=>view.render(screen,props);
  let tree=draw();const selected=()=>find(draw(),'Pressable',n=>n.props.accessibilityRole==='radio'&&n.props.accessibilityLabel==='Plan freight with your transporters');assert.equal(selected().props.accessibilityState.checked,business);
  find(tree,'Field',n=>n.props.message==='Email').props.onChangeText('synthetic@example.test');tree=draw();await find(tree,'Button',n=>n.props.label==='Send code').props.onPress();await settle();tree=draw();assert.ok(find(tree,'Field',n=>n.props.message==='Sign-in code'));assert.ok(find(tree,'Title',n=>n.props.message==='Enter your code'));assert.ok(find(tree,'Copy',n=>n.props.message==='Codes expire after ten minutes and can be used once.'));assert.equal(find(tree,'Title',n=>n.props.message==='Create an account'),undefined);
  find(tree,'Button',n=>n.props.message==='Use another email or resend').props.onPress();tree=draw();assert.equal(find(tree,'Field',n=>n.props.message==='Sign-in code'),undefined);assert.equal(find(tree,'Field',n=>n.props.message==='Email').props.value,'synthetic@example.test');assert.equal(selected().props.accessibilityState.checked,business);assert.equal(requested,1);assert.deepEqual(view.calls,[]);
 }
});

test('fleet links request the intended roster or single driver after checking the account',async()=>{
 const {customerFleetRoster,customerFleetSelection}=await import('../src/navigation/customer-app-link.ts');
 for(const [params,expected] of [
  [{view:'drivers'},'view=drivers&driverPage=1'],
  [{view:'drivers',driver:truck},'view=driver&id='+truck],
  [{view:'devices'},'view=devices'],
 ]){
  const view=runtime({params}),paths=[];
  const screen=view.compile('../src/screens/fleet.tsx',{
   customerFleetRoster,customerFleetSelection,fleetRosterFilters,fleetVehicleMatches,FleetDevices:'FleetDevices',
   useAccountQuery(path){paths.push(path);return {data:null,loading:true};},
  }).default;
  view.render(screen);
  assert.deepEqual(paths,['/api/mobile/fleet?'+expected]);
 }
 const denied=provider({canManageFleet:false,role:'DRIVER',ownsProviderAccount:false});
 assert.equal(customerAppLinkDestination(denied,'/fleet?view=drivers&driver='+truck),'/link-unavailable');
});

test('new support link opens a blank form, keeps history context and respects an existing chat',()=>{
 const openChat={id:truck,category:'ACCOUNT',status:'OPEN',preview:'Question',updatedAt:'2026-12-06T12:00:00Z'};
 for(const open of [null,openChat]){
  const view=runtime({params:{new:'1',page:'2'}}),paths=[];
  const screen=view.compile('../src/screens/support.tsx',{
   supportTrackingContextInput:{safeParse:()=>({success:true,data:{}})},useForegroundRefresh(){},formatDeviceDate:value=>value,supportTopic:value=>value,supportTopics:[],Link:'Link',
   useAccountQuery(path){paths.push(path);return {data:{history:[],open,page:2,pageCount:2}};},
  }).default;
  const tree=view.render(screen);
  assert.equal(paths[0],'/api/mobile/support?page=2');
  const send=find(tree,'Button',node=>node.props.message==='Send to support');
  if(open){
   assert.equal(send,undefined);
   assert.equal(find(tree,'Link').props.href.params.id,open.id);
  }else{
   assert.equal(send.props.disabled,true);
   find(tree,'Button',node=>node.props.message==='Cancel').props.onPress();
   assert.ok(find(view.render(screen),'Title',node=>node.props.message==='Past chats'));
   assert.equal(paths.at(-1),paths[0]);
  }
 }
});

test('native known accounts show only the available identity and reviewed documents',async()=>{
 const {businessDocumentLabel,businessDocumentState,parseBusinessDirectoryPage}=await import('../../../src/lib/business-directory/client-contract.js');
 const identity={id:truck,name:'Pine Logistics',handle:'pine-logistics',kind:'BROKER',example:false};
 const published={...identity,city:'Main town',managerName:'Mimi',documents:[
  {type:'BUSINESS_LICENSE',verified:true},{type:'IDENTITY',verified:false},{type:'BUSINESS_ADDRESS',verified:false},
 ].map(row=>({...row,expired:false,reviewedAt:null,expiresOn:null}))};
 const view=runtime(),paths=[];
 let item=published,focus;
 view.account.request=async path=>{paths.push(path);return {items:[item],total:1,page:1,pageCount:1,pageSize:12};};
 const {BusinessDirectory}=view.compile('../src/components/business-directory.tsx',{
  useFocusEffect(callback){focus=callback;},setTimeout(callback){callback();return 1;},clearTimeout(){},
  parseBusinessDirectoryPage,businessDocumentLabel,businessDocumentState,ExampleBadge:'ExampleBadge',
 });
 const render=()=>view.render(BusinessDirectory);
 const labels=tree=>nodes(tree).filter(node=>node.type==='Text'||node.type==='Copy').map(node=>node.props.children.join(''));
 assert.equal(find(render(),'Field').props.placeholder,'Name or @username');
 const leave=focus();await settle();
 let tree=render();
 const resultLink=find(tree,'Pressable',node=>node.props.accessibilityRole==='link');
 resultLink.props.onPress();
 assert.equal(view.calls.at(-1).href.pathname,'/logistics-partner');
 assert.equal(view.calls.at(-1).href.params.handle,'pine-logistics');
 const summary=['Pine Logistics','@pine-logistics','Main town','Reviewed documents · 1'];
 assert.deepEqual(labels(tree),summary);
 const checks=tree=>find(tree,'Pressable',node=>node.props.accessibilityRole==='button');
 assert.equal(checks(tree).props.accessibilityState.expanded,false);
 checks(tree).props.onPress();
 tree=render();
 assert.equal(checks(tree).props.accessibilityState.expanded,true);
 assert.deepEqual(labels(tree),[...summary,'Account manager · Mimi','Business license','Loadgistic reviewed']);
 checks(tree).props.onPress();
 tree=render();assert.deepEqual(labels(tree),summary);
 leave();item=identity;
 find(tree,'Field').props.onChangeText('@pine-logistics');
 assert.deepEqual(labels(render()),[]);
 focus();await settle();
 assert.equal(new URL(paths.at(-1),'https://loadgistic.com').searchParams.get('q'),'@pine-logistics');
 assert.equal(new URL(paths.at(-1),'https://loadgistic.com').searchParams.get('includeBasic'),'1');
 assert.deepEqual(labels(render()),['Pine Logistics','@pine-logistics']);
 item={...identity,example:true};
 find(render(),'Field').props.onChangeText('pine');render();focus();await settle();
 assert.ok(find(render(),'ExampleBadge'));
 view.account.session.user.hideExamples=true;
 tree=render();
 assert.equal(find(tree,'ExampleBadge'),undefined);
 assert.ok(find(tree,'Copy',node=>node.props.message==='No businesses match this search.'));
});

const basicTeam={name:'Pine Logistics',handle:'pine-logistics',city:'',coverage:'',phone:null,bio:'',example:false};
const detailedTeam={...basicTeam,city:'Main town',bio:'Freight forwarding',coverage:'Western routes',phone:'+12025550100'};
const sampleTeam={...detailedTeam,example:true,phone:null};
test('native logistics pages enforce separate visitor and member result contracts',async()=>{
 const {parseLogisticsDirectoryPage:guest,parseMemberLogisticsDirectoryPage:member}=await import('../src/api/logistics-directory.ts');
 const page=item=>({items:[item],next:null});
 assert.deepEqual(guest(page(sampleTeam)),page(sampleTeam));
 for(const item of [basicTeam,detailedTeam,{...basicTeam,example:true}]){
  assert.throws(()=>guest(page(item)));
  assert.deepEqual(member(page(item)),page(item));
 }
 for(const item of [
  {...basicTeam,bio:'Private bio'},{...basicTeam,phone:detailedTeam.phone},{...basicTeam,coverage:'Private lane'},
  {...basicTeam,managerName:'Private name'},{...sampleTeam,phone:detailedTeam.phone},
 ]){
  assert.throws(()=>guest(page(item)));assert.throws(()=>member(page(item)));
 }
 assert.throws(()=>member({items:[basicTeam,basicTeam],next:null}));
});

test('native logistics provider lists and profiles request basic identities only with a signed-in viewer',async()=>{
 const api=await import('../src/api/logistics-directory.ts');
 const handle=basicTeam.handle;
 for(const [session,item] of [[null,sampleTeam],[provider(),basicTeam],[provider(),detailedTeam]]){
  const view=runtime({session,params:{handle}}),reads=[],writes=[];
  const ports={
   ...api,Link:'Link',ExampleBadge:'ExampleBadge',ExternalButton:'ExternalButton',
   usePublicQuery(path,parse,enabled,viewer){
    const url=new URL(path,'https://loadgistic.com');reads.push(url.searchParams);
    assert.equal(enabled,true);
    assert.equal(viewer?.id,session?.user.id);
    assert.equal(url.searchParams.get('structured'),'1');
    assert.equal(url.searchParams.get('includeBasic'),session?'1':null);
    assert.equal(parse,session?api.parseMemberLogisticsDirectoryPage:api.parseLogisticsDirectoryPage);
    return {data:parse({items:[item],next:null}),loading:false,error:''};
   },
   useAccountQuery(path){assert.ok(session);assert.equal(path,api.logisticsDirectoryPath+'/connection?handle='+handle);return {data:{status:null,canRequest:true},replaceConfirmed(){}};},
  };
  view.account.request=async path=>{writes.push(path);return {status:'PENDING',canRequest:false};};
  const {LogisticsDirectory}=view.compile('../src/components/logistics-directory.tsx',ports);
  const list=view.render(LogisticsDirectory,{partner:!!session,initialQuery:'@pine-logistics'});
  assert.equal(reads.at(-1).get('q'),'@pine-logistics');
  assert.deepEqual(find(list,'Link').props.href,{pathname:session?'/logistics-partner':'/logistics-provider',params:{handle}});
  assert.equal(Boolean(find(list,'ExampleBadge')),item.example);
  if(!item.city)assert.deepEqual(nodes(list).filter(node=>node.type==='Text').map(node=>node.props.children.join('')),[item.name,'@'+handle]);
  const detail=view.compile('../src/screens/logistics-provider.tsx',ports).default;
  const profile=view.render(detail);
  assert.equal(reads.at(-1).get('handle'),handle);
  assert.equal(find(profile,'Title').props.children[0],item.name);
  assert.equal(Boolean(find(profile,'WorkspaceFact')),!!item.city);
  assert.equal(Boolean(find(profile,'ExampleBadge')),item.example);
  assert.equal(find(profile,'ExternalButton')?.props.url,item.phone?'tel:'+item.phone:undefined);
  find(profile,'Button',node=>node.props.message==='Add to Network').props.onPress();await settle();
  if(session)assert.deepEqual(writes,[api.logisticsDirectoryPath+'/connection?handle='+handle]);
  else {assert.deepEqual(writes,[]);assert.equal(view.calls.at(-1).href.pathname,'/account');}
 }
});

test('native logistics details require verification and hiding them preserves the directory identity',async()=>{
 const contract=await import('../../../src/lib/logistics-public-profile/contract.ts');
 const view=runtime(),updates=[];
 let data={published:false,eligible:false,bio:'',coverage:'',phone:null,version:1};
 const {BusinessPublicProfile}=view.compile('../src/components/business-public-profile.tsx',{
  ...contract,ConfirmationButton:'ConfirmationButton',useAccountQuery:()=>({data,replaceConfirmed:value=>{data=value;}}),
 });
 const draw=()=>view.render(BusinessPublicProfile,{workspaceId:truck,name:basicTeam.name,handle:basicTeam.handle,city:detailedTeam.city,onSaved(){},onBack(){}});
 const button=message=>find(draw(),'Button',node=>node.props.message===message);
 view.account.request=async(path,command)=>{
  assert.equal(path,'/api/business-workspaces/'+truck+'/public-profile?structured=1');
  if(command){
   updates.push(command);
   const {expectedRevision,...fields}=command;
   assert.equal(expectedRevision,data.version);
   data={...data,...fields,version:expectedRevision+1};
  }
  return data;
 };
 assert.ok(find(draw(),'Copy',node=>node.props.message==='Signed-in members can find your business by name or @username.'));
 button('Edit profile').props.onPress();
 assert.equal(button('Publish details'),undefined);
 assert.ok(button('Save draft'));
 data={...data,eligible:true};
 assert.ok(find(draw(),'Copy',node=>node.props.message==='Publish your profile to share your city, services and any phone number you add.'));
 button('Publish details').props.onPress();await settle();
 assert.equal(updates.length,1);assert.equal(updates[0].phone,null);
 const hide=find(draw(),'ConfirmationButton');
 assert.equal(hide.props.message,'Hide details');
 assert.match(hide.props.detail,/business name and @username will stay visible/);
 hide.props.onConfirm();await settle();
 assert.equal(updates.length,2);assert.equal(updates[1].published,false);
 assert.ok(find(draw(),'Copy',node=>node.props.message==='Signed-in members can find your business by name or @username.'));
});

test('native logistics identity stays available when connection actions do not apply',async()=>{
 const api=await import('../src/api/logistics-directory.ts');
 for(const [session,check] of [
  [provider(),true],
  [provider({ownsProviderAccount:false,role:'DRIVER',operatingModel:'COMPANY_DRIVER'}),false],
  [provider({review:true}),false],
 ]){
  const view=runtime({session,params:{handle:basicTeam.handle}});
  let reads=0;
  const screen=view.compile('../src/screens/logistics-provider.tsx',{
   ...api,usePublicQuery:(_,parse)=>({loading:false,data:parse({items:[basicTeam],next:null})}),
   useAccountQuery(){reads++;return {data:{status:null,canRequest:false}};},
  }).default;
  const tree=view.render(screen);
  assert.equal(reads,check?1:0);
  assert.equal(find(tree,'Title').props.children[0],basicTeam.name);
  assert.equal(find(tree,'ErrorText'),undefined);
  assert.equal(find(tree,'Button'),undefined);
  assert.equal(find(tree,'WorkspaceFact'),undefined);
 }
});

test('directory matching sends canonical city and vehicle values independent of presentation labels',()=>{
 const values=logisticsDirectoryFilters({from:'catalog:origin',to:'catalog:destination',fromName:'Origin label',toName:'Destination label',vehicles:'Cargo van,Tractor + Dry Van Trailer',services:'Freight brokerage',after:'broker-one',examples:'0',q:'Cargo'});
 assert.equal(values.invalid,false);
 const criteria=logisticsLinks.directoryParams(values.selection);
 assert.deepEqual(Object.fromEntries(criteria),{from:'catalog:origin',to:'catalog:destination',vehicles:'Cargo van,Tractor + Dry Van Trailer',services:'Freight brokerage'});
 const returned=new URL(logisticsLinks.logisticsDirectoryHref('https://loadgistic.com/for-transporters/logistics-providers',values));
 assert.deepEqual(logisticsDirectoryFilters(Object.fromEntries(returned.searchParams)),values);
 assert.equal(logisticsDirectoryFilters({area:'a',to:'b',from:'c'}).invalid,true);
 assert.equal(logisticsDirectoryFilters({vehicles:['Cargo van','Pickup truck']}).invalid,true);
});

test('directory edits verify IDs and direction even when the place labels or choice order change',()=>{
 const values={published:true,bio:'',phone:null,coverage:'',...logisticsLinks.offering(),vehicles:['Cargo van','Pickup truck'],lanes:[{from:{placeRef:'a'},to:{placeRef:'b'}}]};
 const stored={...values,vehicles:['Pickup truck','Cargo van'],lanes:[{from:{placeRef:'a',label:'A'},to:{placeRef:'b',label:'B'}}]};
 assert.equal(logisticsLinks.samePublication(values,stored),true);
 assert.equal(logisticsLinks.samePublication(values,{...stored,lanes:[{from:{placeRef:'b'},to:{placeRef:'a'}}]}),false);
 assert.equal(logisticsLinks.samePublication(values,{...stored,vehicles:[]}),false);
});

test('Tracking keeps records ahead of search until requested and keeps both reference limits',()=>{
 for(const [collection,limit] of [['shipments',40],['sessions',80]]){
  const view=runtime(),calls=[];
  const {TrackingListTools}=view.compile('../src/components/tracking-list-tools.tsx');
  const props={collection,reference:'',onSearch:value=>{calls.push(value);props.reference=value;},onRefresh:()=>calls.push('reload'),onCreate:()=>calls.push('create'),busy:false};
  const render=()=>view.render(TrackingListTools,props);
  const button=label=>find(render(),'Pressable',node=>node.props.accessibilityLabel===label);
  assert.equal(find(render(),'Field'),undefined);
  find(render(),'Button').props.onPress();
  button(collection==='shipments'?'Refresh shipments':'Refresh Tracking').props.onPress();
  button('Search by your shipment reference').props.onPress();
  const field=find(render(),'Field');
  assert.equal(field.props.maxLength,limit);
  field.props.onChangeText('LGT-45');
  button('Search').props.onPress();
  assert.equal(find(render(),'Field').props.value,'LGT-45');
  button('Clear search').props.onPress();
  assert.equal(find(render(),'Field'),undefined);
  assert.deepEqual(calls,['create','reload','LGT-45','']);
 }
});

test('pending dispatch requests show city-level coverage, operation and EAT windows without leaking stop details',async()=>{
 const {dispatchOperationLabels}=await import('../../../src/lib/business-workspaces/dispatch-groups.ts');
 const {formatStopWindow}=await import('../src/api/tracking-stop-draft.ts');
 const row={id:'request',dispatchOperation:'LOCAL',cargo:'Coffee',vehicle:'Fuso',route:[
  {label:'Addis Ababa',pin:{label:'Private gate'}},{label:'Addis Ababa',instructions:'Private address'},
 ],pickupDate:'2027-01-10',deliveryDate:'2027-01-10',
 pickupWindow:{start:'07:00',end:'08:30'},deliveryWindow:{start:'12:00',end:'13:00'}};
 const view=runtime(),workflow={incoming:[row],refresh(){},busy:false};
 const {TrackingRequests}=view.compile('../src/components/connect-tracking.tsx',{
  useTrackingRequests:()=>workflow,RouteStops:'RouteStops',PartialLoadWarning:'PartialLoadWarning',requestStatusMessages:{},
  formatWeekdayDate:date=>date,formatStopWindow,dispatchOperationLabels,vehicleUseLabel,
 });
 const render=()=>view.render(TrackingRequests,{refreshInboxRef:{current:null}});
 const text=tree=>nodes(tree).filter(n=>n.type==='Copy').flatMap(n=>n.props.children).join(' ');
 const sameDay=render(),schedule=text(sameDay);
 assert.deepEqual(find(sameDay,'RouteStops').props.stops,['Addis Ababa']);
 assert.doesNotMatch(schedule,/Private/);
 assert.equal(schedule.split('2027-01-10').length,2);
 assert.match(schedule,/Local delivery · Coffee · Fuso/);
 assert.match(schedule,/Pickup · 7:00 AM – 8:30 AM EAT/);
 assert.match(schedule,/Delivery · 12:00 PM – 1:00 PM EAT/);
 for(const [mode,label,condition] of [
   ['EXCLUSIVE','Exclusive use','No unrelated cargo on this trip.'],
   ['SHARED','Shared space','Can travel with other customers’ goods.']
 ]){
  row.vehicleUse=mode;
  const disclosure=render();
  assert.ok(text(disclosure).replace(/\s+/g,' ').includes('Vehicle use · '+label));
  assert.ok(find(disclosure,'Copy',node=>node.props.message===condition));
  assert.doesNotMatch(text(disclosure),/Local delivery|Private/);
 }
 delete row.vehicleUse;
 row.deliveryDate='2027-01-11';delete row.deliveryWindow;
 const overnight=text(render());
 assert.match(overnight,/Pickup · 2027-01-10 · 7:00 AM – 8:30 AM EAT/);
 assert.match(overnight,/Delivery · 2027-01-11/);
 assert.equal(overnight.split(' EAT').length,2);
 row.pickupDate='';
 const unscheduled=text(render());
 assert.match(unscheduled,/Pickup · Date not set · 7:00 AM – 8:30 AM EAT/);
 assert.match(unscheduled,/Delivery · 2027-01-11/);
 assert.equal(unscheduled.split('2027-01-11').length,2);
 row.acceptancePaused=true;
 for(const proposed of [undefined,{agreementText:'Proposed private GPS terms'}]){
  row.continuityTerms={proposed};
  const paused=render();
  assert.ok(find(paused,'Copy',node=>node.props.message==='This vehicle can’t accept the request. Check the shipment with your partner.'));
  assert.ok(find(paused,'Button',node=>node.props.message==='Decline tracking request'));
  assert.equal(find(paused,'Button',node=>/accept tracking request|status only|approximate location/i.test(node.props.message||'')),undefined);
  assert.equal(find(paused,'Title',node=>node.props.message==='Proposed GPS reporting terms'),undefined);
 }
});

test('the compact transporter inbox preserves requests, failures and the link after accepting',()=>{
 const view=runtime(),workflow={incoming:[],refresh(){},busy:false};
 const {TrackingRequests}=view.compile('../src/components/connect-tracking.tsx',{
  useTrackingRequests:()=>workflow,RouteStops:'RouteStops',PartialLoadWarning:'PartialLoadWarning',requestStatusMessages:{},AppLink:'AppLink',formatWeekdayDate:()=>null,
 });
 const render=()=>view.render(TrackingRequests,{refreshInboxRef:{current:null}});
 assert.equal(find(render(),'Card'),undefined);
 workflow.error='Try again';
 assert.equal(find(render(),'ErrorText').props.message,'Try again');
 workflow.error='';
 workflow.incoming=[{id:'request',route:[]}];
 assert.ok(find(render(),'Button',node=>node.props.message==='Accept tracking request'));
 workflow.incoming=[];
 workflow.shipment='shipment';
 assert.equal(find(render(),'AppLink').props.href.params.id,'shipment');
});

test('Share vehicles keeps the selected business through vehicle selection and clears it on a new task',()=>{
 const view=runtime();
 const screen=view.compile('../src/screens/network.tsx',{
  WorkspaceTaskHeader:'WorkspaceTaskHeader',WorkspaceAction:'WorkspaceAction',AccountDirectoryNative:'AccountDirectoryNative',AccountVehicleSharing:'AccountVehicleSharing',BusinessCapacitySharing:'BusinessCapacitySharing',LogisticsPartnerDirectory:'LogisticsPartnerDirectory',WorkspaceTaskPane:({active,children})=>active?children:null,
  canonicalVehicleNumber:value=>value,useFocusEffect(){},
  useAccountQuery:()=>({data:{vehicles:[{id:truck,label:'Vehicle A',sharingMode:'PRIVATE'},{id:'other',label:'Vehicle B',sharingMode:'PRIVATE'}]},refresh(){}})
 }).default;
 let tree=view.render(screen);
 find(tree,'AccountDirectoryNative').props.onShareVehicles({id:'chosen',name:'Chosen team'});
 tree=view.render(screen);
 assert.equal(find(tree,'WorkspaceTabs').props.value,'SHARED');
 find(tree,'WorkspaceAction',node=>node.props.label==='Vehicle A').props.onPress();
 tree=view.render(screen);
 assert.equal(find(tree,'AccountVehicleSharing').props.targetConnectionId,'chosen');
 find(tree,'WorkspaceTaskHeader').props.onBack();
 find(view.render(screen),'WorkspaceTabs').props.onChange('CONNECTIONS');
 find(view.render(screen),'WorkspaceTabs').props.onChange('SHARED');
 find(view.render(screen),'WorkspaceAction',node=>node.props.label==='Vehicle B').props.onPress();
 assert.equal(find(view.render(screen),'AccountVehicleSharing').props.targetConnectionId,undefined);
});

test('native Tracking opens an assignment only with a selected team dispatch grant',()=>{
 const id='11111111-1111-4111-8111-111111111111',workspaceId='22222222-2222-4222-8222-222222222222';
 const workspace={id:workspaceId,permissions:{tracking:true,team:false,capacity:true},membershipRevision:2,membershipRole:'STAFF'};
 const view=runtime({session:provider({role:'CUSTOMER',selectedBusinessWorkspace:workspace}),params:{workspace:workspaceId}});
 let granted=false;
 const screen=view.compile('../src/screens/business-tracking.tsx',{trackingSessionId,CreateTrackingSession:'CreateTrackingSession',TrackingSessionManager:'TrackingSessionManager',
  useDispatchPermission:team=>({allowed:team?.id===workspace.id&&granted})});
 assert.equal(find(view.render(screen.BusinessTrackingTask),'Redirect').props.href,'/business-tracking');
 granted=true;
 assert.equal(find(view.render(screen.BusinessTrackingTask),'CreateTrackingSession').props.workspaceId,workspaceId);
 granted=false;
 view.params.id=id;
 assert.equal(find(view.render(screen.BusinessTrackingTask),'TrackingSessionManager').props.sessionId,id);
});

test('immediate dispatch access does not offer an unrelated save until team edits are pending',()=>{
 const view=runtime();
 const {MemberForm}=view.compile('../src/screens/business-account.tsx',{Choices:'Choices'},'\nexport {MemberForm};');
 const member={userId:truck,revision:3,firstName:'Dispatch assistant',role:'STAFF',capacity:true,tracking:true,active:true};
 const data={workspace:{id:'team',permissions:{team:true,owner:true}},members:[member]};
 const render=()=>view.render(MemberForm,{member,data,onChanged:async()=>true,onCancel(){}});
 const save=tree=>find(tree,'Button',button=>button.props.message==='Save changes');
 let tree=render();
 assert.equal(find(tree,'StaffDispatchAccess').props.disabled,false);
 assert.equal(save(tree),undefined);
 find(tree,'Switch',node=>node.props.accessibilityLabel==='View shared capacity').props.onValueChange(false);
 tree=render();
 assert.ok(save(tree));
 assert.equal(find(tree,'StaffDispatchAccess').props.disabled,true);
 find(tree,'Switch',node=>node.props.accessibilityLabel==='View shared capacity').props.onValueChange(true);
 tree=render();
 assert.equal(save(tree),undefined);
 assert.equal(find(tree,'StaffDispatchAccess').props.disabled,false);
});

test('placing a shipment pin replaces the map instruction with one privacy notice',()=>{
 const view=runtime();
 const {StopEditor}=view.compile('../src/components/tracking-stop-field.tsx',{
  z,savedTrackingStop,readStopPin,MapFilterSheet:'MapFilterSheet',PlacePicker:'PlacePicker',TrackingStopMap:'TrackingStopMap'
 },'\nexport {StopEditor};');
 const render=()=>view.render(StopEditor,{workspaceId:truck,kind:'PICKUP',message:'Pickup city',
  value:{placeRef:'addis',label:'Addis Ababa',coordinate:[38.76,9.01]}});
 const placement='Tap the map to place the pin.',privacy='Customers see the city only.';
 const count=(tree,message)=>nodes(tree).filter(node=>node.type==='Copy'&&node.props.message===message).length;
 const action=(tree,message)=>find(tree,'Button',node=>node.props.message===message).props.onPress();
 action(render(),'Drop a pin');
 let tree=render();
 assert.equal(count(tree,placement),1);
 find(tree,'TrackingStopMap').props.onPick([38.75,9.02]);
 tree=render();
 assert.equal(count(tree,placement),0);
 assert.equal(count(tree,privacy),1);
 action(tree,'Remove pin');
 tree=render();
 assert.equal(count(tree,privacy),1);
 assert.equal(find(tree,'TrackingStopMap'),undefined);
});

test('a prefilled pin uses its exact catalog ID, ignores stale lookups and can retry a bad response',async()=>{
 const view=runtime(),calls=[];
 let cleanup,dependencies;
 const {PinEditor}=view.compile('../src/components/tracking-stop-field.tsx',{
  z,savedTrackingStop,readStopPin,TrackingStopMap:'TrackingStopMap',
  useEffect(effect,deps){
   if(!dependencies||deps.some((value,index)=>value!==dependencies[index])){
    cleanup?.();dependencies=deps;cleanup=effect();
   }
  },
  apiRequest:(path,{signal})=>new Promise(resolve=>calls.push({path,resolve,signal}))
 },'\nexport {PinEditor};');
 const render=(placeRef,coordinate)=>view.render(PinEditor,{kind:'DELIVERY',draft:{label:'Same name',placeRef,coordinate}});
 render('city:1');
 assert.equal(calls[0].path,'/api/mobile/places?placeRef=city%3A1');
 render('town:2');
 assert.equal(calls[0].signal.aborted,true);
 calls[1].resolve({results:[{placeRef:'city:1',coordinate:[38,9]},{placeRef:'town:2',coordinate:['bad',9]}]});
 calls[0].resolve({results:[{placeRef:'city:1',coordinate:[38,9]}]});
 await settle();
 const unavailable=render('town:2');
 assert.equal(find(unavailable,'TrackingStopMap'),undefined);
 find(unavailable,'Button',node=>node.props.message==='Map unavailable. Try again.').props.onPress();
 render('town:2');
 assert.equal(calls[2].path,'/api/mobile/places?placeRef=town%3A2');
 calls[2].resolve({results:[{placeRef:'city:1',coordinate:[38,9]},{placeRef:'town:2',coordinate:[39,8]}]});
 await settle();
 assert.deepEqual(find(render('town:2'),'TrackingStopMap').props.center,[39,8]);
 assert.deepEqual(find(render('other',[39,7]),'TrackingStopMap').props.center,[39,7]);
 assert.equal(calls.length,3);
});

test('guest assignment checks the selected partner and use before sign-in, never a real vehicle',()=>{
 const view=runtime({session:null,path:'/'});
 const {DispatchAssignmentPreview}=view.compile('../src/components/dispatch-assignment-preview.tsx',{
  TransporterPreviewSheet:'Sheet',RouteStops:'RouteStops',Choices:'Choices',DispatchGlance:'DispatchGlance',previewAssignmentCheck,availableSpacePercent,TrackingStopMap:'StopMap',previewStopChoices,
  useTripTimeReached:value=>value==='expired',
 });
 const truck={id:'report',provider:'Transporter',truck:'Cargo van',currentVisible:true,accountIsDemo:true,
  currentPoints:[{label:'Batu',latitude:7.93,longitude:38.72},{label:'Hawassa',latitude:7.1,longitude:38.48}],status:'PARTIAL',availablePercent:40,availablePercentReportedAt:'today'};
 let closes=0;
 const draw=(group,change={})=>view.render(DispatchAssignmentPreview,{truck:{...truck,...change},group,close:()=>closes++});
 assert.equal(draw('express',{accountIsDemo:false}),null);
 const original=draw('express');
 assert.deepEqual(find(original,'RouteStops').props.stops,['Batu','Hawassa']);
 const options=tree=>find(tree,'Choices',node=>node.props.options.some(item=>item.id==='ASK'));
 assert.equal(options(original),undefined);
 assert.equal(options(draw('freight')).props.value,'ASK');
 const dropOff=find(original,'Choices');
 assert.deepEqual(dropOff.props.options.map(option=>option.label),['Drop a pin','Market entrance','Customer reception']);
 dropOff.props.onChange('pin');
 const pin=()=>find(draw('express'),'StopMap');
 assert.deepEqual(pin().props.center,[38.48,7.1]);
 assert.equal(pin().props.point,null);
 pin().props.onPick([38.49,7.12]);
 assert.deepEqual(pin().props.point,[38.49,7.12]);
 const localPin=()=>find(draw('express',{localArea:{label:'Batu',until:'later',lat:7.93,lng:38.72,km:10}}),'StopMap');
 assert.deepEqual(localPin().props.center,[38.72,7.93]);
 assert.equal(localPin().props.point,null);
 assert.equal(find(draw('express',{currentVisible:false}),'StopMap'),undefined);
 assert.equal(find(draw('express',{localArea:{label:'Batu',until:'expired',lat:7.93,lng:38.72,km:10}}),'StopMap'),undefined);
 dropOff.props.onChange('Customer reception');
 assert.equal(pin(),undefined);
 assert.equal(find(draw('express'),'Choices').props.value,'Customer reception');
 const depot=find(draw('depot'),'Choices');
 assert.deepEqual(depot.props.options.map(option=>option.label),['Main depot','Consolidation point']);
 depot.props.onChange('Consolidation point');
 assert.ok(find(draw('depot'),'Text',node=>node.props.children.includes('Handover')&&node.props.children.includes('Hawassa')));
 assert.equal(find(draw('depot'),'StopMap'),undefined);
 assert.equal(find(draw('depot',{currentVisible:false}),'Text',node=>node.props.children.includes('Handover')),undefined);
 assert.equal(find(original,'DispatchGlance').props.exampleGroup,'express');
 const hint=tree=>find(tree,'Text',node=>node.props.accessibilityLiveRegion==='polite').props.children[0];
 assert.equal(hint(original),'Confirm parcel size and weight with the driver.');
 find(original,'Pressable').props.onPress();
 assert.equal(options(draw('express')).props.value,'ASK');
 options(draw('express')).props.onChange('SHARED');
 const sharing=draw('express');
 assert.equal(options(sharing),undefined);
 find(sharing,'Pressable').props.onPress();
 assert.equal(options(draw('express')).props.value,'SHARED');
 assert.equal(hint(draw('depot')),'Check the depot, handover time and next leg.');
 options(draw('express')).props.onChange('EXCLUSIVE');
 const exclusive=draw('express');
 assert.equal(hint(exclusive),'Confirm full-load availability before assigning.');
 assert.equal(find(draw('depot',{currentVisible:false}),'RouteStops'),undefined);
 const local=until=>find(draw('express',{localArea:{label:'Batu',until,km:10}}),'Text',node=>node.props.children.includes('Batu'));
 assert.ok(local('available'));
 assert.equal(local('expired'),undefined);
 assert.deepEqual(view.calls,[]);
 find(exclusive,'Button',node=>node.props.message==='Sign in to send request').props.onPress();
 assert.equal(closes,1);
 assert.deepEqual(view.calls,[{method:'push',href:'/account?from=capacity'}]);
});

test('guest dedicated vehicles reads only that partner, aborts on close and hands sign-in no fixture data',async()=>{
 const view=runtime({session:null,path:'/'});
 const partner={name:'Wabe',handle:'wabe',vehicleCount:2};
 const first={id:'one',handle:partner.handle,truck:'Cargo van',driver:'Abebe',accountIsDemo:true};
 const rows=[first,{...first,id:'two',truck:'Pickup'},{...first,id:'third',handle:'roster'},{...first,id:'fourth',accountIsDemo:false}];
 const reads=[];let effect,closeCount=0;
 const {PartnerReservationPreview}=view.compile('../src/components/partner-reservation-preview.tsx',{
  TransporterPreviewSheet:'Sheet',Choices:'Choices',apiOrigin:'http://127.0.0.1:3100',
  useEffect:fn=>{effect=fn;},
  loadCapacity:async(_base,_query,signal,update,_fetch,filters)=>{reads.push({signal,filters});update(rows);},
 });
 const draw=()=>view.render(PartnerReservationPreview,{partner,close:()=>closeCount++});
 assert.ok(find(draw(),'LoadingSkeleton'));
 const cleanup=effect();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(reads.length,1);
 assert.deepEqual(reads[0].filters,{provider:'wabe'});
 const form=draw();
 assert.equal(find(form,'Choices').props.value,'7');
 find(form,'WorkspaceAction').props.onPress();
 const vehicles=find(draw(),'Choices');
 assert.deepEqual(vehicles.props.options.map(option=>option.id),['one','two']);
 vehicles.props.onChange('two');
 assert.equal(find(draw(),'WorkspaceAction').props.label,'Pickup');
 find(draw(),'Choices').props.onChange('30');
 assert.equal(find(draw(),'Choices').props.value,'30');
 assert.deepEqual(view.calls,[]);
 find(draw(),'Button',node=>node.props.message==='Sign in to send request').props.onPress();
 assert.equal(closeCount,1);
 assert.deepEqual(view.calls,[{method:'push',href:withNetworkReturn('/account?from=capacity','/?view=private&partners=connections')}]);
 cleanup();
 assert.equal(reads[0].signal.aborted,true);
});

test('example dispatch groups switch on explicit selection and never invoke membership management',()=>{
 const guest=runtime({session:null,path:'/'}),changes=[];
 const {ExampleDispatchGroups}=guest.compile('../src/components/example-dispatch-groups.tsx',{
  exampleDispatchGroups,exampleWorkflowDescriptions,MapFilterSheet:'Sheet',requestAnimationFrame:fn=>fn(),
 });
 const render=()=>guest.render(ExampleDispatchGroups,{value:'express',onSelect:group=>changes.push(group)});
 const open=()=>find(render(),'Pressable',node=>node.props.accessibilityLabel==='Dispatch groups').props.onPress();
 open();
 const sheet=find(render(),'Sheet');
 const radios=nodes(sheet).filter(node=>node.props.accessibilityRole==='radio');
 assert.deepEqual(radios.map(node=>node.props.accessibilityLabel),['All vehicles','Express parcels','Direct freight','Depot transfers']);
 assert.deepEqual(radios.map(node=>node.props.accessibilityState.checked),[false,true,false,false]);
 for(const [index,row] of exampleDispatchGroups.entries()){
  const message=exampleWorkflowDescriptions[row.id];
  assert.equal(radios[index].props.accessibilityHint,message||undefined);
  if(message)assert.ok(find(radios[index],'Text',node=>node.props.children.includes(message)));
 }
 assert.match(exampleWorkflowDescriptions.express,/pickup.*delivery/);
 assert.match(exampleWorkflowDescriptions.depot,/handover/);
 radios[1].props.onPress();
 assert.equal(find(render(),'Sheet'),undefined);
 assert.deepEqual(changes,[]);
 open();
 find(render(),'Pressable',node=>node.props.accessibilityLabel==='Depot transfers').props.onPress();
 assert.deepEqual(changes,['depot']);
 assert.deepEqual(guest.calls,[]);
});

test('dispatch group management respects scoped responses and cannot expose team controls to read-only staff',async()=>{
 const preview=runtime({session:provider({role:'CUSTOMER'})}),events=[];
 const workspaceId='11111111-1111-4111-8111-111111111111';
 const item={id:'11111111-1111-4111-8111-111111111112',vehicleNumber:'LG-VEH-F04',label:'Cargo van',transporterName:'Local Fleet'};
 const group={id:'11111111-1111-4111-8111-111111111113',name:'City group',vehicleIds:[item.id],revision:2};
 const state={groups:[group],vehicles:[item],workspaceId,canManage:false,hasMore:false};
 const query={data:{ok:true,data:state},replaceConfirmed(){}};
 const {DispatchGroups}=preview.compile('../src/components/dispatch-groups.tsx',{...groupContract,MapFilterSheet:'Sheet',FlatList:'FlatList',useAccountQuery:path=>{
  assert.equal(path,'/api/business-workspaces/'+workspaceId+'/dispatch-groups?page=1');return query;
 }});
 const draw=()=>preview.render(DispatchGroups,{workspaceId,selectedId:'',onBack(){},onSelect:value=>events.push(value)});
 const create=()=>find(draw(),'Button',node=>node.props.message==='New group');
 const edit=()=>find(draw(),'Pressable',node=>node.props.accessibilityLabel==='Edit group · City group');
 assert.equal(create(),undefined);assert.equal(edit(),undefined);
 find(draw(),'Pressable',node=>node.props.accessibilityRole==='radio'&&!node.props.accessibilityState.checked).props.onPress();
 assert.deepEqual(events,[group]);
 state.canManage=true;
 state.workspaceId='11111111-1111-4111-8111-111111111119';
 assert.equal(create(),undefined);assert.equal(edit(),undefined);assert.ok(find(draw(),'ErrorText'));
 state.workspaceId=workspaceId;
 assert.ok(create());edit().props.onPress();
 const roster=find(draw(),'FlatList');
 assert.equal(roster.props.renderItem({item}).props.accessibilityState.checked,true);
 state.canManage=false;
 assert.equal(find(draw(),'FlatList'),undefined);assert.ok(find(draw(),'ErrorText'));
});

test('dispatch groups preserve defaults and existing guidance on ordinary name and vehicle saves',async()=>{
 const workspaceId='11111111-1111-4111-8111-111111111111';
 const item={id:'11111111-1111-4111-8111-111111111112',vehicleNumber:'LG-VEH-F04',label:'Cargo van',transporterName:'Local Fleet'};
 const group={id:'11111111-1111-4111-8111-111111111113',name:'City group',vehicleIds:[item.id],revision:2,operation:'TERMINAL'};
 const state={groups:[group],vehicles:[item],workspaceId,canManage:true,hasMore:false};
 for(const create of [true,false]){
  const preview=runtime({session:provider({role:'CUSTOMER'})}),writes=[];
  preview.account.request=async(path,body)=>{writes.push(body);return {ok:true,data:state};};
  const query={data:{ok:true,data:state},replaceConfirmed(){}};
  const {DispatchGroups}=preview.compile('../src/components/dispatch-groups.tsx',{
   ...groupContract,MapFilterSheet:'Sheet',FlatList:'FlatList',useAccountQuery:()=>query,
  });
  const draw=()=>preview.render(DispatchGroups,{workspaceId,selectedId:'',onBack(){},onSelect(){}});
  const button=(view,label)=>find(view,'Button',node=>node.props.message===label);
  const press=(view,label)=>find(view,'Pressable',node=>node.props.accessibilityLabel===label).props.onPress();
  const head=()=>find(draw(),'FlatList').props.ListHeaderComponent;
  if(create){
   button(draw(),'New group').props.onPress();
   find(head(),'Field').props.onChangeText('Courier');
   find(draw(),'FlatList').props.renderItem({item}).props.onPress();
  }else{
   press(draw(),'Edit group · City group');
   button(head(),'Group settings').props.onPress();
   assert.equal(button(draw(),'Save changes').props.disabled,true);
  }
  assert.equal(find(create?head():draw(),'Pressable',node=>node.props.accessibilityLabel?.startsWith('Shipment type')),undefined);
  const guidance=find(create?head():draw(),'Pressable',node=>node.props.accessibilityLabel==='Dispatch guidance');
  assert.equal(guidance.props.accessibilityValue.text,create?'Direct freight':'Depot transfers');
  if(!create)find(draw(),'Field').props.onChangeText('Courier');
  const save=button(draw(),create?'Create group':'Save changes');
  assert.equal(save.props.disabled,false);
  save.props.onPress();await Promise.resolve();
  assert.deepEqual(writes,[create?{action:'CREATE',name:'Courier',vehicleIds:[item.id]}:
   {action:'RENAME',name:'Courier',groupId:group.id,revision:group.revision}]);
 }
});

test('dispatch guidance can be chosen on create and explicitly reset to general without renaming or mutating membership',async()=>{
 const workspaceId='11111111-1111-4111-8111-111111111111';
 const group={id:'11111111-1111-4111-8111-111111111113',name:'City group',vehicleIds:[],revision:2,operation:'LOCAL'};
 const state={groups:[group],vehicles:[],workspaceId,canManage:true,hasMore:false};
 for(const create of [true,false]){
  const preview=runtime({session:provider({role:'CUSTOMER'})}),writes=[];
  preview.account.request=async(path,body)=>{writes.push(body);return {ok:true,data:state};};
  const query={data:{ok:true,data:state},replaceConfirmed(){}};
  const {DispatchGroups}=preview.compile('../src/components/dispatch-groups.tsx',{
   ...groupContract,MapFilterSheet:'Sheet',FlatList:'FlatList',useAccountQuery:()=>query,
  });
  const draw=()=>preview.render(DispatchGroups,{workspaceId,selectedId:'',onBack(){},onSelect(){}});
  const button=(view,label)=>find(view,'Button',node=>node.props.message===label);
  const control=(view,label)=>find(view,'Pressable',node=>node.props.accessibilityLabel===label);
  const head=()=>find(draw(),'FlatList').props.ListHeaderComponent;
  if(create){
   button(draw(),'New group').props.onPress();
   find(head(),'Field').props.onChangeText('Rift Valley');
  }else{
   control(draw(),'Edit group · City group').props.onPress();
   button(head(),'Group settings').props.onPress();
  }
  const picker=()=>control(create?head():draw(),'Dispatch guidance');
  picker().props.onPress();
  assert.equal(control(draw(),create?'Direct freight':'Express parcels').props.accessibilityState.checked,true);
  assert.equal(control(draw(),'Full truckload'),undefined);
  assert.equal(control(draw(),'Shared truckload'),undefined);
  find(draw(),'Sheet').props.onBack();
  assert.equal(picker().props.accessibilityValue.text,create?'Direct freight':'Express parcels');
  picker().props.onPress();
  control(draw(),create?'Depot transfers':'Direct freight').props.onPress();
  assert.equal(picker().props.accessibilityValue.text,create?'Depot transfers':'Direct freight');
  assert.deepEqual(writes,[]);
  const save=button(draw(),create?'Create group':'Save changes');
  assert.equal(save.props.disabled,false);
  save.props.onPress();await settle();
  assert.deepEqual(writes,[create?{action:'CREATE',name:'Rift Valley',vehicleIds:[],operation:'TERMINAL'}:
   {action:'RENAME',name:group.name,groupId:group.id,revision:group.revision,operation:'GENERAL'}]);
 }
});

test('the handover shortcut goes straight to the stop map without altering or duplicating the draft',()=>{
 const view=runtime();
 const {TrackingStopField}=view.compile('../src/components/tracking-stop-field.tsx',{
  z,savedTrackingStop,readStopPin,formatStopWindow:()=>'',MapFilterSheet:'MapFilterSheet',PlacePicker:'PlacePicker',
  TrackingStopMap:'TrackingStopMap',WorkspaceActionContent:'WorkspaceActionContent'
 });
 const city={placeRef:'bat',label:'Batu',coordinate:[38.72,7.93],instructions:'North gate'};
 const render=(value=city,extra={})=>view.render(TrackingStopField,{workspaceId:truck,kind:'DELIVERY',message:'Delivery city',
  value,offerHandoverPin:true,onChange:()=>assert.fail('a cancelled stop must not be saved'),...extra});
 const action=tree=>find(tree,'Pressable',node=>nodes(node).some(child=>child.type==='Text'&&child.props.children.includes('Local handover next? Pin this stop')));
 assert.equal(action(render({...city,placeRef:''})),undefined);
 assert.equal(action(render({...city,pin:{label:'Gate'}})),undefined);
 assert.equal(action(render({...city,saved:{label:'Depot'}})),undefined);
 for(const flags of [{kind:'PICKUP'},{disabled:true},{offerHandoverPin:false}])assert.equal(action(render(city,flags)),undefined);
 action(render()).props.onPress();
 const editor=render();
 assert.deepEqual(find(editor,'TrackingStopMap').props.center,city.coordinate);
 assert.equal(find(editor,'Field',node=>node.props.message==='Driver instructions (optional)').props.value,city.instructions);
 find(editor,'MapFilterSheet').props.onClose();
 assert.equal(find(render(),'TrackingStopMap'),undefined);
 assert.ok(action(render()));
});

test('vehicle group shortcuts open the existing saved depot or delivery map and keep stop drafts untouched on cancel',()=>{
 for(const [shortcut,kind,message] of [['saved','PICKUP','Choose pickup depot'],['pin','DELIVERY','Pin delivery stop']]){
  const view=runtime(),queries=[];
  const {TrackingStopField}=view.compile('../src/components/tracking-stop-field.tsx',{
   z,savedTrackingStop,readStopPin,formatStopWindow:()=>'',MapFilterSheet:'MapFilterSheet',PlacePicker:'PlacePicker',
   TrackingStopMap:'TrackingStopMap',WorkspaceActionContent:'WorkspaceActionContent',
   useAccountQuery:path=>{queries.push(path);return {data:{ok:true,data:{stops:[]}}};},
  });
  const value={placeRef:'bat',label:'Batu',coordinate:[38.72,7.93],instructions:'North gate'};
  const render=(extra={})=>view.render(TrackingStopField,{workspaceId:truck,kind,shortcut,message:kind==='PICKUP'?'Pickup city':'Delivery city',
   value,onChange:()=>assert.fail('cancelled stop must not be saved'),...extra});
  assert.equal(render({disabled:true}),null);
  assert.equal(render({value:{...value,saved:{label:'Gate'}}}),null);
  assert.equal(render({value:{...value,pin:{label:'Gate'}}}),null);
  if(shortcut==='pin'){
   const empty=()=>render({value:{placeRef:'',label:''}});
   find(empty(),'Button',node=>node.props.message===message).props.onPress();
   assert.equal(find(empty(),'TrackingStopMap'),undefined);
   find(empty(),'PlacePicker').props.onChange(value);
   assert.deepEqual(find(empty(),'TrackingStopMap').props.center,value.coordinate);
   find(empty(),'MapFilterSheet').props.onClose();
   assert.equal(find(empty(),'MapFilterSheet'),undefined);
  }
  find(render(),'Button',node=>node.props.message===message).props.onPress();
  const editor=render();
  if(shortcut==='pin'){
   assert.deepEqual(find(editor,'TrackingStopMap').props.center,value.coordinate);
   assert.equal(find(editor,'Field',node=>node.props.message==='Driver instructions (optional)').props.value,value.instructions);
   assert.deepEqual(queries,[]);
  }else{
   assert.ok(find(editor,'Copy',node=>node.props.message==='Saved stops will appear here.'));
   assert.deepEqual(queries,['/api/tracking/stops?workspaceId='+truck]);
  }
  find(editor,'MapFilterSheet').props.onClose();
  assert.equal(find(render(),'MapFilterSheet'),undefined);
 }
});

function shiftSheet(kind='team',entry={}){
 const workspaceId='20000000-0000-4000-8000-000000000001',vehicleId='20000000-0000-4000-8000-000000000002';
 const id='20000000-0000-4000-8000-000000000003',number='LG-VEH-M01';
 const at=hours=>new Date(Date.now()+hours*3600000).toISOString();
 const vehicle={vehicleId,agreementId:'20000000-0000-4000-8000-000000000004',number,transporter:'City fleet',until:at(72)};
 const row={id,batchId:workspaceId,vehicleId,number,team:'Test team',point:'Bus station',operation:'LOCAL',priority:'NORMAL',
  note:'Collect boxes',target:2,startsAt:at(19),endsAt:at(21),status:'SENT',reply:'',revision:2,canReply:kind==='driver'};
 const team=kind==='team',scope=team?{workspaceId}:{vehicleId};
 const board={vehicleId:team?null:vehicleId,workspaceId:team?workspaceId:null,canPlan:team,vehicles:team?[vehicle]:[],shifts:[row]};
 const view=runtime(),writes=[],effects=[];
 const {ShiftSheet}=view.compile('../src/components/fleet-shifts.tsx',{
  ...mobileShifts,fleetCommand,MapFilterSheet:'Sheet',Choices:'Choices',FlatList:'FlatList',formatWeekdayDate:v=>v,formatClockTime:v=>v,
  ShiftGroupPicker:'GroupPicker',ShiftVehiclePicker:'VehiclePicker',ShiftEditor:'Editor',
 },'\nexport {ShiftSheet};');
 const draw=()=>view.render(ShiftSheet,{scope,board,...entry,view:mobileShifts.liveShiftBoard(board),
  busy:false,refreshing:false,setBusy(){},close:()=>effects.push('close'),refresh:async()=>{effects.push('refresh');},
  replace:value=>effects.push(value?'replace':'deny')});
 view.account.request=async(path,body)=>{writes.push({path,body});return {ok:true,data:board};};
 const action=message=>find(draw(),'Button',node=>node.props.message===message)?.props;
 const open=()=>find(draw(),'FlatList').props.renderItem({item:row}).props.onPress();
 return {view,row,vehicle,draw,open,action,writes,effects,workspaceId,board};
}

test('selected reserved vehicle seeds its guidance and the board filters issues without broadening the scope',()=>{
 const entry=shiftSheet('team',{preselect:'20000000-0000-4000-8000-000000000002',groupId:'east',guidance:'TERMINAL'});
 const plan=find(entry.draw(),'VehiclePicker').props.draft;
 assert.equal(plan.operation,'TERMINAL');assert.deepEqual(plan.agreements,[entry.vehicle.agreementId]);
 const m=shiftSheet();
 m.board.shifts.push(...Array.from({length:8},(_,index)=>({...m.row,id:'row'+index,point:'West '+index})));
 m.row.status='ISSUE';m.row.reply='Late';
 const rows=()=>find(m.draw(),'FlatList').props.data;
 const filter=()=>find(m.draw(),'Pressable',node=>node.props.accessibilityRole==='checkbox').props.onPress();
 assert.equal(rows().length,9);
 filter();assert.deepEqual(rows(),[m.row]);
 find(m.draw(),'Field').props.onChangeText('West 3');assert.deepEqual(rows(),[]);
 filter();assert.equal(rows()[0].point,'West 3');
});

test('native planning selects reservations by group and submits the guidance without changing the vehicle report',async()=>{
 const m=shiftSheet();
 m.action('Plan shift').onPress();
 find(m.draw(),'VehiclePicker').props.groups();
 const group=find(m.draw(),'GroupPicker');
 assert.equal(group.props.workspaceId,m.workspaceId);
 group.props.choose({operation:'LOCAL'},[m.vehicle.agreementId]);
 const selector=find(m.draw(),'VehiclePicker');
 assert.equal(selector.props.draft.operation,'LOCAL');
 selector.props.next();
 const details=()=>find(m.draw(),'Editor').props;
 assert.deepEqual(details().selected,[m.vehicle]);
 details().change({point:'East gate',target:'4'});
 const submit=details().send;submit();submit();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(m.effects,['replace']);
 assert.equal(m.writes.length,1);
 const {path,body}=m.writes[0];
 assert.equal(path,'/api/fleet-shifts?workspaceId='+m.workspaceId);
 assert.deepEqual(body.agreementIds,[m.vehicle.agreementId]);
 assert.equal(body.action,'PLAN');assert.equal(body.target,4);
 assert.equal(body.operation,'LOCAL');assert.equal(body.point,'East gate');
 assert.equal(body.vehicleId,undefined);assert.equal(body.status,undefined);
});

test('shift assignments transfer only workspace, vehicle and shift identity. Cancellation confirms and uses the selected revision',async()=>{
 const m=shiftSheet();
 m.open();
 assert.equal(m.action('Send reply'),undefined);
 m.action('Assign shipment').onPress();
 assert.deepEqual(m.effects,['close']);
 assert.deepEqual(m.writes,[]);
 const href=m.view.calls.at(-1).href;
 assert.match(href,/^\/business-tracking\?/);
 assert.deepEqual(Object.fromEntries(new URLSearchParams(href.split('?')[1])),
  {workspace:m.workspaceId,vehicleId:m.row.vehicleId,vehicle:m.row.number,shiftId:m.row.id});
 const cancel=shiftSheet();
 cancel.open();
 cancel.action('Cancel shift').onPress();
 assert.equal(cancel.writes.length,0);
 assert.equal(cancel.action('Assign shipment'),undefined);
 cancel.action('Cancel shift').onPress();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(cancel.writes[0].body,{action:'CANCEL',revision:2,shiftId:cancel.row.id});
 assert.deepEqual(cancel.effects,['replace']);
});

test('fleet managers read; assigned drivers can report an issue, while stale assignments and offline replies never auto-retry',async()=>{
 for(const kind of ['manager','driver']){
  const m=shiftSheet(kind);
  m.open();
  assert.equal(m.action('Cancel shift'),undefined);
  assert.equal(m.action('Assign shipment'),undefined);
  if(kind==='manager'){assert.equal(m.action('Send reply'),undefined);continue;}
  find(m.draw(),'Choices').props.onChange('ISSUE');
  assert.equal(m.action('Send reply').disabled,true);
  find(m.draw(),'Field').props.onChangeText('Delayed at loading bay');
  find(m.draw(),'Choices').props.onChange('ISSUE');
  assert.equal(find(m.draw(),'Field').props.value,'Delayed at loading bay');
  find(m.draw(),'Choices').props.onChange('READY');
  assert.equal(find(m.draw(),'Field').props.value,'');
  find(m.draw(),'Choices').props.onChange('ISSUE');
  assert.equal(find(m.draw(),'Field').props.value,'Delayed at loading bay');
  const send=m.action('Send reply');
  assert.equal(send.disabled,false);
  send.onPress();send.onPress();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(m.writes,[{path:'/api/fleet-shifts?vehicleId='+m.vehicle.vehicleId,
   body:{action:'REPLY',shiftId:m.row.id,revision:2,status:'ISSUE',reply:'Delayed at loading bay'}}]);
 }
 const other=shiftSheet('driver');
 other.open();other.row.revision++;
 assert.equal(other.action('Send reply'),undefined);
 assert.equal(find(other.draw(),'ErrorText').props.message,'This shift changed. Refresh and try again.');
 for(const code of [409,403,503]){
  const driver=shiftSheet('driver');
  driver.open();let attempts=0;
  driver.view.account.request=async()=>{attempts++;throw new ApiError(code,'TEST','failure');};
  driver.action('Send reply').onPress();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(attempts,1);
  assert.deepEqual(driver.effects,code===403?['deny','refresh']:['refresh']);
 }
});
