import {businessTrackingListQuery,networkTrackingOrigin} from '../../../src/lib/tracking-sessions/network-origin.js';
import {nativeNetworkDestination,nativePartnersHref,withNetworkReturn} from '../src/navigation/network-return.ts';
import {customerAppLinkTask,customerAppLinkDestination,customerAppLinkHref,customerLinkUuid,customerTrackingPage} from '../src/navigation/customer-app-link.ts';
import {trackingSessionId} from '../../../src/lib/tracking-sessions/contracts.ts';
import {networkPartnersIntent} from '../../../src/lib/network-return-intent.js';
import {transporterKindLabel} from '../../../src/lib/transporter-kind.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as navigation from '../src/navigation/destinations.ts';
import * as discovery from '../src/api/discovery.ts';
import {providerHomeTab,providerHomeTabs} from '../../../src/lib/provider-workspace.js';
import {signupBenefits} from '../../../src/lib/platform-copy.js';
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
 const common={PracticeEntry:'PracticeEntry',PracticeLink:'PracticeLink',ApiError,BusinessPartners:'BusinessPartners',BusinessDocuments:'BusinessDocuments',PartnerInviteActions:'PartnerInviteActions',businessTrackingListQuery,networkTrackingOrigin,customerAppLinkTask,customerAppLinkDestination,customerLinkUuid,customerTrackingPage,supportHistoryPage,withNetworkReturn,nativeNetworkDestination,nativePartnersHref,networkPartnersIntent,React,...hooks,...hosts,...navigation,...discovery,providerHomeTab,providerHomeTabs,signupBenefits,router,require:()=>0,
  useAccount:()=>account,useFocusEffect(){},useTrackingActivityOpen(){},TrackingActivityButton:'TrackingActivityButton',useLocalSearchParams:()=>params,useGlobalSearchParams:()=>params,usePathname:()=>path,useLanguage:()=>({t:message=>message}),useAccountQuery:()=>({data:null}),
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

test('the native partner workspace separates connections, invitations and a direct connection task',()=>{
 const view=runtime();let listener;
 const {BusinessPartners}=view.compile('../src/components/business-partners.tsx',{AccountDirectoryNative:'AccountDirectoryNative',WorkspaceTaskHeader:'WorkspaceTaskHeader',
  useFocusEffect(callback){listener=undefined;callback();},BackHandler:{addEventListener(name,callback){assert.equal(name,'hardwareBackPress');listener=callback;return{remove(){listener=undefined;}};}}});
 const workspace={id:'test-workspace',name:'Test workspace',permissions:{capacity:true,team:true}};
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

test('providers and drivers find shippers and brokers from their own Manage partners workspace',()=>{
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
  assert.deepEqual(tabs().items.map(item=>item.id),['CONNECTIONS','FIND','SHARED']);
  const invites=()=>find(tree,'WorkspaceAction',node=>node.props.message==='Invitations');
  if(role==='TRANSPORTER'){
   invites().props.onPress();tree=view.render(screen);
   assert.ok(find(tree,'PartnerInviteActions'));
   assert.equal(find(tree,'WorkspaceTabs'),undefined);
   assert.equal(find(tree,'WorkspaceTaskHeader').props.hardwareBack,true);
   find(tree,'WorkspaceTaskHeader').props.onBack();tree=view.render(screen);
   assert.equal(tabs().value,'CONNECTIONS');
  }else assert.equal(invites(),undefined);
  assert.equal(tabs().items.find(item=>item.id==='FIND').message,'Business partners');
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
  assert.equal(path,'/api/account-connections?page=1&transporterModel=1');
  reads++;if(denied)throw new ApiError();
  return {page:1,pageCount:1,pageSize:8,total:1,items:[{
   id:truck,account:{kind:'ORGANIZATION',id:truck,name:'Fleet partner',handle:'fleet',managerName:null,city:null},
   status:'ACCEPTED',direction:'INCOMING',canManage:true,createdAt:'2026-12-05T12:00:00Z',updatedAt:'2026-12-05T12:00:00Z'
  }]};
 };
 const {AccountDirectoryNative}=view.compile('../src/components/account-directory.tsx',{
  transporterKindLabel,ApiError,parseConnectionsPage,ConfirmationButton:'ConfirmationButton',networkTrackingHref:()=>'/tracking',partnerApiPath:path=>path,
  useFocusEffect:callback=>{focus=callback;},setTimeout:callback=>{callback();return 1;},clearTimeout(){},
 });
 const render=()=>view.render(AccountDirectoryNative,{view:'CONNECTIONS',workspace});
 render();const blur=focus();await settle();let tree=render();
 assert.ok(JSON.stringify(tree).includes('Multi Fleet Operator'));
 assert.ok(find(tree,'ActionLink',node=>node.props.message==='Shared vehicles'));
 assert.ok(find(tree,'ConfirmationButton',node=>node.props.message==='Disconnect'));
 blur();denied=true;focus();await settle();tree=render();
 assert.equal(find(tree,'ActionLink'),undefined);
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

test('native support keeps a draft during lost readback and refresh does not resend it',async()=>{
 const view=runtime(),draft='Tracking confirmation needed';let writes=0,reads=0;
 view.account.request=async(_path,body)=>{writes++;assert.equal(body.body,draft);return{ok:true};};
 const {MemberThread}=view.compile('../src/screens/support-chat.tsx',{
  KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'android'},ConfirmationButton:'ConfirmationButton',FilePicker:'FilePicker',
  useFileSelection:()=>({file:null,setFile(){}}),useForegroundRefresh(){},supportTopic:value=>value,
  useChatReadReceipts:()=>({pageProps:{},messageLayout(){}}),
  useAccountQuery:()=>({data:{status:'OPEN',category:'General',messages:[]},reloadConfirmed:async()=>++reads===2}),
 },'\nexport {MemberThread};');
 const render=()=>view.render(MemberThread,{id:truck});
 const field=tree=>find(tree,'Field',node=>node.props.message==='Message');
 const action=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 let tree=render();field(tree).props.onChangeText(draft);tree=render();
 action(tree,'Send message').props.onPress();await settle();tree=render();
 assert.equal(field(tree).props.value,draft);
 assert.equal(action(tree,'Send message').props.disabled,true);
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
 for(const path of ['/shipments','/featured','/fleet','/'])assert.equal(navigation.navigationTarget(path,'/account',provider()),'/account?tab=capacity');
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
 const items=[{id:'public-own'},{id:'public-other'}],actual=new Function('items','ownSignalIds','useMemo','capacityMapData',code)(items,['public-own','private-own','draft-own','off-duty-own'],compute=>compute(),rows=>rows);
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

test('the top Sign in button keeps the capacity return only from the private preview',()=>{
 for(const [params,href] of [[{view:'private'},'/account?from=capacity'],[{view:'directory'},'/account']]){
  const view=runtime({session:null,path:'/',params});
  const shell=view.compile('../src/components/navigation-shell.tsx').NavigationShell;
  const signIn=find(view.render(shell),'Pressable',node=>node.props.accessibilityLabel==='Sign in');
  signIn.props.onPress();
  assert.deepEqual(view.calls,[{method:'navigate',href}]);
 }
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


test('native Tracking stack tasks isolate creation and exact scoped record selection',()=>{
 const id='11111111-1111-4111-8111-111111111111',workspaceId='22222222-2222-4222-8222-222222222222';
 const workspace={id:workspaceId,permissions:{tracking:true,team:true},membershipRevision:2};
 const view=runtime({session:provider({role:'CUSTOMER',selectedBusinessWorkspace:workspace}),params:{workspace:workspaceId}});
 const screen=view.compile('../src/screens/business-tracking.tsx',{trackingSessionId,CreateTrackingSession:'CreateTrackingSession',TrackingSessionManager:'TrackingSessionManager'});
 let task=view.render(screen.BusinessTrackingTask);
 assert.equal(find(task,'CreateTrackingSession').props.workspaceId,workspaceId);
 assert.equal(find(task,'TrackingSessionManager'),undefined);
 view.params.id=id;task=view.render(screen.BusinessTrackingTask);
 assert.equal(find(task,'CreateTrackingSession'),undefined);
 assert.equal(find(task,'TrackingSessionManager').props.sessionId,id);
 assert.equal(find(task,'TrackingSessionManager').props.workspaceId,workspaceId);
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
