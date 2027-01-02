import {demoDispatchProviders} from '../../../src/lib/demo-dispatch-providers.js';
import {customerAppLinkHref} from '../src/navigation/customer-app-link.ts';
import {transporterKindLabel} from '../../../src/lib/transporter-kind.js';
import {ApiError} from '../src/api/response.ts';
import {addTransporterToNetworkHref,nativePartnersHref,withNetworkReturn} from '../src/navigation/network-return.ts';
import {partnerApiPath} from '../../../src/lib/partner-workspace.js';
import {networkPartnersIntent,networkVehicleIntent} from '../../../src/lib/network-return-intent.js';
import {capacityStatusPresentation} from '../../../src/lib/capacity-status-presentation.js';
import {profileVehicleNumber} from '../../../src/lib/vehicle-number.js';
import {directoryContactLinks} from '../../../src/lib/directory-contact.js';
import {vehicleConfigurationImage} from '../../../src/lib/vehicle-configurations.ts';
import {directoryCorridorLabels,directoryFacts,directoryFleet,directoryGroupKind,directoryPreferredCoverage,directoryProviderDocuments,directoryProviderKind,directoryVehicleHasCoverage,directoryVehicleRows} from '../../../src/lib/transporter-directory.ts';
import {directoryMarkerDimensions} from '../../../src/lib/directory-callout-layout.js';
import {partialLoadOwnerMessage,partialLoadOwnerSummary,partialLoadTrustMessage} from '../../../src/lib/partial-load-owners.js';
import {formatWeekdayDate} from '../../../src/lib/date-calendar.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {coverEmbedUrl,coverPlayerOrigin,coverPlayerPermissions,coverPlayerResult,coverPlayerSubscription,coverPosterPath,exampleCover} from '../../../src/lib/provider-cover-video.js';
import {providerStory} from '../../../src/lib/provider-story.js';
const React={createElement:(type,props,...children)=>({type,props:{...props,children},children:children.flat(Infinity)}),Fragment:'Fragment'};
const hooks={useState:initial=>[typeof initial==='function'?initial():initial,()=>{}],useMemo:compute=>compute(),useCallback:value=>value};
const host={useDispatchPermission:w=>({allowed:!!w?.permissions?.team&&!!w.permissions.tracking}),ProfileSignIn:'ProfileSignIn',ExampleBadge:({kind})=>kind==='profile'?'Example profile':'Example account',customerAppLinkHref,useMarketplaceImage:path=>path?'https://local.test'+path:'',transporterKindLabel,ApiError,partnerApiPath,networkVehicleIntent,withNetworkReturn,addTransporterToNetworkHref,ActionLink:'ActionLink',AppLink:'AppLink',React,useRef:value=>({current:value}),useForegroundRefresh(){},profileVehicleNumber,formatWeekdayDate,...hooks,ProviderTruckSummary:'ProviderTruckSummary',TruckAuthorityBadges:'TruckAuthorityBadges',StyleSheet:{create:value=>value,flatten:values=>Object.assign({},...values.filter(Boolean)),absoluteFill:{}},Text:'Text',View:'View',Image:'Image',ScrollView:'ScrollView',SafeAreaView:'SafeAreaView',Modal:'Modal',WorkspaceTaskHeader:'WorkspaceTaskHeader',Pressable:'Pressable',Link:'Link',AppIcon:'AppIcon',apiOrigin:'https://local.test',palette:{ink:'#0b1d3a',muted:'#526875',blue:'#155eef',border:'#cbd5e1',borderSoft:'#e5eaf1'},useLanguage:()=>({locale:'en',t:(value,values={})=>String(value).replace(/\{(\w+)\}/g,(match,key)=>String(values[key]??match))})};
function compile(path,parameters,extraExport=''){const parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8')+extraExport,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),stripped=ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))),code=ts.transpileModule(ts.createPrinter().printFile(stripped),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};new Function(...Object.keys(parameters),'exports',code)(...Object.values(parameters),exports);return exports;}
const presentation=compile('../src/components/public-card.tsx',host);
function nodes(root){if(root===null||root===undefined||root===false)return[];if(Array.isArray(root))return root.flatMap(nodes);if(typeof root!=='object')return[{text:String(root)}];if(typeof root.type==='function')return nodes(root.type(root.props));return[root,...root.children.flatMap(nodes)];}
function renderedText(tree){return nodes(tree).filter(node=>'text'in node).map(node=>node.text).join(' ');}

test('current-route trust shows the concise state and discloses the full warning by choice',()=>{
 let expanded=false;
 const {PartialLoadWarning}=compile('../src/components/partial-load-warning.tsx',{
  ...host,Copy:'Copy',partialLoadOwnerMessage,partialLoadOwnerSummary,partialLoadTrustMessage,
  useState:()=>[expanded,value=>{expanded=value;}],
 });
 for(const value of ['VERIFIED','UNVERIFIED','UNCONFIRMED']){
  const props={value,compact:true};
  const closed=PartialLoadWarning(props),button=nodes(closed).find(node=>node.type==='Pressable');
  assert.equal(button.props.accessibilityRole,'button');
  assert.equal(button.props.accessibilityLabel,partialLoadOwnerSummary(value));
  assert.equal(button.props.accessibilityState.expanded,false);
  assert.ok(!renderedText(closed).includes(partialLoadTrustMessage));
  button.props.onPress();
  const open=PartialLoadWarning(props);
  assert.equal(nodes(open).find(node=>node.type==='Pressable').props.accessibilityState.expanded,true);
  assert.ok(renderedText(open).includes(partialLoadOwnerMessage(value)));
  assert.ok(renderedText(open).includes(partialLoadTrustMessage));
  expanded=false;
 }
 assert.equal(PartialLoadWarning({value:null,compact:true}),null);
 for(const value of ['VERIFIED','UNVERIFIED','UNCONFIRMED']){
  const reporterText=renderedText(PartialLoadWarning({value,reporter:true}));
  assert.equal(reporterText,partialLoadOwnerSummary(value));
  assert.ok(!reporterText.includes(partialLoadTrustMessage));
 }
 assert.ok(renderedText(PartialLoadWarning({value:'UNCONFIRMED'})).includes(partialLoadTrustMessage));
});

test('selected directory contacts use only published links and discard a reply after leaving the card',async()=>{
 const dto={phone:'+1 (202) 555-0120',whatsapp:'+1 202 555 0121'};
 for(const [published,leave,expected] of [[dto,false,['tel:+12025550120','https://wa.me/12025550121']],[{},false,[]],[dto,true,[]]]){
  let state=null,cleanup,respond;
  const requests=[];
  const component=compile('../src/components/transporter-directory-card.tsx',{...host,directoryContactLinks,
   useState:()=>[state,value=>{state=value;}],useFocusEffect:fn=>{if(!cleanup)cleanup=fn();},
   useAccount:()=>({session:{user:{id:'member'}},request:path=>{requests.push(path);return new Promise(resolve=>{respond=resolve;});}})
  }).DirectoryPublishedContact;
  const props={handle:'public-fleet'};
  assert.equal(component(props),null);
  if(leave)cleanup();
  respond(published);await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(nodes(component(props)).filter(n=>n.type==='Link').map(n=>n.props.href),expected);
  if(expected.length)assert.ok(nodes(component(props)).some(n=>n.text===dto.phone));
  assert.deepEqual(requests,['/api/public/transporter-directory/contact?handle=public-fleet']);
 }
});
function screen(path,query,extra={}){return compile(path,{...host,...presentation,useAccount:()=>({busy:false,session:{user:{id:'review-user',role:'TRANSPORTER'}}}),coverPosterPath,providerStory,CoverVideoPlayer:'CoverVideoPlayer',useWindowDimensions:()=>({width:390,height:844}),ProviderFleetMap:'ProviderFleetMap',ImageBackground:'ImageBackground',Page:'Page',Copy:props=>React.createElement('Text',{},props.message||props.children),Button:'Button',ErrorText:'ErrorText',LoadingSpinner:'LoadingSpinner',LoadingSkeleton:'LoadingSkeleton',ActivityIndicator:'ActivityIndicator',ExternalButton:'ExternalButton',PublicBadges:'PublicBadges',ContentSafety:'ContentSafety',usePublicQuery:()=>({data:query,error:'',loading:false,refresh(){},reload(){}}),useForegroundRefresh(){},useFocusEffect(){},useBlockedProviders:()=>({blocked:[]}),...extra});}

test('public card actions retain destinations and full touch targets, with bounded media',()=>{
 const tree=presentation.PublicCardAction({href:{pathname:'/',params:{provider:'long-company'}},message:'View available trucks',icon:'truck'}),all=nodes(tree),link=all.find(node=>node.type==='Link'),target=all.find(node=>node.type==='Pressable');
 assert.deepEqual(link.props.href,{pathname:'/',params:{provider:'long-company'}});assert.equal(link.props.asChild,true);assert.ok(target.props.style.minHeight>=44);assert.equal(renderedText(tree),'View available trucks');
 const image=nodes(presentation.PublicCardImage({path:'/vehicle-configurations/cargo-van.jpg',label:'Cargo van'})).find(node=>node.type==='Image');assert.equal(image.props.source.uri,'https://local.test/vehicle-configurations/cargo-van.jpg');assert.equal(image.props.accessibilityLabel,'Cargo van');assert.equal(image.props.resizeMode,'contain');
 const fallback=nodes(presentation.PublicCardImage({path:'',label:'Public Driver',portrait:true})).find(node=>node.type==='View');assert.equal(fallback.props.accessibilityLabel,'Public Driver','an unavailable portrait must retain its public accessible name');
});

const publicProvider={
 handle:'long-company',name:'A long commercial transporter name',image:'/portrait.jpg',isCompany:true,exampleAccount:false,
 kind:'Independent transporter',city:'Adama',headline:'Freight services',
 contacts:{phone:'000',whatsapp:'111',email:'public@example.test',website:'https://example.test'},
 about:'Public provider description',services:'Road freight',badges:[{type:'IDENTITY',reviewed:true}],
 reviewCount:1,averageRating:5,reviews:[{id:'review-1',rating:5,createdAt:'2026-10-13',note:'Original customer note /reference',disputed:true}],
 fleet:{total:1,page:1,pages:1},trucks:[{number:'TRK1',name:'Toyota Hiace',driver:'Public Driver',phone:'222'}]
};

test('transporter profile puts the visible story with the account and opens documents and ratings separately',()=>{
 const translated=[],paths=[];let task='';
 const component=screen('../src/screens/transporter.tsx',publicProvider,{
  useLocalSearchParams:()=>({handle:publicProvider.handle}),useState:()=>[task,next=>{task=next;}],
  usePublicQuery:path=>{paths.push(path);return {data:publicProvider,error:'',loading:false};},
  useLanguage:()=>({t:(message,values={})=>{translated.push(message);return message.replace(/\{(\w+)\}/g,(match,key)=>String(values[key]??match));}})
 }).default;
 let all=nodes(component()),text=renderedText(component());assert.ok(paths.every(path=>path==='/api/mobile/public/providers/long-company?view=map'));
 assert.equal(all.some(node=>node.type==='ProviderFleetMap'||node.props?.testID==='profile-fleet-map'),true);
 assert.ok(text.includes(publicProvider.name)&&text.includes('Adama'));assert.ok(text.includes(publicProvider.about));assert.equal(all.filter(node=>node.type==='PublicBadges').length,0);assert.deepEqual(all.filter(node=>node.type==='ExternalButton').map(node=>node.props.url),['tel:000']);
 assert.ok(all.some(node=>node.props?.testID==='profile-story'));
 assert.ok(!text.includes('Read full story'));
 all.find(node=>node.type==='Button'&&node.props.message==='Contact details').props.onPress();all=nodes(component());const contact=all.find(node=>node.type==='Modal');assert.deepEqual(nodes(contact).filter(node=>node.type==='ExternalButton').map(node=>node.props.url),['tel:000','https://wa.me/111','mailto:public@example.test','https://example.test']);
 contact.props.onRequestClose();all=nodes(component());all.find(node=>node.type==='Button'&&node.props.message==='Shipment ratings').props.onPress();text=renderedText(component());assert.ok(text.includes(publicProvider.about));assert.ok(text.includes('Based on 1 verified shipment rating.'));assert.ok(!text.includes('Original customer note /reference'));nodes(component()).find(node=>node.type==='WorkspaceTaskHeader').props.onBack();
 all=nodes(component());all.find(node=>node.type==='Button'&&node.props.message==='Account documents').props.onPress();all=nodes(component());assert.equal(all.filter(node=>node.type==='PublicBadges').length,1);assert.equal(all.filter(node=>node.type==='ContentSafety').length,1);
 for(const key of ['Multi Fleet Operator','Call transporter','WhatsApp','Email transporter','Website','Based on 1 verified shipment rating.'])assert.ok(translated.includes(key),key+' is app-owned copy');
 for(const value of [publicProvider.name,publicProvider.about,publicProvider.headline,'Original customer note /reference',publicProvider.city])assert.ok(!translated.includes(value),value+' remains record content');
});

test('transporter profiles render the saved account type even without vehicles',()=>{
 for(const [operatingModel,label] of [['FLEET_TRANSPORTER','Multi Fleet Operator'],['OWNER_OPERATOR','Solo Owner Operator'],['SELF_MANAGED_DRIVER','Self-Managed Driver']]){
  const provider={...publicProvider,operatingModel,trucks:[],fleet:{total:0,page:1,pages:1}};
  const component=screen('../src/screens/transporter.tsx',provider,{useLocalSearchParams:()=>({handle:provider.handle})}).default;
  assert.ok(nodes(component()).some(node=>node.text===label));
 }
});

test('transporter cover starts on its poster and plays in the profile on demand',()=>{
 let stage='poster';
 const {CoverVideo}=compile('../src/screens/transporter.tsx',{...host,CoverVideoPlayer:'CoverVideoPlayer',ImageBackground:'ImageBackground',Button:'Button',Copy:'Copy',ExternalButton:'ExternalButton',ActivityIndicator:'ActivityIndicator',useState:()=>[stage,next=>{stage=next;}],useEffect:()=>{},useFocusEffect(){}},'\nexport {CoverVideo};');
 const component=()=>CoverVideo({videoId:exampleCover.id,poster:exampleCover.poster,wide:false});
 let tree=component(),all=nodes(tree);
 assert.equal(all.find(node=>node.type==='ImageBackground').props.source.uri,exampleCover.poster);
 assert.doesNotMatch(renderedText(tree),/Cover video|Example video|African Development Bank/);
 assert.ok(!all.some(node=>node.type==='CoverVideoPlayer'));
 const play=all.find(node=>node.props?.accessibilityLabel==='Play cover video');
 assert.equal(play.props.accessibilityRole,'button');
 play.props.onPress();
 tree=component();
 all=nodes(tree);
 let player=all.find(node=>node.type==='CoverVideoPlayer');
 assert.equal(player.props.videoId,exampleCover.id);
 assert.equal(player.props.loading,true);
 assert.ok(all.some(node=>node.type==='ImageBackground'));
 assert.ok(renderedText(tree).includes('Loading video…'));
 player.props.onResult('failed');
 tree=component();
 all=nodes(tree);
 assert.ok(!all.some(node=>node.type==='CoverVideoPlayer'));
 assert.ok(renderedText(tree).includes('Video couldn’t load.'));
 assert.equal(all.find(node=>node.props?.label==='Watch on YouTube').props.url,`https://www.youtube.com/watch?v=${exampleCover.id}`);
 all.find(node=>node.props?.message==='Try again').props.onPress();
 player=nodes(component()).find(node=>node.type==='CoverVideoPlayer');
 player.props.onResult('ready');
 tree=component();
 all=nodes(tree);
 assert.equal(all.find(node=>node.type==='CoverVideoPlayer').props.loading,false);
 assert.ok(!all.some(node=>node.type==='ImageBackground'||node.type==='Link'));
 assert.ok(!all.some(node=>node.props?.testID==='provider-fleet-disclosure'));
 assert.ok(!renderedText(tree).includes('Original customer note /reference'),'written feedback stays with the shipment');
 all.find(node=>node.props?.accessibilityLabel==='Close video').props.onPress();
 all=nodes(component());
 assert.ok(!all.some(node=>node.type==='CoverVideoPlayer'));
 assert.ok(all.some(node=>node.props?.accessibilityLabel==='Play cover video'));
});

test('native cover player isolates the YouTube frame and supports inline and fullscreen playback',()=>{
 const {CoverVideoPlayer}=compile('../src/components/cover-video-player.tsx',{
  ...host,WebView:'WebView',coverEmbedUrl,coverPlayerOrigin,coverPlayerPermissions,coverPlayerResult,coverPlayerSubscription,Platform:{OS:'android'},
  Constants:{expoConfig:{android:{package:'com.loadgistic.app'}}}
 });
 const videoId=exampleCover.id,uri=coverEmbedUrl(videoId,'https://com.loadgistic.app');
 const results=[];
 const {props}=CoverVideoPlayer({videoId,title:'Cover video',loading:true,onResult:result=>results.push(result)});
 assert.equal(props.source.baseUrl,'https://com.loadgistic.app/');
 assert.ok(props.source.html.includes(uri.replaceAll('&','&amp;')));
 assert.match(props.source.html,/sandbox="allow-scripts allow-same-origin"/);
 assert.match(props.source.html,/camera 'none'; microphone 'none'; geolocation 'none'/);
 assert.equal(props.allowsInlineMediaPlayback,true);
 assert.equal(props.allowsFullscreenVideo,true);
 assert.equal(props.allowFileAccess,false);
 assert.equal(props.geolocationEnabled,false);
 assert.equal(props.onShouldStartLoadWithRequest({url:'about:blank',isTopFrame:true}),true);
 assert.equal(props.onShouldStartLoadWithRequest({url:uri,isTopFrame:false}),true);
 assert.equal(props.onShouldStartLoadWithRequest({url:uri,isTopFrame:true}),false);
 assert.equal(props.onShouldStartLoadWithRequest({url:'https://example.test/',isTopFrame:false}),false);
 assert.match(props.source.html,/message\.origin!==origin\|\|message\.source!==frame\.contentWindow/);
 for(const data of ['garbage','{"event":"onStateChange","info":3}','{"event":"onStateChange","info":1}','{"event":"onError"}']){
  props.onMessage({nativeEvent:{data}});
 }
 assert.deepEqual(results,['ready','failed']);
 assert.equal(CoverVideoPlayer({videoId:'<script>',title:'Cover video'}),null);
});

test('signed-out example profiles disclose the preview once and use the generic account action',()=>{
 const component=screen('../src/screens/transporter.tsx',{...publicProvider,exampleAccount:true},{
   ProfileVehicle:'ProfileVehicle',useAccount:()=>({busy:false,session:null}),
   useLocalSearchParams:()=>({handle:publicProvider.handle,truck:'00000000-0000-4000-8000-000000000001',example:'1',origin:'directory'})}).default;
 const all=nodes(component());
 assert.equal(all.filter(n=>n.text==='Example profile').length,1);
 assert.ok(!all.some(n=>n.text==='Demo profile'));
 assert.equal(all.some(n=>n.text==='Example account'||n.text==='Example vehicle'),false);
 assert.equal(all.some(n=>n.type==='ExternalButton'),false);
 assert.equal(all.some(n=>n.type==='ProfileVehicle'),false);assert.equal(all.some(n=>n.type==='ProviderFleetMap'),true);
 const actions=all.filter(n=>n.type==='ActionLink'&&n.props.message==='Add to Network');
 assert.deepEqual(actions.map(action=>action.props.href),[withNetworkReturn('/account?from=capacity',networkPartnersIntent('private','find',''))]);
});

test('a vehicle profile accepts canonical and retired vehicle-number links without switching to a different report',()=>{
 const truck='00000000-0000-4000-8000-000000000001';
 for(const [params,expected] of [[{truck},[truck,'']],[{vehicle:'lg-trk-f0103'},['','LG-VEH-F0103']],[{truck,vehicle:'LG-VEH-F0103'},null],[{vehicle:'invalid'},null],[{example:'1',truck},null]]){
  const tree=screen('../src/screens/transporter.tsx',publicProvider,{
   ProfileVehicle:'ProfileVehicle',useAccount:()=>({session:{state:'ACTIVE',user:{role:'CUSTOMER',usernameChosen:false,selectedBusinessWorkspace:{id:'private',permissions:{capacity:true}}}}}),
   useLocalSearchParams:()=>({handle:publicProvider.handle,...params})
  }).default();
  const selection=nodes(tree).find(n=>n.type==='ProfileVehicle')?.props;
  assert.deepEqual(selection?[selection.id,selection.vehicle]:null,expected);
 }
});

test('the qualified vehicle profile renders the shared map and retains the existing authorized photo audience',async()=>{
 const handle='sample-fleet',current={id:'current-report',vehicleId:'vehicle',handle,truck:'Hino 500 Box',platformNumber:'LG-VEH-F0103',driver:'Ahmed',provider:'Sample Fleet',accountIsDemo:true};
 for(const [example,workspace,vehicle,report,count] of [[true,null,'LG-VEH-F0103','',0],[true,null,'','historical-report',0],[false,{id:'private',permissions:{capacity:true}},'LG-VEH-F0103','',1],[false,{id:'private',permissions:{capacity:true}},'LG-VEH-MISSING','',1],[false,{id:'private',permissions:{capacity:true}},'','historical-report',1]]){
  const reads=[];let focused=false,state=null;
  const load=async(origin,query,signal,show,request,filters)=>{reads.push(filters);show([{...current,handle:'different-fleet'},{...current,accountIsDemo:false},current]);};
  const component=compile('../src/components/profile-vehicle.tsx',{...host,useAccount:()=>({session:workspace?{state:'ACTIVE',user:{id:'broker',role:'CUSTOMER',usernameChosen:false,selectedBusinessWorkspace:workspace}}:null,request:()=>{}}),useWindowDimensions:()=>({height:700,width:320}),useIsFocused:()=>true,AppState:{currentState:'active'},useFocusEffect:fn=>{if(!focused){focused=true;fn();}},useState:()=>[state,next=>{state=next;}],loadCapacity:load,loadBusinessCapacity:(id,signal,show,request,filters)=>load(id,'',signal,show,request,filters),apiOrigin:'http://127.0.0.1',CapacityMap:'CapacityMap',Card:'Card',Title:'Title',View:'View',Copy:'Copy',ErrorText:'ErrorText',LoadingSpinner:'LoadingSpinner',LoadingSkeleton:'LoadingSkeleton'}).ProfileVehicle;
  const props={handle,vehicle,id:report,example};component(props);await Promise.resolve();
  const all=nodes(component(props)),map=all.find(n=>n.type==='CapacityMap');
  assert.equal(reads.length,count);
  if(!count||vehicle==='LG-VEH-MISSING'){assert.equal(map,undefined);continue;}
  assert.equal(map.props.selected.id,current.id);assert.equal(map.props.selected.handle,handle);assert.equal(map.props.examplePhoto,undefined);
  assert.equal(map.props.privatePhotoWorkspaceId,workspace?.id);assert.equal(map.props.profileVehicle,true);if(example)assert.equal(map.props.selected.accountIsDemo,true);
  assert.deepEqual(reads,[{provider:handle,...(vehicle?{vehicle}:{truck:report})}]);
 }
});

test('backgrounding clears visible private vehicle data and foreground rechecks a withdrawn vehicle grant',async()=>{
 const handle='public-provider',vehicle='LG-VEH-101',workspace={id:'ws',permissions:{capacity:true},membershipRevision:4};
 let state=null,focus,foreground,pause,visible=true,exclusiveToWorkspace=true;
 const ref={current:null},render=compile('../src/components/profile-vehicle.tsx',{
  ...host,useRef:()=>ref,useState:()=>[state,value=>{state=value;}],
  useAccount:()=>({session:{state:'ACTIVE',user:{id:'buyer',role:'CUSTOMER',usernameChosen:false,selectedBusinessWorkspace:workspace}},request(){}}),
  useIsFocused:()=>true,AppState:{currentState:'active'},useFocusEffect:callback=>{if(!focus){focus=callback;callback();}},useForegroundRefresh:(callback,enabled,interval,onPause)=>{assert.equal(enabled,true);assert.equal(interval,60000);foreground=callback;pause=onPause;},
  useWindowDimensions:()=>({height:640,width:320}),CapacityMap:'CapacityMap',Title:'Title',Card:'Card',Copy:'Copy',ErrorText:'ErrorText',LoadingSpinner:'LoadingSpinner',LoadingSkeleton:'LoadingSkeleton',
  loadBusinessCapacity:async(id,signal,show)=>{assert.equal(id,'ws');show(visible?[{id:'ordinary',truck:'Shared model',handle,platformNumber:vehicle,exclusiveToWorkspace}]:[]);}
 }).ProfileVehicle;
 const props={handle,vehicle,id:'',children:'Published service information'};
 render(props);await Promise.resolve();
 assert.equal(nodes(render(props)).find(node=>node.type==='CapacityMap').props.selected.exclusiveToWorkspace,true);
 pause();assert.ok(!nodes(render(props)).some(node=>node.type==='CapacityMap'));
 exclusiveToWorkspace=false;await foreground();
 assert.equal(nodes(render(props)).find(node=>node.type==='CapacityMap').props.selected.exclusiveToWorkspace,false);
 visible=false;await foreground();assert.ok(!nodes(render(props)).some(node=>node.type==='CapacityMap'));
 assert.ok(renderedText(render(props)).includes('Published service information'));
});
test('an unpublished handle cannot acquire a driver profile or vehicle view from a query string',()=>{
 const component=screen('../src/screens/transporter.tsx',null,{ProfileVehicle:'ProfileVehicle',useLocalSearchParams:()=>({handle:'fleet-employee',vehicle:'LG-VEH-F0103',example:'1'})}).default;
 const all=nodes(component());assert.ok(!all.some(n=>n.type==='ProfileVehicle'||n.type==='ProviderFleetMap'||n.type==='ExternalButton'));
});

test('Discovery and profile drilldown connect to the transporter without accessing private vehicles',()=>{
 const truck={id:'cargo-van',name:'Cargo van',number:'LG-VEH-F0103',configuration:'Cargo van',routes:[]};
 const provider={handle:'sample-transport',name:'Sample transport',example:false,history:{brokers:3,deliveries:5},trucks:[truck]};
 let workspace,openSignal='preferred';const pushes=[];
 const {DirectoryCard}=compile('../src/components/transporter-directory-card.tsx',{
  ...host,addTransporterToNetworkHref,nativePartnersHref,useSafeAreaInsets:()=>({top:0,bottom:0}),useEffect(){},useFocusEffect(){},
  useState:initial=>initial==='preferred'?[openSignal,value=>{openSignal=value;}]:hooks.useState(initial),
  useAccount:()=>({session:workspace?{state:'ACTIVE',user:{role:'CUSTOMER',selectedBusinessWorkspace:workspace}}:null}),
  router:{push:href=>pushes.push(href)},
  DirectoryMarkerArt:'DirectoryMarkerArt',directoryEntryArt:()=>({}),
  directoryFacts,directoryFleet,directoryPreferredCoverage,directoryProviderDocuments,directoryProviderKind,directoryVehicleHasCoverage,directoryVehicleRows,directoryCorridorLabels,
 });
 function card(company,vehicle,props={}){
  return DirectoryCard({provider:{...provider,company},truck:vehicle,handle:'',paneWidth:400,...props});
 }
 const actions=(tree,label)=>nodes(tree).filter(n=>n.type==='Link'&&n.children.some(child=>child.props?.accessibilityLabel===label));
 const add='Add to Network',connect='Connect with Transporter';
 const missingCoverage='No preferred route or area published.';
 const expectedConnection=withNetworkReturn('/account?from=capacity',networkPartnersIntent('private','find','@sample-transport'));
 const demoLogin=withNetworkReturn('/account?from=capacity',networkPartnersIntent('private','find',''));
 function noDispatch(tree){
  for(const label of ['Dispatch Vehicle','Dispatch workflow','Start Tracking','Assign shipment','Vehicle capacity profile'])assert.equal(actions(tree,label).length,0);
  assert.ok(!nodes(tree).some(node=>node.type==='Link'&&/vehicle=|truck=/.test(node.props.href)));
 }
 for(const company of [true,false]){
  let savedSelection=false;
  const tree=card(company,truck,{onProfile:()=>{savedSelection=true;}});
  noDispatch(tree);const links=actions(tree,connect);
  assert.deepEqual(links.map(link=>link.props.href),[expectedConnection]);
  let prevented=false;links[0].props.onPress({preventDefault(){prevented=true;}});
  assert.equal(savedSelection,true);
  assert.equal(prevented,true);assert.equal(pushes.pop(),expectedConnection);
  assert.equal(links[0].children[0].props.style.minHeight,44);
  assert.doesNotMatch(renderedText(tree),/Connect first\./);
  assert.ok(renderedText(tree).includes(missingCoverage));
 }
 const vehicleWithArea={...truck,areas:[[{label:'West',point:[39,9]},{label:'East',point:[40,9]},{label:'North',point:[39.5,10]}]]};
 assert.match(renderedText(card(false,truck)),/Unverified vehicle/);
 assert.match(renderedText(card(false,undefined)),/Unverified vehicle/);
 assert.doesNotMatch(renderedText(card(false,{...truck,permission:true})),/Unverified vehicle/);
 const covered=renderedText(card(true,vehicleWithArea));
 assert.ok(covered.includes('Preferred area'));
 assert.ok(!covered.includes(missingCoverage));
 const signal=(tree,id)=>nodes(tree).find(node=>node.props?.testID==='directory-signal-'+id);
 const phone=card(true,truck,{paneWidth:undefined});
 assert.equal(signal(phone,'location'),undefined);
 assert.equal(actions(phone,connect).length,1);
 for(const id of ['location','current','planned']){
  signal(card(true,vehicleWithArea),id).props.onPress();
  const tree=card(true,vehicleWithArea);
  noDispatch(tree);
  assert.equal(signal(tree,id).props['aria-expanded'],true);
  assert.equal(signal(tree,'preferred').props['aria-expanded'],false);
  assert.equal(nodes(tree).filter(node=>node.props?.['aria-expanded']).length,1);
  assert.doesNotMatch(renderedText(tree),/West|East|North/);
  assert.match(renderedText(tree),/Connect first\. The transporter chooses which vehicles to share\./);
  assert.equal(actions(tree,connect).length,1);
  assert.equal(nodes(tree).filter(node=>node.props?.name==='exclusive').length,3);
 }
 signal(card(true,vehicleWithArea),'preferred').props.onPress();
 assert.match(renderedText(card(true,vehicleWithArea)),/West/);
 assert.ok(renderedText(card(true,undefined)).includes(missingCoverage));
 assert.deepEqual(actions(card(true,undefined),add).map(link=>link.props.href),[expectedConnection]);
 assert.deepEqual(actions(card(true,truck,{handle:provider.handle,canConnect:true}),connect).map(link=>link.props.href),[expectedConnection]);
 assert.equal(actions(card(true,undefined,{handle:provider.handle}),add).length,0,'the profile header owns the provider action');
 const sample={...provider,company:true,example:true};
 assert.equal(actions(card(true,truck,{handle:sample.handle,provider:sample,canConnect:false}),connect).length,0,'the profile map respects verified network status for guests too');
 assert.deepEqual(actions(card(true,truck,{provider:sample}),connect).map(link=>link.props.href),[demoLogin]);
 assert.deepEqual(actions(card(true,undefined,{provider:sample}),add).map(link=>link.props.href),[demoLogin]);
 const workspaceId='00000000-0000-4000-8000-000000000004';
 for(const tracking of [true,false]){
  workspace={id:workspaceId,example:false,permissions:{capacity:true,team:true,tracking}};
  const sampleMember=card(true,truck,{provider:sample});
  noDispatch(sampleMember);
  assert.equal(actions(sampleMember,connect).length,0);
  assert.equal(actions(card(true,undefined,{provider:sample}),add).length,0);
  signal(sampleMember,'current').props.onPress();
  const unavailable=card(true,truck,{provider:sample});
  assert.match(renderedText(unavailable),/The transporter chooses which vehicles to share\./);
  assert.doesNotMatch(renderedText(unavailable),/Connect first\./);
  assert.equal(actions(unavailable,connect).length,0);
  const pending=card(true,truck,{provider:{...provider,pendingConnection:true}});
  assert.equal(actions(pending,connect).length,0);
  assert.match(renderedText(pending),/Connection pending/);
  assert.deepEqual(actions(pending,'Manage partners').map(link=>link.props.href),[nativePartnersHref('connections','',workspace.id)]);
  const href='/?view=private&provider='+provider.handle+'&workspace='+workspace.id;
  const shared=card(true,truck,{handle:provider.handle,partnerAction:{label:'Shared vehicles',href}});
  assert.equal(actions(shared,connect).length,0);
  assert.deepEqual(actions(shared,'Shared vehicles').map(link=>link.props.href),[href]);
  signal(shared,'preferred').props.onPress();
  for(const handle of ['',provider.handle]){
   const member=card(true,truck,{handle,canConnect:true});
   noDispatch(member);
   assert.deepEqual(actions(member,connect).map(link=>link.props.href),[nativePartnersHref('find','@'+provider.handle,workspace.id)]);
   assert.equal(actions(member,'View transporter profile').length,handle?0:1);
  }
  for(const canConnect of [false,undefined])assert.equal(actions(card(true,truck,{handle:provider.handle,canConnect}),connect).length,0);
  assert.deepEqual(actions(card(true,undefined),add).map(link=>link.props.href),[nativePartnersHref('find','@'+provider.handle,workspace.id)]);
 }
 workspace={...workspace,example:true};
 assert.equal(actions(card(true,truck),connect).length,0);
 assert.equal(actions(card(true,undefined),add).length,0);
 assert.equal(actions(card(true,truck,{provider:sample}),connect).length,1);
 assert.equal(actions(card(true,undefined,{provider:sample}),add).length,1);
 workspace={...workspace,example:false,permissions:{...workspace.permissions,team:false,tracking:true}};
 const readOnly=card(true,truck);
 noDispatch(readOnly);
 assert.equal(actions(readOnly,connect).length,0);
 assert.equal(actions(readOnly,'View transporter profile').length,1);
 assert.equal(actions(card(true,undefined),add).length,0);
 const basic={...provider,company:true,hasPublicProfile:false,trucks:[]};
 workspace={id:workspaceId,example:false,permissions:{capacity:true,team:true}};
 const basicCard=card(true,undefined,{provider:basic});
 assert.deepEqual(actions(basicCard,add).map(link=>link.props.href),[nativePartnersHref('find','@'+basic.handle,workspace.id)]);
 assert.equal(actions(basicCard,'View transporter profile').length,0);
 assert.doesNotMatch(renderedText(basicCard),/Fleet vehicles|Deliveries completed on Loadgistic|Connected logistics teams/);
});

test('multiple vehicles on the native directory draw only a neutral count; companies and individual vehicles keep their own artwork',()=>{
 const {directoryMarkerArt,directoryCabinSvg,directoryDriverSvg,directoryGarageSvg,directoryClusterStyle,directoryClusterRoleSvg}=compile('../../../src/lib/directory-marker-art.ts',{capacityStatusPresentation,vehicleConfigurationImage,directoryGroupKind,directoryFleet});
 const art=compile('../src/components/directory-marker-art.tsx',{...host,directoryMarkerArt,directoryCabinSvg,directoryDriverSvg,directoryGarageSvg,directoryClusterStyle,directoryClusterRoleSvg,directoryMarkerDimensions,SvgXml:'SvgXml',VehicleMarkerImage:'Image'}).DirectoryMarkerArt;
 const a={company:false,truck:{configuration:'Cargo van'}},b={company:false,truck:{configuration:'Pickup truck'}},fleet={company:true};
 const vehicles=nodes(art({group:[a,b],insideFleet:true}));assert.equal(vehicles.filter(node=>node.text==='2').length,1);assert.equal(vehicles.some(n=>n.type==='Image'||n.type==='SvgXml'),false);
 const single=nodes(art({group:[a]}));assert.ok(single.some(n=>n.type==='Image'));assert.ok(single.some(n=>n.type==='SvgXml'&&n.props.xml===directoryCabinSvg));
 for(const configuration of ['Courier motorcycle','Courier car']){
  const icon=nodes(art({group:[{company:false,truck:{configuration}}],compact:true})).find(n=>n.type==='Image');
  assert.ok(icon.props.uri.endsWith(vehicleConfigurationImage(configuration)));
 }
 const driver=nodes(art({group:[{company:false}],selected:true}));assert.ok(driver.some(n=>n.type==='SvgXml'&&n.props.xml===directoryDriverSvg));assert.ok(driver.some(n=>n.type==='AppIcon'&&n.props.name==='close'));assert.equal(driver.some(n=>n.type==='Image'),false);
 const companies=nodes(art({group:[fleet,fleet]}));assert.equal(companies.filter(n=>n.text==='2').length,1);assert.ok(companies.some(n=>n.text==='Fleets'));assert.equal(companies.some(n=>n.type==='Image'),false);
 const independents=nodes(art({group:[{company:false},{company:false}]}));assert.equal(independents.filter(n=>n.text==='2').length,1);assert.ok(independents.some(n=>n.type==='SvgXml'&&n.props.xml===directoryClusterRoleSvg.Transporters));assert.equal(independents.some(n=>n.type==='Image'),false);
 for(const single of [a,{company:true}]){const face=nodes(art({group:[single]})).find(n=>n.type==='View'&&n.props.style?.some?.(part=>part?.borderWidth===3));assert.ok(face.props.style.some(part=>part?.borderColor===directoryClusterStyle(single.company).fill));}
 assert.ok(vehicles.some(n=>n.text==='Vehicles'));
 assert.notDeepEqual(vehicles.find(n=>n.type==='View'&&n.props.style?.some?.(s=>s?.backgroundColor)).props.style,companies.find(n=>n.type==='View'&&n.props.style?.some?.(s=>s?.backgroundColor)).props.style);
});

test('a guest vehicle link offers sign-in to that exact vehicle and a member in the wrong workspace can switch',()=>{
 const vehicle='LG-VEH-F0103',intent=networkVehicleIntent(publicProvider.handle,vehicle,''),open=(session,parameters={vehicle})=>screen('../src/screens/transporter.tsx',publicProvider,{
  ProfileVehicle:'ProfileVehicle',useAccount:()=>({busy:false,session}),useLocalSearchParams:()=>({handle:publicProvider.handle,...parameters})
 }).default();
 const guestGate=nodes(open(null)).find(node=>node.type==='ProfileSignIn');
 const guest=nodes(guestGate).find(node=>node.type==='AppLink'&&node.props.message==='Sign in');
 assert.equal(new URL(guest.props.href,'https://loadgistic.com').searchParams.get('continue'),intent);assert.equal(guest.props.replace,true);
 const wrong=nodes(open({state:'ACTIVE',user:{role:'CUSTOMER',selectedBusinessWorkspace:{id:'other',permissions:{capacity:false}}}}));
 assert.ok(!wrong.some(node=>node.type==='ProfileVehicle'));
 const chooser=new URL(wrong.find(node=>node.type==='AppLink'&&node.props.message==='Switch workspace').props.href,'https://loadgistic.com');
 assert.equal(chooser.pathname,'/workspaces');assert.equal(chooser.searchParams.get('continue'),intent);
 const permitted=nodes(open({state:'ACTIVE',user:{role:'CUSTOMER',selectedBusinessWorkspace:{id:'permitted',permissions:{capacity:true}}}})).find(node=>node.type==='ProfileVehicle');
 assert.ok(permitted);assert.equal(permitted.props.vehicle,vehicle);
 const switchOnDenied=nodes(permitted.props.unavailable).find(node=>node.type==='AppLink'&&node.props.message==='Switch workspace');
 assert.equal(new URL(switchOnDenied.props.href,'https://loadgistic.com').searchParams.get('continue'),intent);
 const workspaceId='00000000-0000-4000-8000-000000000004';
 const managing=nodes(open({state:'ACTIVE',user:{role:'CUSTOMER',selectedBusinessWorkspace:{id:workspaceId,permissions:{capacity:true,team:true}}}})).find(node=>node.type==='ProfileVehicle');
 assert.equal(nodes(managing.props.unavailable).filter(node=>node.type==='ActionLink').length,0,'a member needs a current workspace lookup before connecting');
 const spoofed=nodes(open(null,{vehicle,example:'1'}));
 assert.ok(!spoofed.some(node=>node.type==='ProfileVehicle'||node.type==='ProviderFleetMap'||node.type==='ExternalButton'));
 assert.equal(spoofed.find(node=>node.type==='ActionLink'&&node.props.message==='Sign in').props.href,customerAppLinkHref('/account','/transporter?handle=long-company'));
});

test('a saved session unable to reconnect never opens a guest profile or starts an anonymous read',()=>{
 const retry=async()=>{};
 const blocked=state=>screen('../src/screens/transporter.tsx',publicProvider,{
  useAccount:()=>({session:null,busy:false,reload:retry,...state}),
  useLocalSearchParams:()=>({handle:publicProvider.handle}),
  usePublicQuery:()=>assert.fail('Wait for the member session before looking up a profile'),
  WorkspaceRecovery:'WorkspaceRecovery',Redirect:'Redirect',
 }).default();
 const recovery=blocked({restoreRetryable:true});
 assert.equal(recovery.type,'WorkspaceRecovery');
 assert.equal(recovery.props.retry,retry);
 for(const state of [{restoreRetryable:true,cleanupRequired:true},{restoreRequiresSignIn:true},{error:'Account unavailable'}]){
  const redirect=blocked(state);
  assert.equal(redirect.type,'Redirect');
  assert.equal(redirect.props.href,'/account');
 }
});

test('native direct profiles and their vehicle sheets hide duplicate or unverified connection actions',async()=>{
 const id='00000000-0000-4000-8000-000000000004';
 for(const [handles,canConnect,pendingHandles] of [[[],true],[[publicProvider.handle],false],[undefined,false],[['other',3],false],[[],false,[publicProvider.handle]],[[],false,[3]]]){
  const workspace={id,membershipRevision:3,example:false,permissions:{capacity:true,team:true}};
  const session={state:'ACTIVE',user:{role:'CUSTOMER',id:'owner',selectedBusinessWorkspace:workspace}};
  let cleanup,verify,checked='',actor='owner';const reads=[];
  const render=screen('../src/screens/transporter.tsx',publicProvider,{
   nativePartnersHref,useAccount:()=>({busy:false,session:{...session,user:{...session.user,id:actor}}}),
   useLocalSearchParams:()=>({handle:publicProvider.handle}),
   useState:()=>[checked,next=>{checked=next;}],
   AppState:{addEventListener(){return{remove(){}};}},
   useFocusEffect:run=>{if(!cleanup)cleanup=run();},
   readMobileDiscoveryConnections:path=>{reads.push(path);return new Promise(resolve=>{verify=resolve;});},
  }).default;
  const action=tree=>nodes(tree).find(n=>n.type==='ActionLink'&&n.props.message==='Add to Network');
  assert.equal(action(render()),undefined);
  verify({handles,pendingHandles});await new Promise(resolve=>setImmediate(resolve));
  const tree=render();
  assert.equal(Boolean(action(tree)),canConnect);
  assert.equal(nodes(tree).some(n=>n.text==='Connected'),handles?.[0]===publicProvider.handle);
  assert.equal(nodes(tree).some(n=>n.props?.message==='Show vehicles on map'),handles?.[0]===publicProvider.handle);
  if(canConnect)assert.equal(action(tree).props.href,nativePartnersHref('find','@'+publicProvider.handle,id));
  const map=nodes(tree).find(n=>n.type==='ProviderFleetMap').props;
  assert.equal(map.canConnect,canConnect);
  if(pendingHandles?.[0]===publicProvider.handle){
   assert.deepEqual(map.partnerAction,{label:'Manage partners',href:nativePartnersHref('connections','',id)});
   assert.equal(nodes(tree).find(n=>n.props?.message==='Manage partners').props.href,map.partnerAction.href);
  }else if(handles?.[0]===publicProvider.handle)assert.deepEqual(map.partnerAction,{label:'Shared vehicles',href:'/?view=private&provider='+publicProvider.handle+'&workspace='+id});
  else assert.equal(map.partnerAction,undefined);
  assert.deepEqual(reads,[`/api/account-connections?view=discovery&workspaceId=${id}&membershipRevision=3`]);
  actor='different';assert.equal(action(render()),undefined);
  cleanup();
 }
});

test('revoked private vehicle denies immediately and offers workspace selection; a service failure offers retry',async()=>{
 const workspace={id:'scoped',membershipRevision:2,permissions:{capacity:true,tracking:false}};
 for(const [status,denied] of [[401,true],[403,true],[404,true],[503,false]]){
  let state=null,focused=false;
  const reader=compile('../src/components/profile-vehicle.tsx',{...host,Button:'Button',useAccount:()=>({session:{state:'ACTIVE',user:{id:'buyer',role:'CUSTOMER',selectedBusinessWorkspace:workspace}},request(){}}),useWindowDimensions:()=>({height:640,width:320}),useState:()=>[state,value=>{state=value;}],useIsFocused:()=>true,AppState:{currentState:'active'},useFocusEffect:focus=>{if(!focused){focused=true;focus();}},loadBusinessCapacity:async()=>{throw new ApiError(status,'READ_FAILED','Could not read vehicle.');},LoadingSpinner:'LoadingSpinner',LoadingSkeleton:'LoadingSkeleton',ErrorText:'ErrorText'}).ProfileVehicle;
  const props={handle:'test-fleet',id:'',vehicle:'LG-VEH-F0103',unavailable:React.createElement('ChooseWorkspace'),children:React.createElement('PublicProfile')};
  reader(props);await Promise.resolve();const all=nodes(reader(props));assert.ok(!all.some(n=>n.type==='CapacityMap'));
  assert.equal(all.some(n=>n.type==='ChooseWorkspace'),denied);
  assert.equal(all.some(n=>n.type==='Button'&&n.props.message==='Try again'),!denied);
 }
});

test('a signed-out transporter link cannot render names or call buttons from a live profile',()=>{
 for(const record of [null,publicProvider]){
  const view=screen('../src/screens/transporter.tsx',record,{useAccount:()=>({busy:false,session:null}),useLocalSearchParams:()=>({handle:publicProvider.handle})});
  const tree=view.default(),all=nodes(tree);
  assert.ok(!renderedText(tree).includes(publicProvider.name));
  assert.ok(!all.some(node=>node.type==='ExternalButton'||node.type==='ProviderFleetMap'));
  const gate=all.find(node=>node.type==='ProfileSignIn');
  const action=nodes(gate).find(node=>node.type==='ActionLink'&&node.props.message==='Sign in');
  assert.equal(action.props.href,customerAppLinkHref('/account','/transporter?handle=long-company'));
 }
});
test('hiding demo profiles clears their details and offers a way back to discovery',()=>{
 const view=screen('../src/screens/transporter.tsx',{...publicProvider,exampleAccount:true},{
  useAccount:()=>({busy:false,session:{state:'ACTIVE',user:{role:'CUSTOMER',id:'buyer',hideExamples:true}}}),
  useLocalSearchParams:()=>({handle:publicProvider.handle})
 });
 const tree=view.default(),all=nodes(tree);
 assert.ok(!renderedText(tree).includes(publicProvider.name));
 assert.ok(!all.some(node=>node.type==='ExternalButton'||node.type==='ProviderFleetMap'));
 const action=all.find(node=>node.type==='ActionLink'&&node.props.message==='Discover Transporters');
 assert.equal(action.props.href,'/?view=directory');
});

test('guest partner context verifies the managed Dispatch roster, never the URL or a private API',async()=>{
 const item={handle:publicProvider.handle,name:'Example fleet',vehicleCount:3};
 for(const origin of ['partners','capacity']){
  for(const [result,connected,canAdd] of [[true,true,false],[false,false,true],[null,false,false]]){
   let checked=null,cleanup;const paths=[];
   const view=screen('../src/screens/transporter.tsx',{...publicProvider,exampleAccount:true,directoryHistory:{brokers:0,deliveries:0}},{
    useAccount:()=>({busy:false,session:null}),useLocalSearchParams:()=>({handle:item.handle,origin}),
    useState:initial=>initial===null?[checked,next=>{checked=next;}]:[initial,()=>{}],
    useFocusEffect:run=>{if(!cleanup)cleanup=run();},AppState:{addEventListener(){return {remove(){}};}},
    hasPreviewDispatchVehicle:async(base,handle,signal)=>{paths.push(handle);assert.equal(signal.aborted,false);if(result===null)throw Error();return result;},
   }).default;
   const before=nodes(view());
   assert.equal(before.some(node=>node.props?.message==='Add to Network'||node.text==='Connected'),false);
   await new Promise(resolve=>setImmediate(resolve));
   const all=nodes(view());
   assert.deepEqual(paths,[item.handle]);
   assert.equal(all.some(node=>node.text==='Connected logistics teams'),!connected);
   assert.equal(all.some(node=>node.text==='Connected'),connected);
   assert.equal(all.some(node=>node.props?.message==='Add to Network'),canAdd);
   assert.equal(all.find(node=>node.type==='ProviderFleetMap')?.props.canConnect,canAdd);
   const dispatch=all.find(node=>node.props?.message==='Show vehicles on map');
   assert.equal(Boolean(dispatch),connected);
   if(dispatch)assert.deepEqual(dispatch.props.href,{pathname:'/',params:{view:'private',provider:item.handle}});
   cleanup();
  }
 }
});

test('guest partner list keeps device blocks and links each visible handle without carrying private identifiers',()=>{
 const item={name:'Abay Logistics',handle:'abay',vehicleCount:3};
 const items=[item,{...item,handle:'blocked'},{...item,handle:'other'}];
 const ports={...host,TextInput:'TextInput',FlatList:'FlatList',Copy:'Copy',useState:()=>['@a',()=>{}],
  usePublicQuery(path,parse){assert.equal(path,'/api/public/capacity/providers');return {data:parse({items})};},
 };
 const {DispatchPartners}=compile('../src/components/dispatch-partners.tsx',{...ports,demoDispatchProviders});
 const tree=DispatchPartners({blocked:['blocked']});
 const list=nodes(tree).find(node=>node.type==='FlatList');
 assert.deepEqual(list.props.data,[item]);
 assert.deepEqual(nodes(list.props.renderItem({item})).filter(node=>node.type==='Link').map(node=>node.props.href),[
  {pathname:'/transporter',params:{handle:item.handle,origin:'partners'}},
  {pathname:'/',params:{view:'private',provider:item.handle}},
 ]);
 const all=compile('../src/components/dispatch-partners.tsx',{...ports,demoDispatchProviders,useState:()=>['',()=>{}]}).DispatchPartners({blocked:['blocked']});
 assert.deepEqual(nodes(all).find(node=>node.type==='FlatList').props.data.map(row=>row.handle),['abay','other']);
});
