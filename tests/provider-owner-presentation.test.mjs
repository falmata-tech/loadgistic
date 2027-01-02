import {driverPreferredCoverage,tripTimestamp} from '../src/lib/trip-plan.ts';
import {localOffer} from '../src/lib/local-availability.js';
import {preferredCoverageGroupLabel} from '../src/lib/capacity-coverage-label.js';
import {customerLinkGuide} from '../src/lib/tracking-sessions/customer-links.ts';
import {verificationWorkspaceLocation,verificationWorkspacePath} from '../src/lib/workspace-form-navigation.js';
import {capacityReadUnavailable} from '../src/lib/provider-capacity.js';
import {documentReviewSummary} from '../src/lib/verification-summary.js';
import {locationWarning} from '../apps/mobile/src/location/freshness.ts';
import {formatWeekdayDate,shiftDate,todayDate} from '../src/lib/date-calendar.js';
import {capacitySetupSteps,nextCapacitySetup} from '../src/lib/capacity-setup.js';
import {capacityCoverageLabel} from '../src/lib/capacity-coverage-label.js';
import {locationOutOfDate} from '../src/lib/domain.js';
import {localizedSavedUpdate} from '../src/lib/i18n/update-label.js';
import {locationAreaLabel} from '../src/lib/i18n/location-area-label.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {workspaceCapabilities} from '../apps/mobile/src/navigation/destinations.ts';
import {aboutDestination,accountSections,hasWorkspace,activeDestination,isWorkspace,navigationTarget,phoneDestinations,publicDestinations,workspaceDestinations,workspaceRoleLabel} from '../apps/mobile/src/navigation/destinations.ts';
import {fleetDriverEditorKey} from '../apps/mobile/src/navigation/current-driving-pair.ts';
import {customerFleetRoster,customerFleetSelection,customerLinkUuid} from '../apps/mobile/src/navigation/customer-app-link.ts';
import {ApiError} from '../apps/mobile/src/api/response.ts';
import {currentCapacityLocation} from '../apps/mobile/src/api/capacity.ts';
import {providerHomeTab,providerHomeTabs,providerWorkspaceCapabilities} from '../src/lib/provider-workspace.js';
import {paginateResults} from '../src/lib/pagination.js';
import {fleetPublicationLabel,fleetRosterFilters,fleetRosterParams,fleetVehicleMatches} from '../src/lib/fleet-roster.js';
import {capacityLocationSource,selectedCapacityLocation,selectedCapacityFix} from '../src/lib/capacity-location-selection.js';
import {locationSourceLabel,capacityPositionSourceLabel} from '../src/lib/location-source.js';
import {availableSpacePercent,emptyShipmentPreferenceLabel,plannedSpaceSummary,routeReportTime} from '../src/lib/capacity-space-estimate.js';
import {capacityLoadPreference} from '../src/lib/capacity-load-preferences.js';
import {CAPACITY_FILTER_CHOICES,capacityFilterRecord,canonicalCapacityFilters} from '../src/lib/capacity-filter-values.js';

// Run the actual presentation/submit handlers. Database authority, HTTP adapters,
// native rendering and browser pixels have their own focused checks.
test('saved dispatch deadlines wake at PostgreSQL precision and retain the explicit zone',()=>{
 const ms=Date.parse('2027-01-01T10:00:12.588Z');
 assert.equal(tripTimestamp('2027-01-01T10:00:12.588123+00:00'),ms);
 assert.equal(tripTimestamp('2027-01-01T13:00:12.5881+03:00'),ms);
 assert.equal(tripTimestamp('2027-01-01T10:00:12.588999Z'),ms);
 for(const value of ['2027-01-01T10:00:12.588123','2027-02-31T10:00:12.588123Z','2027-01-01T10:00:12.5881234Z']){
  assert.ok(Number.isNaN(tripTimestamp(value)));
 }
});

function runtime({trackEffects=false}={}){
 const stores=new Map(),pendingEffects=[];let slots=[],cursor=0;
 const React={createElement:(type,props,...children)=>({type,key:props?.key,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const hooks={useState:initial=>{const state=slots,index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useMemo:compute=>compute(),useCallback:value=>value,useEffect(){},useId:()=> 'scoped-field'};
 if(trackEffects)hooks.useEffect=(callback,deps)=>{
  const state=slots,index=cursor++,previous=state[index];
  if(!previous||!deps||deps.some((value,index)=>value!==previous.deps?.[index])){
   state[index]={deps};pendingEffects.push(()=>{previous?.cleanup?.();state[index].cleanup=callback();});
  }
 };
 Object.assign(React,hooks);
 const hosts=Object.fromEntries(['Localized','Text','View','Pressable','AppIcon','Button','Copy','ErrorText','Link','KeyRound','FileText','ShieldCheck','BadgeCheck','Check','Truck','Page','Title','Card','Field','ActivityIndicator','Image','Modal','ScrollView','Switch','SafeAreaView','Redirect','SubmittedDocuments','WorkspaceSection','WorkspaceTabs','WorkspaceTaskHeader','WorkspaceFact','WorkspaceAction','TruckControls','Documents','CapacityManagement','VehicleLifecycle','DriverContact','TrailerSetup','FleetInvitation','PublicCapacityMap','FleetDevices','TruckLocationSource','CapacityLocationMap','LocateFixed','Power','PowerOff','CapacityForm','CargoSpacePhoto','ProviderCargoSpacePhoto'].map(name=>[name,name]));
 const common={NavigationLink:'Link',WorkspaceFilterForm:'WorkspaceFilterForm',PracticeLink:'PracticeLink',PracticeEntry:'PracticeEntry',useCapacityPhoneLocation:()=>({refreshing:false,refreshLocation:async()=>{}}),DisplayDate:({value})=>formatWeekdayDate(value,'en'),formatWeekdayDate,shiftDate,todayDate,ownerMapRoutes:()=>[],capacitySetupSteps,nextCapacitySetup,useLocalSearchParams:()=>({}),capacityCoverageLabel,localizedSavedUpdate,locationOutOfDate,CapacityCoverageIndicators:'CoverageIndicators',ExampleVisibilitySetting:'ExampleVisibilitySetting',React,...hooks,...hosts,availableSpacePercent,emptyShipmentPreferenceLabel,plannedSpaceSummary,routeReportTime,capacityLoadPreference,workspaceCapabilities,workspaceRoleLabel,fleetDriverEditorKey,customerFleetRoster,customerFleetSelection,palette:{ink:'#0b1d3a',blue:'#155eef',muted:'#526375',border:'#cbd5e1'},apiOrigin:'http://local.test',StyleSheet:{create:value=>value},useLanguage:()=>({t:(message,values={})=>message.replace(/\{(\w+)\}/g,(match,key)=>String(values[key]??match))}),styles:new Proxy({},{get:(_value,key)=>key})};
 Object.assign(common,{customerLinkGuide,DatePicker:"DatePicker",locationWarning,fleetPublicationLabel,fleetRosterFilters,fleetRosterParams,fleetVehicleMatches,customerLinkUuid,locationAreaLabel,ApiError,Search:'Search'});
 common.useFileSelection=()=>{const [file,setFile]=hooks.useState(null);return {file,setFile};};
 function compile(path,ports={}){const file=readFileSync(path,'utf8'),parsed=ts.createSourceFile(path,file,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={},args={...common,...ports};if(/\bconst styles\s*=/.test(source))delete args.styles;new Function(...Object.keys(args),'exports',code)(...Object.values(args),exports);return exports;}
 function resolve(tree,path='root'){if(Array.isArray(tree))return tree.map((child,index)=>resolve(child,`${path}/${index}`));if(!tree||typeof tree!=='object')return tree;if(typeof tree.type==='function'){const key=`${path}:${tree.type.name}:${tree.key||''}`;slots=stores.get(key)||[];stores.set(key,slots);cursor=0;return resolve(tree.type(tree.props),`${key}/children`);}return{...tree,props:{...tree.props,children:resolve(tree.props.children,`${path}/children`)}};}
 Object.assign(common,{FleetShifts:'FleetShifts',driverPreferredCoverage,localOffer,preferredCoverageGroupLabel, DriverPreferredReview:'DriverPreferredReview'});
 common.useTripTimeReached=compile('src/lib/use-trip-time-reached.ts',{tripTimestamp}).useTripTimeReached;
 common.DriverSignalTools=compile('src/components/driver-signal-tools.tsx',
  {useTranslation:()=>({t:s=>s}),...Object.fromEntries(['Gauge','CalendarDays','MapPinned','Repeat2','Camera','Shield','Power','PowerOff'].map(icon=>[icon,icon]))}).DriverSignalTools;
 common.WorkspaceTaskPane=compile('apps/mobile/src/components/workspace-task.tsx',{useEffect:callback=>callback()}).WorkspaceTaskPane;
 return{compile,render:(component,props={})=>resolve(React.createElement(component,props)),flushEffects(){while(pendingEffects.length)pendingEffects.shift()();}};
}
const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
const find=(tree,type,match=()=>true)=>nodes(tree).find(node=>node.type===type&&match(node));
const settle=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const publication={canPublish:false,liveTruckCount:1,qualifyingTruckCount:0,qualifyingOwnershipCount:0,qualifyingLicenceCount:0};
const blank={verified:false,reviewedAt:null,expiresOn:null};

function pickerSheet(view,compact=false){
 return view.compile('apps/mobile/src/components/picker-sheet.tsx',{
  Platform:{OS:'android'},KeyboardAvoidingView:'KeyboardAvoidingView',
  useSheetViewport:()=>({maxHeight:compact?260:530,compact,wide:false})
 }).PickerSheet;
}

test('native city lookup keeps the field and close in reach through retries and returns the selected city',async()=>{
 const view=runtime({trackEffects:true}),requests=[],chosen=[];
 const city={label:'Adama, Ethiopia',placeRef:'city:123',coordinate:[39.3,8.5]};
 const {PlacePicker}=view.compile('apps/mobile/src/components/place-picker.tsx',{
  PickerSheet:pickerSheet(view,true),TextInput:'TextInput',LoadingSpinner:'Spinner',
  apiRequest:async path=>{requests.push(path);if(requests.length===1)throw Error('Could not find cities.');return {results:[{...city,context:'Oromia'}]};}
 });
 const render=()=>{const tree=view.render(PlacePicker,{label:'Origin',scope:'city',value:{label:'',placeRef:''},onChange:place=>chosen.push(place)});view.flushEffects();return tree;};
 find(render(),'Button').props.onPress();
 let tree=render();
 const field=find(tree,'TextInput'),scroll=find(tree,'ScrollView'),close=find(tree,'Pressable',node=>node.props.accessibilityLabel==='Close');
 assert.equal(field.props.accessibilityLabel,'Search cities');
 assert.equal(scroll.props.keyboardShouldPersistTaps,'handled');
 assert.ok(close&&!nodes(scroll).includes(close)&&!nodes(scroll).includes(field));
 field.props.onChangeText('Adama');
 assert.ok(find(render(),'Spinner'));
 await new Promise(resolve=>setTimeout(resolve,320));
 tree=render();
 find(find(tree,'ScrollView'),'Button',node=>node.props.message==='Retry').props.onPress();
 assert.ok(find(render(),'Spinner'));
 await new Promise(resolve=>setTimeout(resolve,320));
 assert.deepEqual(requests,Array(2).fill('/api/mobile/places?q=Adama&scope=city'));
 find(render(),'Pressable',node=>node.props.accessibilityLabel==='Adama, Ethiopia, Oromia').props.onPress();
 assert.deepEqual(chosen,[city]);assert.equal(find(render(),'Modal'),undefined);
});

test('provider Home opens authorized work and preserves explicit directory links',()=>{
 for(const [capabilities,ids,work] of [
  [{drivesTruck:true,canManageFleet:true},['capacity','vehicles'],'capacity'],
  [{drivesTruck:false,canManageFleet:true},['vehicles'],'vehicles'],
  [{drivesTruck:true,canManageFleet:false},['capacity'],'capacity'],
  [{drivesTruck:false,canManageFleet:false},[],'network'],
 ]){
  assert.deepEqual(providerHomeTabs(capabilities).map(tab=>tab.id),ids);
  assert.equal(providerHomeTab(capabilities,'market'),'market');
  assert.equal(providerHomeTab(capabilities),work);
  assert.equal(providerHomeTab(capabilities,'unknown'),work);
  for(const id of ids)assert.equal(providerHomeTab(capabilities,id),id);
  if(!capabilities.canManageFleet)assert.notEqual(providerHomeTab(capabilities,'vehicles'),'vehicles');
 }
});

test('web labels publication separately from live tracking and explains when external access is paused',()=>{
 const view=runtime(),ui=view.compile('src/components/truck-authority.tsx');
 const draft=view.render(ui.TruckPublicationControl,{vehicleId:'truck',state:'DRAFT'});
 assert.equal(find(draft,'button').props.disabled,undefined);
 assert.equal(find(draft,'form').props.action,'/api/fleet/vehicles/truck/publication');
 assert.equal(find(draft,'input',node=>node.props.name==='state').props.value,'LIVE');
 const live=view.render(ui.TruckPublicationControl,{vehicleId:'truck',state:'LIVE'});
 assert.equal(find(live,'input',node=>node.props.name==='state').props.value,'DRAFT');
 assert.ok(find(live,'Text',node=>node.props.message==='Published'));
 assert.ok(find(draft,'Text',node=>node.props.message==='Draft'));
 assert.ok(find(live,'Text',node=>node.props.message==='Vehicle visibility follows its verification and sharing settings.'));
 const restricted=view.render(ui.TruckPublicationControl,{vehicleId:'truck',state:'LIVE',externallyShareable:false});
 assert.ok(find(restricted,'Text',node=>node.props.message==='Private vehicle'));
 assert.equal(find(restricted,'Text',node=>node.props.message==='Published'),undefined);
 assert.equal(find(restricted,'input',node=>node.props.name==='state').props.value,'DRAFT');
 assert.equal(view.render(ui.VehicleSharingNotice,{hidden:false}),null);
 const notice=view.render(ui.VehicleSharingNotice,{hidden:true,documentsHref:'/app/fleet/truck?view=documents'});
 assert.ok(find(notice,'Text',node=>node.props.message==='This vehicle stays private until ownership or permission to use it is verified.'));
 assert.equal(find(notice,'Link').props.href,'/app/fleet/truck?view=documents');
});
function documentDisclosure(view){
 const {DisclosureSummary}=view.compile('src/components/disclosure-summary.tsx',{ChevronDown:'ChevronDown'});
 return {DisclosureSummary,disclosure:{trigger:'trigger',badge:'badge'}};
}
test('document groups and individual review states disclose existing evidence without file links',()=>{
 const view=runtime(),shared=documentDisclosure(view);
 const icons=Object.fromEntries(['Building2','CalendarClock','FileCheck2','IdCard','MapPinned','Minus','Shield','Star'].map(name=>[name,name]));
 const {VerificationBadges}=view.compile('src/components/verification-badges.tsx',{...shared,...icons});
 const {TruckDocumentSummary}=view.compile('src/components/truck-document-summary.tsx',{...shared,documentReviewSummary,VerificationBadges});
 const badges=[{type:'VEHICLE_OWNERSHIP',verified:true,reviewedAt:'2026-10-14'},{type:'VEHICLE_AUTHORIZATION',verified:false,expired:true,expiresOn:'2026-10-14'}];
 const group=view.render(TruckDocumentSummary,{label:'Vehicle documents',badges});
 const summaries=nodes(group).filter(node=>node.type==='summary');
 assert.equal(summaries.length,3);
 for(const summary of summaries){
  assert.match(summary.props.className,/\bapp-disclosure-summary\b/);
  assert.equal(find(summary,'ChevronDown').props['aria-hidden'],'true');
 }
 assert.deepEqual(find(summaries[0],'Text',node=>node.props.values).props.values,{reviewed:1,total:2});
 assert.ok(find(summaries[1],'Text',node=>node.props.message==='Loadgistic reviewed'));
 assert.ok(find(summaries[2],'Text',node=>node.props.message==='Expired'));
 assert.equal(nodes(group).filter(node=>node.type==='Text'&&node.props.message==='Expired').length,1);
 assert.ok(find(group,'Text',node=>node.props.message==='Expires '));
 assert.equal(find(group,'a'),undefined);
 const rows=view.render(VerificationBadges,{badges,rows:true,reviewCount:2,averageRating:4});
 assert.equal(nodes(rows).filter(node=>node.type==='summary').length,2);
 assert.ok(find(find(rows,'summary'),'Text',node=>node.props.message==='Verified'));
 assert.ok(find(rows,'Star'));
});
test('truck badges follow reviewed facts rather than declared use, and financing never claims ownership',()=>{
 const view=runtime(),ui=view.compile('src/components/truck-authority.tsx',documentDisclosure(view));
 let tree=view.render(ui.TruckAuthorityBadges,{authority:{ownership:blank,permission:blank,operatingLicence:{...blank,holderBasis:'FINANCED'},useBasis:'OWNED'}});assert.ok(find(tree,'Text',node=>node.props.message==='Vehicle authority not verified'));assert.ok(find(tree,'FileText'));assert.equal(find(tree,'ShieldCheck'),undefined);assert.equal(find(tree,'Text',node=>node.props.message==='Ownership verified'),undefined);assert.equal(find(tree,'Text',node=>node.props.message==='Permission to use verified'),undefined);
 tree=view.render(ui.TruckAuthorityBadges,{authority:{ownership:blank,permission:blank,operatingLicence:{verified:true,reviewedAt:'2026-10-14',expiresOn:'2027-10-14',holderBasis:'FINANCED'}}});assert.ok(find(tree,'Text',node=>node.props.message==='Financed · licence reviewed'));assert.equal(find(tree,'Text',node=>node.props.message==='Ownership verified'),undefined);
 assert.ok(find(find(tree,'summary'),'ChevronDown'));
 assert.ok(find(tree,'Text',node=>node.props.message==='Reviewed '));
 assert.ok(find(tree,'Text',node=>node.props.message==='Expires '));
 tree=view.render(ui.TruckAuthorityBadges,{authority:{ownership:{...blank,verified:true},permission:{...blank,verified:true},operatingLicence:blank}});assert.ok(find(tree,'Text',node=>node.props.message==='Ownership verified'));assert.ok(find(tree,'Text',node=>node.props.message==='Permission to use verified'));
 assert.equal(find(tree,'details'),undefined,'There is no date to expand');
});
test('profile summary consumes full authoritative counts and does not add financing twice',()=>{
 const view=runtime(),ui=view.compile('src/components/truck-authority.tsx'),summary={total:7,ownershipVerified:2,operatingLicenceVerified:2,permissionVerified:1,notYetVerified:2,financedVerified:1};
 const tree=view.render(ui.ProviderTruckSummary,{summary});assert.equal(find(tree,'Text',node=>node.props.message==='{count} vehicles').props.values.count,7);
 assert.deepEqual(nodes(tree).filter(node=>node.type==='Text'&&node.props.values).map(node=>node.props.values.count),[7,2,2,1,2]);assert.equal(view.render(ui.ProviderTruckSummary,{}),null);
});
test('native publication waits for the exact saved operation and cannot duplicate an in-flight write',async()=>{
 const view=runtime(),writes=[];let release;const pending=new Promise(resolve=>{release=resolve;});let reloads=0;
 const ui=view.compile('apps/mobile/src/components/truck-authority.tsx',{useAccount:()=>({request:async(path,body)=>{writes.push({path,body});await pending;}})});
 const props={vehicleId:'truck',state:'DRAFT',publication:{...publication,canPublish:true,qualifyingTruckCount:1},onSaved:async()=>{reloads++;}};
 let tree=view.render(ui.TruckPublicationControl,props);find(tree,'Button').props.onPress();find(tree,'Button').props.onPress();assert.deepEqual(writes,[{path:'/api/mobile/fleet/publication',body:{vehicleId:'truck',state:'LIVE'}}]);assert.equal(reloads,0);release();await settle();assert.equal(reloads,1);
 tree=view.render(ui.TruckPublicationControl,{...props,state:'LIVE',publication});assert.equal(find(tree,'Button').props.message,'Move to draft');find(tree,'Button').props.onPress();await settle();assert.equal(writes[1].body.state,'DRAFT');
});
test('native publication keeps document access and withdrawal available on a live private vehicle',()=>{
 const view=runtime(),ui=view.compile('apps/mobile/src/components/truck-authority.tsx',{useAccount:()=>({request:async()=>{}})});
 let opened=0;
 const props={vehicleId:'truck',openDocuments:()=>{opened++;},onSaved:async()=>{}};
 let tree=view.render(ui.TruckPublicationControl,{...props,state:'DRAFT',externallyShareable:false});
 assert.equal(find(tree,'Button').props.message,'Go live');
 assert.equal(find(tree,'Copy').props.message,'This vehicle is saved privately. Take it live to report capacity.');
 tree=view.render(ui.TruckPublicationControl,{...props,state:'LIVE',externallyShareable:true});
 assert.equal(find(tree,'Copy').props.message,'Vehicle visibility follows its verification and sharing settings.');
 tree=view.render(ui.TruckPublicationControl,{...props,state:'LIVE',externallyShareable:false});
 assert.ok(find(tree,'Text',node=>node.props.children.includes('Private vehicle')));
 assert.equal(find(tree,'Copy').props.message,'This vehicle stays private until ownership or permission to use it is verified.');
 assert.ok(find(tree,'Button',node=>node.props.message==='Move to draft'));
 find(tree,'Button',node=>node.props.message==='Vehicle documents').props.onPress();
 assert.equal(opened,1);
 let badge=view.render(ui.TruckAuthorityBadges,{authority:{ownership:blank,permission:blank,operatingLicence:blank}});assert.ok(nodes(badge).some(node=>node.type==='Text'&&node.props.children?.includes('Vehicle authority not verified')));assert.equal(nodes(badge).some(node=>node.type==='Text'&&node.props.children?.includes('Ownership verified')),false);
 badge=view.render(ui.TruckAuthorityBadges,{authority:{ownership:blank,permission:blank,operatingLicence:{verified:true,reviewedAt:'2026-10-14',expiresOn:'2027-10-14',holderBasis:'FINANCED'}}});assert.ok(nodes(badge).some(node=>node.type==='Text'&&node.props.children?.includes('Financed · licence reviewed')));assert.equal(nodes(badge).some(node=>node.type==='Text'&&node.props.children?.includes('Ownership verified')),false);
});
test('native publication denial remains an error and does not claim the truck went live',async()=>{
 const view=runtime();let reloads=0;const ui=view.compile('apps/mobile/src/components/truck-authority.tsx',{useAccount:()=>({request:async()=>{throw Error('Provider verification is required.');}})}),props={vehicleId:'truck',state:'DRAFT',publication:{...publication,canPublish:true,qualifyingTruckCount:1},onSaved:async()=>{reloads++;}};
 let tree=view.render(ui.TruckPublicationControl,props);find(tree,'Button').props.onPress();await settle();tree=view.render(ui.TruckPublicationControl,props);assert.equal(find(tree,'ErrorText').props.message,'Provider verification is required.');assert.equal(find(tree,'Button').props.message,'Go live');assert.equal(reloads,0);
});
test('native fleet route keeps validated record links scoped and returns to the Home roster',()=>{
 const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
 const account={session:{state:'ACTIVE',user:{id:'owner',role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true}}};
 const data={canManage:true,canAddTruck:true,publication,vehicles:[{id,make:'Isuzu',model:'NPR',configuration:'Mini Box Truck'}],
  drivers:[],retired:[],invitations:[],configurations:[],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const params={},view=runtime(),requests=[],returns=[];
 const FleetScreen=view.compile('apps/mobile/src/screens/fleet.tsx',{useAccount:()=>account,useLocalSearchParams:()=>params,router:{replace:path=>returns.push(path)},
  useAccountQuery:path=>{requests.push(path);return {data,error:''};},ProviderPublicationNotice:'ProviderPublicationNotice',
  TruckAuthorityBadges:'TruckAuthorityBadges',TruckPublicationControl:'TruckPublicationControl'}).default;
 const screen=view.compile('apps/mobile/src/app/(workspace)/fleet.tsx',{FleetScreen,useLocalSearchParams:()=>params}).default;
 assert.equal(find(view.render(screen),'Redirect').props.href,'/account?tab=vehicles');
 params.view='documents';
 assert.equal(find(view.render(screen),'Redirect').props.href,'/link-unavailable');
 params.id=id;params.view='unsupported';
 assert.equal(find(view.render(screen),'Redirect').props.href,'/link-unavailable');
 assert.deepEqual(requests,[]);
 params.view='documents';
 let tree=view.render(screen);
 assert.equal(find(tree,'WorkspaceTaskHeader').props.title,'Isuzu NPR');
 assert.equal(find(tree,'WorkspaceTabs').props.value,'DOCUMENTS');
 assert.equal(find(tree,'Documents').props.scope.id,id);
 find(tree,'WorkspaceTaskHeader').props.onBack();
 assert.deepEqual(returns,['/account?tab=vehicles']);
 params.id=other;tree=view.render(screen);
 assert.equal(find(tree,'Copy').props.message,'This link cannot be opened');
 assert.equal(find(tree,'WorkspaceTaskHeader').props.backMessage,'Back to vehicles');
 assert.equal(find(tree,'Documents'),undefined);
 assert.deepEqual(requests,[`/api/mobile/fleet?view=vehicle&id=${id}`,`/api/mobile/fleet?view=vehicle&id=${other}`]);
});
test('native fleet adds one financed Draft and refreshes the roster after a lost readback',async()=>{
 const view=runtime(),writes=[];let confirmed=false,reads=0;
 const account={session:{state:'ACTIVE',user:{id:'owner',role:'DRIVER',operatingModel:'SELF_MANAGED_DRIVER',ownsProviderAccount:true,canManageFleet:true,drivesTruck:true},access:{granted:true}},request:async(path,body)=>{writes.push({path,body});return {ok:true,id:'16000000-0000-4000-8000-000000000001'};}};
 const data={canManage:true,canAddTruck:true,canManageDrivers:true,singleTruck:false,publication,vehicles:[],drivers:[],retired:[],invitations:[],configurations:[{name:'Pickup truck',image:'/pickup.jpg'}],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const {ConfigurationSheet}=view.compile('apps/mobile/src/components/configuration-sheet.tsx',{PickerSheet:pickerSheet(view)});
 const screen=view.compile('apps/mobile/src/screens/fleet.tsx',{ConfigurationSheet,useAccount:()=>account,useAccountQuery:()=>({data,error:'',reload:async()=>{},reloadConfirmed:async()=>{reads++;return confirmed;}}),ProviderPublicationNotice:'ProviderPublicationNotice',TruckAuthorityBadges:'TruckAuthorityBadges',TruckPublicationControl:'TruckPublicationControl'}).default;
 let tree=view.render(screen);
 find(tree,'Button',node=>node.props.message==='Add vehicle').props.onPress();
 tree=view.render(screen);
 assert.equal(find(tree,'Button',node=>node.props.message==='Add vehicle').props.disabled,true);
 find(tree,'Button',node=>node.props.message==='I am buying this vehicle through financing').props.onPress();
 find(tree,'Field',node=>node.props.message==='Make').props.onChangeText('Make');
 find(tree,'Field',node=>node.props.message==='Model').props.onChangeText('Model');
 find(tree,'Field',node=>node.props.message==='Plate number').props.onChangeText('Plate');
 find(tree,'Button',node=>node.props.label==='Choose vehicle type').props.onPress();
 tree=view.render(screen);
 assert.ok(find(tree,'Modal').props.transparent);
 find(tree,'Pressable',node=>node.key==='Pickup truck').props.onPress();
 tree=view.render(screen);
 assert.equal(find(tree,'Modal'),undefined);
 find(tree,'Button',node=>node.props.message==='Add vehicle').props.onPress();
 await settle();
 assert.equal(writes.length,1);assert.equal(writes[0].body.action,'ADD_TRUCK');assert.equal(writes[0].body.useBasis,'FINANCED');assert.equal(writes[0].body.cargoConfiguration,'Pickup truck');assert.equal('driverId'in writes[0].body,false);assert.equal('state'in writes[0].body,false);
 tree=view.render(screen);assert.equal(reads,1);
 assert.equal(find(tree,'ErrorText').props.message,'Your change is saved. Refresh to load the updated details.');
 assert.equal(find(tree,'Button',node=>node.props.message==='Add vehicle'),undefined);
 confirmed=true;find(tree,'Button',node=>node.props.message==='Refresh').props.onPress();await settle();
 tree=view.render(screen);assert.equal(reads,2);assert.equal(writes.length,1);
 assert.equal(find(tree,'WorkspaceTabs'),undefined);
 const driverTools=find(tree,'Button',node=>node.props.message==='Drivers');
 assert.equal(driverTools.props.secondary,true);
 assert.equal(find(tree,'Button',node=>node.props.message==='GPS devices').props.secondary,true);
 driverTools.props.onPress();tree=view.render(screen);
 assert.equal(find(tree,'WorkspaceTaskHeader').props.title,'Drivers');
 find(tree,'WorkspaceTaskHeader').props.onBack();tree=view.render(screen);
 assert.ok(find(tree,'Button',node=>node.props.message==='Drivers'));
});
test('native fleet checks the Drivers roster after an uncertain create without repeating the write',async()=>{
 const view=runtime(),writes=[];let reads=0;
 const account={session:{state:'ACTIVE',user:{id:'owner',role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true},access:{granted:true}},request:async(path,body)=>{writes.push({path,body});throw new ApiError(0,'REQUEST_TIMEOUT','Timed out.');}};
 const data={canManage:true,canAddTruck:true,canManageDrivers:true,singleTruck:false,publication,vehicles:[],drivers:[],retired:[],invitations:[],configurations:[],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const screen=view.compile('apps/mobile/src/screens/fleet.tsx',{useAccount:()=>account,useAccountQuery:()=>({data,error:'',reload:async()=>{},reloadConfirmed:async()=>{reads++;return true;}}),ProviderPublicationNotice:'ProviderPublicationNotice'}).default;
 let tree=view.render(screen);find(tree,'WorkspaceTabs').props.onChange('DRIVERS');tree=view.render(screen);
 find(tree,'Button',node=>node.props.message==='Add driver').props.onPress();tree=view.render(screen);
 for(const [message,value] of [['Driver name','Synthetic driver'],['Driver email','driver@example.test'],['Phone number','+251900000000']])find(tree,'Field',node=>node.props.message===message).props.onChangeText(value);
 tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Add driver').props.onPress();await settle();tree=view.render(screen);
 assert.equal(writes.length,1);assert.equal(writes[0].body.action,'ADD_DRIVER');assert.equal(reads,0);
 assert.equal(find(tree,'Button',node=>node.props.message==='Add driver'),undefined);
 find(tree,'Button',node=>node.props.message==='Refresh').props.onPress();await settle();tree=view.render(screen);
 assert.equal(writes.length,1);assert.equal(reads,1);assert.equal(find(tree,'WorkspaceTabs').props.value,'DRIVERS');
 assert.ok(find(tree,'Copy',node=>node.props.children.includes('Could not confirm the fleet change. Check the roster before adding again.')));
});
test('native self-managed fleet blocks a second Draft in active, retired and stale Add views',()=>{
 const view=runtime();
 const account={session:{state:'ACTIVE',user:{id:'owner',role:'DRIVER',operatingModel:'SELF_MANAGED_DRIVER',ownsProviderAccount:true,canManageFleet:true},access:{granted:true}}};
 const retired=[{id:'retired',label:'Retired Work Truck'}],vehicles=[{id:'active',make:'Current',model:'Truck',configuration:'Pickup truck',image:'/pickup.jpg',publicationState:'DRAFT'}];
 let data={canManage:true,canAddTruck:true,canManageDrivers:true,singleTruck:true,vehicles:[],drivers:[],retired,invitations:[],configurations:[],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const screen=view.compile('apps/mobile/src/screens/fleet.tsx',{useAccount:()=>account,useAccountQuery:()=>({data,error:'',reload:async()=>{}})}).default;
 const button=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 let tree=view.render(screen);
 button(tree,'Add vehicle').props.onPress();
 tree=view.render(screen);
 assert.ok(find(tree,'Field',node=>node.props.message==='Plate number'));
 data={...data,canAddTruck:false,vehicles};
 tree=view.render(screen);
 assert.equal(find(tree,'Field',node=>node.props.message==='Plate number'),undefined);
 assert.ok(find(tree,'Copy',node=>node.props.message==='Retire your active vehicle before adding or restoring another one.'));
 assert.equal(button(tree,'Back to vehicles'),undefined,'the task header owns the only back action');
 find(tree,'WorkspaceTaskHeader').props.onBack();
 tree=view.render(screen);
 assert.equal(button(tree,'Add vehicle'),undefined);
 button(tree,'Retired vehicles').props.onPress();
 tree=view.render(screen);
 assert.ok(find(tree,'Text',node=>node.props.children.includes('Retired Work Truck')));
 assert.equal(find(tree,'VehicleLifecycle'),undefined);
 assert.equal(button(tree,'Add vehicle'),undefined);
 data={...data,canAddTruck:true,vehicles:[]};
 tree=view.render(screen);
 assert.ok(find(tree,'VehicleLifecycle',node=>node.props.id==='retired'&&node.props.retired===true));
 assert.ok(button(tree,'Add vehicle'));
});
test('native self-assignment preserves owner authority and omits employee removal controls',async()=>{
 const view=runtime(),writes=[],account={session:{state:'ACTIVE',user:{id:'owner',role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true,drivesTruck:true},access:{granted:true}},request:async(path,body)=>writes.push({path,body})};
 const data={canManage:true,canAddTruck:true,canManageDrivers:true,singleTruck:false,publication,vehicles:[{id:'truck',make:'Make',model:'Model',configuration:'Pickup truck',image:'/pickup.jpg',publicationState:'DRAFT'}],drivers:[{id:'owner',isOwner:true,name:'Owner',phone:'phone',email:'owner@example.test',vehicleId:'truck',canManageCapacity:false,canManageTracking:false}],retired:[],invitations:[],configurations:[],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const screen=view.compile('apps/mobile/src/screens/fleet.tsx',{useAccount:()=>account,useAccountQuery:()=>({data,error:'',reload:async()=>{},reloadConfirmed:async()=>true}),ProviderPublicationNotice:'ProviderPublicationNotice',TruckAuthorityBadges:'TruckAuthorityBadges',TruckPublicationControl:'TruckPublicationControl'}).default;
 let tree=view.render(screen);find(tree,'WorkspaceTabs').props.onChange('DRIVERS');tree=view.render(screen);find(tree,'Pressable',node=>node.props.accessibilityLabel==='Manage driver: Owner').props.onPress();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit assignment and access').props.onPress();tree=view.render(screen);assert.equal(find(tree,'DriverContact'),undefined);assert.equal(find(tree,'Switch',node=>node.props.accessibilityLabel==='Update current capacity'),undefined);find(tree,'Button',node=>node.props.message==='Save assignment and access').props.onPress();await settle();assert.deepEqual(writes,[{path:'/api/mobile/fleet',body:{action:'ASSIGN_DRIVER',driverId:'owner',vehicleId:'truck',canManageCapacity:true,canManageTracking:true}}]);
});
test('signed-in vehicle views offer recovery on failed reads and preserve permission errors',async()=>{
 const user={id:'owner',active:true,role:'TRANSPORTER',organization_id:'fleet',owns_provider_account:true,can_manage_fleet:true,drives_truck:true,current_driver_id:'owner',current_driven_vehicle_id:'mine'};
 for(const file of ['src/components/provider-home.tsx','src/app/app/fleet/[id]/page.tsx']){
  const view=runtime();
  let failure;
  const module=view.compile(file,{
   providerWorkspaceCapabilities,providerHomeTab,providerHomeTabs,canManageProviderVehicles:()=>true,
   requireUser:async()=>user,getWorkspaceAccess:async()=>({granted:true}),
   getProviderCapacityWorkspace:async()=>{if(failure.message!=='CAPACITY_REVIEWS_UNAVAILABLE')throw failure;return {vehicles:[]};},
   readCapacityReviews:async()=>{if(failure.message==='CAPACITY_REVIEWS_UNAVAILABLE')throw failure;return [];},
   capacityReadUnavailable,CapacityWorkspaceRetry:'CapacityWorkspaceRetry'
  });
  const open=()=> (module.ProviderHome||module.default)({params:Promise.resolve({id:'mine'}),searchParams:Promise.resolve({})});
  for(const message of ['SUPABASE_PROVIDER_CAPACITY_WORKSPACE_FAILED','CAPACITY_REVIEWS_UNAVAILABLE']){
   failure=new Error(message);
   assert.equal((await open()).type,'CapacityWorkspaceRetry',file);
  }
  for(const message of ['NOT_AUTHORIZED','NEXT_REDIRECT','unexpected error']){
   failure=new Error(message);
   await assert.rejects(open(),error=>error===failure);
  }
 }
});
test('web driving-owner Home selects their exact driver assignment while fleet-only owners retain the fleet Home',async()=>{
 const view=runtime();let user={id:'owner',active:true,role:'TRANSPORTER',organization_id:'fleet',owns_provider_account:true,can_manage_fleet:true,drives_truck:true,current_driver_id:'owner',current_driven_vehicle_id:'mine'};
 const vehicles=[{id:'employee-truck',assigned_driver:{id:'employee'}},{id:'mine',assigned_driver:{id:'owner'}}],capacities=vehicles.map(vehicle=>({vehicle_id:vehicle.id})),preferredCoverage=vehicles.map(vehicle=>({vehicle_id:vehicle.id}));
 const screen=view.compile('src/components/provider-home.tsx',{providerWorkspaceCapabilities,providerHomeTab,providerHomeTabs,readCapacityReviews:async()=>[],requireUser:async()=>user,getWorkspaceAccess:async()=>({granted:true}),getProviderCapacityWorkspace:async()=>({vehicles,capacities,preferredCoverage,access:{kind:'OWNER',can_manage_capacity:true}}),DriverCapacityHome:'DriverCapacityHome',FleetWorkspace:'FleetWorkspace',redirect(){throw Error('REDIRECT');}}).ProviderHome;
 let tree=await screen({searchParams:Promise.resolve({})}),panel=find(tree,'DriverCapacityHome');assert.ok(panel);assert.equal(find(tree,'Localized',node=>node.props['aria-label']==='Home views'),undefined);assert.deepEqual(panel.props.vehicles.map(vehicle=>vehicle.id),['mine']);assert.deepEqual(panel.props.capacities.map(capacity=>capacity.vehicle_id),['mine']);assert.deepEqual(panel.props.preferredCoverage.map(corridor=>corridor.vehicle_id),['mine']);assert.equal(panel.props.ownsFleet,true);
 assert.equal(panel.props.trackingActorId,'owner');
 const owner=user;
 for(const permission of [true,false]){
  user={...owner,role:'DRIVER',owns_provider_account:false,can_manage_fleet:false,can_manage_tracking:permission,can_manage_capacity:!permission};
  const driver=find(await screen({searchParams:Promise.resolve({})}),'DriverCapacityHome');
  assert.equal(driver.props.trackingActorId,permission?'owner':undefined);
 }
 user=owner;
 vehicles[1].assigned_driver.id='someone-else';tree=await screen({searchParams:Promise.resolve({})});panel=find(tree,'DriverCapacityHome');assert.equal(panel.props.trackingActorId,undefined);assert.deepEqual(panel.props.vehicles,[],'a stale current-truck ID cannot replace proof of the current assigned driver');
 user={...user,drives_truck:false,current_driver_id:null,current_driven_vehicle_id:null};await assert.rejects(screen({searchParams:Promise.resolve({})}),/REDIRECT/);tree=await screen({requested:'vehicles',searchParams:Promise.resolve({})});assert.ok(find(tree,'FleetWorkspace'));
});
test('provider discovery opens the directory independently of private fleet capacity',async()=>{
 const view=runtime(),user={id:'owner',active:true,role:'TRANSPORTER',organization_id:'fleet',drives_truck:true};
 const screen=view.compile('src/components/provider-home.tsx',{providerWorkspaceCapabilities,providerHomeTab,providerHomeTabs,CAPACITY_FILTER_CHOICES,capacityFilterRecord,requireUser:async()=>user,getWorkspaceAccess:async()=>({granted:true}),TransporterDirectory:'Directory',redirect(){throw Error('REDIRECT');}}).ProviderHome;
 const tree=await screen({requested:'market',searchParams:Promise.resolve({})});
 assert.equal(find(tree,'Directory').props.signedIn,true);
 assert.equal(find(tree,'Feed'),undefined);
});

test('web personal-provider fleet lists multiple trucks and opens self-assignment only in its chosen task',async()=>{
 let detailError='NOT_FOUND';
 let retired={items:[],page:1,pageCount:1,total:0};
 const view=runtime(),user={id:'owner',active:true,role:'DRIVER',provider_profile_id:'profile',provider_operating_model:'OWNER_OPERATOR'},vehicles=[{id:'one',make:'Make',model:'One',publication_status:'DRAFT'},{id:'two',make:'Make',model:'Two',publication_status:'DRAFT'}];
 const screen=view.compile('src/components/provider-fleet-workspace.tsx',{requireUser:async()=>user,canManageProviderVehicles:()=>true,getProviderPublication:async()=>publication,getVerificationCenter:async()=>({subjects:[]}),retiredVehiclePage:async()=>retired,pendingFleetInvitations:async()=>[],fleetReturnPath:value=>value,getProviderCapacityWorkspace:async()=>{throw Error('Fleet list unexpectedly read the map workspace');},getFleetVehiclePage:async(_user,options)=>{const matching=vehicles.filter(v=>(!options.vehicleId||v.id===options.vehicleId)&&(!options.filters?.query||v.model.includes(options.filters.query))&&(!options.filters?.publication||v.publication_status===options.filters.publication));return {...paginateResults(matching,options),activeTotal:vehicles.length,capacities:[]};},getFleetDriverPage:async()=>({items:[{id:'owner',is_owner:true,name:'Owner',assigned_vehicle_id:'one',can_manage_capacity:true,can_manage_tracking:true}],page:1,pageCount:1,total:1}),getFleetDriver:async()=>{throw Error(detailError);},paginateResults,selectedCapacityLocation,capacityLocationSource,locationSourceLabel,Clock3:'Clock3',Settings2:'Settings2',Smartphone:'Smartphone',relativeTime:()=>'',vehicleConfigurationImage:()=>'/truck.jpg',ProviderPublicationNotice:'ProviderPublicationNotice',PageHeader:'PageHeader',Flash:'Flash',Pagination:'Pagination',VerificationBadges:'VerificationBadges',StatusPill:'StatusPill',FleetInvitations:'FleetInvitations',FleetDriverContact:'FleetDriverContact',FleetVehicleChoices:'FleetVehicleChoices',Search:'Search',SubjectDocuments:'SubjectDocuments',VehicleLifecycleControl:'VehicleLifecycleControl',WorkspaceTaskDialog:'WorkspaceTaskDialog',List:'List',MapIcon:'Map',FleetDispatchMap:'FleetDispatchMap',readOwnerFleetMap:async()=>[],Truck:'Truck',Eye:'Eye',KeyRound:'KeyRound',Plus:'Plus',Save:'Save',UserRound:'UserRound',Satellite:'Satellite',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',Check:'Check',redirect(){throw Error('Unexpected single-truck redirect');}}).FleetWorkspace;
 let tree=await screen({searchParams:Promise.resolve({})});assert.equal(nodes(tree).filter(node=>node.type==='Link'&&node.props.href?.match(/^\/app\/fleet\/(one|two)\?view=details$/)).length,2);assert.equal(find(tree,'form'),undefined,'opening Fleet shows trucks, not editable driver forms');assert.equal(find(tree,'Text',node=>node.props.message==='Retired trucks'),undefined,'an empty retired-truck section is omitted');
 tree=await screen({searchParams:Promise.resolve({vehicleQuery:'Two',publication:'DRAFT'})});assert.equal(nodes(tree).filter(node=>node.type==='Link'&&node.props.href?.startsWith('/app/fleet/two?')).length,1);assert.equal(nodes(tree).filter(node=>node.type==='Link'&&node.props.href?.startsWith('/app/fleet/one')).length,0);
 tree=await screen({searchParams:Promise.resolve({view:'drivers'})});assert.equal(find(tree,'form'),undefined,'the driver list is read-first');assert.equal(find(tree,'FleetInvitations').props.showAdd,false,'the contextual header owns the only Add driver action');
 tree=await screen({searchParams:Promise.resolve({view:'drivers',driver:'owner'})});assert.equal(find(tree,'FleetDriverContact'),undefined);assert.equal(find(tree,'input',node=>node.props.name==='canManageCapacity').props.value,'on');assert.equal(find(tree,'input',node=>node.props.name==='canManageTracking').props.value,'on');assert.ok(find(tree,'WorkspaceTaskDialog',node=>node.props.triggerLabel==='Edit assignment'));assert.ok(find(tree,'form',node=>node.props.action==='/api/fleet/drivers/owner/permissions'));
 const driverTabs=find(tree,'Localized',node=>node.props.as==='nav'&&node.props['aria-label']==='Driver');
 assert.equal(driverTabs.props['data-navigation-tabs'],'','switching tasks keeps the driver identity and fleet controls visible');
 tree=await screen({searchParams:Promise.resolve({view:'drivers',driver:'owner',task:'contact'})});
 assert.ok(find(tree,'WorkspaceTaskDialog',node=>node.props.triggerLabel==='Edit assignment'),'owner contact links open the valid assignment tab');
 assert.equal(find(tree,'FleetDriverContact'),undefined);
 const vehicle='aaaaaaaa-0000-4000-8000-000000000001',context={view:'drivers',driver:'owner',vehicle,layout:'map',mapVehicle:vehicle,vehicleQuery:'Isuzu'};
 for(const stale of [vehicle,'bad-id']){
  tree=await screen({searchParams:Promise.resolve({...context,vehicle:stale}),basePath:'/app/home/vehicles'});
  assert.ok(find(tree,'Text',node=>node.props.message==='Vehicle unavailable'));
  assert.equal(find(tree,'FleetVehicleChoices'),undefined);
  assert.equal(find(tree,'Link').props.href,'/app/home/vehicles?vehicleQuery=Isuzu&layout=map&mapVehicle='+vehicle);
 }
 vehicles.push({id:vehicle,make:'Isuzu',model:'NPR',plate:'TEST'});
 user.provider_operating_model='FLEET_TRANSPORTER';
 tree=await screen({searchParams:Promise.resolve(context),basePath:'/app/home/vehicles'});
 const target='/app/fleet/'+vehicle+'?vehicleQuery=Isuzu&layout=map&mapVehicle='+vehicle+'&view=details';
 assert.ok(find(tree,'Link',node=>node.props.href===target),'driver task links directly back to the vehicle and filtered map');
 assert.equal(find(tree,'input',node=>node.props.name==='returnTo').props.value,target);
 assert.equal(find(tree,'FleetVehicleChoices').props.selected.id,vehicle);
 vehicles.pop();user.provider_operating_model='OWNER_OPERATOR';
 tree=await screen({searchParams:Promise.resolve({view:'drivers',driver:'foreign'})});assert.ok(find(tree,'Text',node=>node.props.message==='This driver is no longer available in your fleet.'));assert.equal(find(tree,'form'),undefined);
 detailError='SUPABASE_FLEET_DRIVER_DETAIL_FAILED';tree=await screen({searchParams:Promise.resolve({view:'drivers',driver:'off-page'})});assert.ok(find(tree,'Text',node=>node.props.message==='Unable to load driver details. Try again.'));assert.equal(find(tree,'Text',node=>node.props.message==='This driver is no longer available in your fleet.'),undefined);assert.equal(find(tree,'form'),undefined);
 user.provider_operating_model='SELF_MANAGED_DRIVER';
 retired={items:[{id:'retired',make:'Archive',model:'Truck'}],page:2,pageCount:2,total:11};
 tree=await screen({searchParams:Promise.resolve({scope:'retired',retiredPage:'2'}),embedded:true});
 assert.equal(find(tree,'Link',node=>node.props.href==='/app/fleet/new'),undefined);
 assert.equal(find(tree,'div',node=>node.props.className==='headerActions'),undefined);
 assert.equal(find(tree,'VehicleLifecycleControl'),undefined);
 assert.ok(find(tree,'Text',node=>node.props.message==='Retire your active vehicle before adding or restoring another one.'));
 tree=await screen({searchParams:Promise.resolve({vehicleQuery:'Not in registry',publication:'LIVE'}),embedded:true});
 assert.equal(find(tree,'Link',node=>node.props.href==='/app/fleet/new'),undefined);
 vehicles.length=0;
 tree=await screen({searchParams:Promise.resolve({scope:'retired',retiredPage:'2'}),embedded:true});
 assert.ok(find(tree,'Link',node=>node.props.href==='/app/fleet/new'));
 assert.ok(find(tree,'VehicleLifecycleControl',node=>node.props.id==='retired'));
});
test('web truck operating-licence upload asks for expiry and binds the exact truck subject',()=>{
 const view=runtime(),ui=view.compile('src/components/verification-form.tsx',{DatePicker:'DatePicker',FileCheck2:'FileCheck2',FileText:'FileText',Upload:'Upload',useRouter:()=>({refresh(){}})}),props={accountId:'owner',subjects:[{subject_type:'VEHICLE',subject_id:'truck',name:'Truck',type:'Truck',allowed_types:['VEHICLE_OPERATING_LICENSE']}]};
 const tree=view.render(ui.VerificationForm,props);assert.equal(find(tree,'input',node=>node.props.name==='relatedVehicleId').props.value,'truck');assert.equal(find(tree,'DatePicker').props.required,true);assert.ok(find(tree,'Text',node=>node.props.message==='Licence expires'));assert.ok(find(tree,'Text',node=>node.props.message==='Vehicle operating licence'));
});
test('embedded documents retain eligible types and one canonical successful type while changing conditional vehicle fields',()=>{
 const view=runtime(),ui=view.compile('src/components/verification-form.tsx',{DatePicker:'DatePicker',FileCheck2:'FileCheck2',FileText:'FileText',Upload:'Upload',useRouter:()=>({refresh(){}})}),props={accountId:'owner',embedded:true,subjects:[{subject_type:'VEHICLE',subject_id:'truck',name:'Vehicle',type:'Vehicle',allowed_types:['VEHICLE_OWNERSHIP','VEHICLE_AUTHORIZATION','VEHICLE_OPERATING_LICENSE']}]};
 const successfulTypes=tree=>nodes(tree).filter(node=>node.type==='input'&&node.props.name==='verificationType'&&(node.props.type!=='radio'||node.props.checked)).map(node=>node.props.value);
 let tree=view.render(ui.VerificationForm,props);assert.equal(find(tree,'select',node=>node.props.id==='scoped-field-verification-subject'),undefined);assert.equal(find(tree,'strong',node=>node.props.children.includes('Vehicle')).props.children[0],'Vehicle');assert.equal(find(tree,'input',node=>node.props.name==='subjectType').props.value,'VEHICLE');assert.equal(find(tree,'input',node=>node.props.name==='subjectId').props.value,'truck');assert.deepEqual(successfulTypes(tree),['VEHICLE_OWNERSHIP']);assert.equal(find(tree,'select',node=>node.props.name==='verificationType'),undefined);assert.deepEqual(nodes(tree).filter(node=>node.type==='input'&&node.props.name==='verificationType').map(node=>node.props.value),props.subjects[0].allowed_types);assert.equal(find(tree,'DatePicker'),undefined);
 find(tree,'input',node=>node.props.value==='VEHICLE_OPERATING_LICENSE').props.onChange();tree=view.render(ui.VerificationForm,props);assert.deepEqual(successfulTypes(tree),['VEHICLE_OPERATING_LICENSE']);assert.equal(find(tree,'DatePicker').props.required,true);assert.equal(find(tree,'input',node=>node.props.name==='relatedVehicleId').props.value,'truck');
 find(tree,'input',node=>node.props.value==='VEHICLE_OWNERSHIP').props.onChange();tree=view.render(ui.VerificationForm,props);assert.deepEqual(successfulTypes(tree),['VEHICLE_OWNERSHIP']);assert.equal(find(tree,'DatePicker'),undefined);assert.equal(find(tree,'input',node=>node.props.name==='relatedVehicleId'),undefined);
 const single=runtime(),one=single.compile('src/components/verification-form.tsx',{DatePicker:'DatePicker',FileCheck2:'FileCheck2',FileText:'FileText',Upload:'Upload',useRouter:()=>({refresh(){}})});tree=single.render(one.VerificationForm,{...props,subjects:[{...props.subjects[0],allowed_types:['VEHICLE_AUTHORIZATION']}]});assert.deepEqual(successfulTypes(tree),['VEHICLE_AUTHORIZATION']);assert.equal(find(tree,'input',node=>node.props.name==='verificationType').props.type,'hidden');assert.ok(find(tree,'Text',node=>node.props.message==='Permission to use vehicle'));assert.equal(find(tree,'DatePicker').props.required,true);
});
test('verification describes optional documents only for the self-managed vehicle, on web and mobile',async()=>{
 const view=runtime();
 const optional='Verification is optional for your profile and vehicle.';
 for(const [model,expected] of [
  ['SELF_MANAGED_DRIVER',optional],
  ['OWNER_OPERATOR',customerLinkGuide.soloVehicle],
  ['FLEET_TRANSPORTER',customerLinkGuide.vehicle],
 ]){
  const screen=view.compile('apps/mobile/src/screens/documents.tsx',{
   documentSubjects:items=>items,useAccount:()=>({session:{user:{id:'owner',operatingModel:model}}}),
   useAccountQuery:()=>({data:{subjects:[{id:'one',kind:'VEHICLE',allowedTypes:['VEHICLE_OWNERSHIP'],badges:[],pending:0,vehicles:[]}],requests:[]}}),
  }).default;
  const vehicle=view.render(screen,{embedded:true,scope:{kind:'ENTITY',subjectKind:'VEHICLE',id:'one'}});
  assert.ok(find(vehicle,'Copy',node=>node.props.children.includes(expected)),model);
  const web=view.compile('src/app/app/verification/page.tsx',{
   requireUser:async()=>({id:'owner',provider_operating_model:model}),getVerificationCenter:async()=>({subjects:[]}),
   verificationWorkspaceLocation,verificationWorkspacePath,paginateResults,PageHeader:'PageHeader',Flash:'Flash',Pagination:'Pagination',VerificationForm:'VerificationForm',
  }).default;
  for(const mode of ['status','submit']){
   const page=await web({searchParams:Promise.resolve({view:mode})});
   assert.ok(find(page,'Text',node=>node.props.message===(model==='FLEET_TRANSPORTER'?customerLinkGuide.fleetDocuments:expected)),model);
  }
 }
});
test('self-managed documents explain optional review once across profile and vehicle cards',()=>{
 const view=runtime();
 const subjects=['PROVIDER_PROFILE','VEHICLE'].map(kind=>({id:kind,kind,allowedTypes:[],badges:[],pending:0,vehicles:[]}));
 const screen=view.compile('apps/mobile/src/screens/documents.tsx',{
  documentSubjects:items=>items,useAccount:()=>({session:{user:{id:'owner',operatingModel:'SELF_MANAGED_DRIVER'}}}),
  useAccountQuery:()=>({data:{subjects,requests:[]}}),
 }).default;
 const tree=view.render(screen);
 assert.equal(nodes(tree).filter(node=>node.type==='Copy'&&node.props.children.includes(customerLinkGuide.selfManaged)).length,1);
});
test('nested mobile vehicle documents leave identification to the vehicle header',()=>{
 const view=runtime(),subject={id:'one',kind:'VEHICLE',name:'Isuzu NPR',allowedTypes:['VEHICLE_OWNERSHIP'],badges:[],pending:0,vehicles:[]};
 const screen=view.compile('apps/mobile/src/screens/documents.tsx',{
  documentSubjects:items=>items,useAccount:()=>({session:{user:{id:'owner'}}}),
  useAccountQuery:()=>({data:{subjects:[subject],requests:[]}}),
 }).default;
 const tree=view.render(screen,{embedded:true,scope:{kind:'ENTITY',subjectKind:'VEHICLE',id:subject.id}});
 assert.equal(find(tree,'Title'),undefined);
 assert.ok(find(tree,'Button',node=>node.props.message==='Submit document'));
 assert.ok(find(tree,'Button',node=>node.props.message==='Refresh documents'));
});

test('native operating-licence submit requires expiry, retains its exact truck and never treats submission as an approved fact',async()=>{
 const view=runtime(),writes=[],subject={id:'truck',kind:'VEHICLE',name:'Truck',allowedTypes:['VEHICLE_OPERATING_LICENSE'],badges:[],pending:0,vehicles:[]};let confirmed=false;
 const ui=view.compile('apps/mobile/src/screens/documents.tsx',{DocumentUploadView:'DocumentUploadView',DatePicker:'DatePicker',Choices:'Choices',FilePicker:'FilePicker',PrivateFile:'PrivateFile',documentSubjects:items=>items,uploadBody:(body,file)=>({...body,file}),useAccount:()=>({session:{user:{id:'owner'}},request:async(path,body)=>{writes.push({path,body});return {ok:true};}}),useAccountQuery:()=>({data:{subjects:[subject],requests:[]},error:'',reload:async()=>{},reloadConfirmed:async()=>confirmed})}).default;
 let tree=view.render(ui);find(tree,'Button',node=>node.props.message==='Submit document').props.onPress();tree=view.render(ui);assert.ok(find(tree,'DocumentUploadView'));find(tree,'Choices').props.onChange('VEHICLE_OPERATING_LICENSE');tree=view.render(ui);assert.equal(find(tree,'DatePicker').props.message,'Licence expires');assert.equal(find(tree,'Button',node=>node.props.message==='Send for review').props.disabled,true);find(tree,'Button',node=>node.props.message==='Send for review').props.onPress();await settle();assert.equal(writes.length,0);
 find(tree,'DatePicker').props.onChange('2999-01-01');find(tree,'FilePicker').props.onChange({uri:'local-document'});tree=view.render(ui);find(tree,'Button',node=>node.props.message==='Send for review').props.onPress();await settle();assert.equal(writes.length,1);assert.equal(writes[0].body.subjectId,'truck');assert.equal(writes[0].body.relatedVehicleId,'truck');assert.equal(writes[0].body.verificationType,'VEHICLE_OPERATING_LICENSE');assert.equal(writes[0].body.expiresOn,'2999-01-01');assert.equal('verified'in writes[0].body,false);tree=view.render(ui);assert.equal(find(tree,'Copy',node=>node.props.children?.includes('Document submitted for review.')),undefined);
 assert.equal(find(tree,'Button',node=>node.props.message==='Send for review'),undefined);
 confirmed=true;const modal=find(tree,'DocumentUploadView');find(modal,'Button',node=>node.props.message==='Refresh documents').props.onPress();await settle();
 tree=view.render(ui);assert.equal(writes.length,1);assert.ok(find(tree,'Copy',node=>node.props.children?.includes('Document submitted for review.')));
});
test('native document upload keeps its draft when rereading cannot establish the outcome',async()=>{
 const view=runtime(),subject={id:'provider',kind:'PROVIDER_PROFILE',name:'Provider',allowedTypes:['IDENTITY'],badges:[],pending:0,vehicles:[]};
 const originalFile={uri:'local-document'};let writes=0,reads=0;
 class ApiError extends Error{constructor(){super('Connection failed');this.status=503;}}
 const ui=view.compile('apps/mobile/src/screens/documents.tsx',{
  ApiError,DocumentUploadView:'DocumentUploadView',Choices:'Choices',FilePicker:'FilePicker',documentSubjects:items=>items,
  uploadBody:(body,file)=>({...body,file}),
  useAccount:()=>({session:{user:{id:'owner'}},request:async()=>{writes++;throw new ApiError();}}),
  useAccountQuery:()=>({data:{subjects:[subject],requests:[]},reloadConfirmed:async()=>{reads++;return true;}}),
 }).default;
 const action=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 let tree=view.render(ui);action(tree,'Submit document').props.onPress();tree=view.render(ui);
 find(tree,'Choices').props.onChange('IDENTITY');tree=view.render(ui);
 find(tree,'Field').props.onChangeText('Driver identification');find(tree,'FilePicker').props.onChange(originalFile);tree=view.render(ui);
 action(tree,'Send for review').props.onPress();await settle();tree=view.render(ui);
 find(find(tree,'DocumentUploadView'),'Button',node=>node.props.message==='Refresh documents').props.onPress();await settle();tree=view.render(ui);
 assert.equal(find(tree,'DocumentUploadView'),undefined);
 assert.ok(find(tree,'ErrorText',node=>node.props.message==='Could not confirm submission. Check your documents before sending it again.'));
 assert.equal(find(tree,'Copy',node=>node.props.children?.includes('Document submitted for review.')),undefined);
 action(tree,'Submit document').props.onPress();tree=view.render(ui);
 assert.equal(find(tree,'Choices').props.value,'IDENTITY');assert.equal(find(tree,'Field').props.value,'Driver identification');
 assert.equal(find(tree,'FilePicker').props.file,originalFile);assert.deepEqual([writes,reads],[1,1]);
});
test('native document draft and picker stay bound to the actor, subject, type, and vehicle',async()=>{
 const view=runtime(),writes=[],file={uri:'permission-for-one-vehicle'};
 let actor='owner',subject={id:'profile',kind:'PROVIDER_PROFILE',name:'Provider',allowedTypes:['VEHICLE_AUTHORIZATION','VEHICLE_OPERATING_LICENSE'],badges:[],vehicles:[{id:'one',label:'Vehicle one'},{id:'two',label:'Vehicle two'}]};
 const ui=view.compile('apps/mobile/src/screens/documents.tsx',{
  Card:({children})=>children,DocumentUploadView:'DocumentUploadView',DatePicker:'DatePicker',Choices:'Choices',FilePicker:'FilePicker',documentSubjects:items=>items,
  uploadBody:(body,file)=>({...body,file}),useAccount:()=>({session:{user:{id:actor}},request:async(_path,body)=>{writes.push(body);return {ok:true};}}),
  useAccountQuery:()=>({data:{subjects:[subject],requests:[]},reloadConfirmed:async()=>true}),
 }).default;
 const action=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 const choices=(tree,target)=>find(tree,'Choices',node=>node.props.options.some(item=>item.id===target));
 const render=()=>view.render(ui);
 function fillDraft(vehicle='one'){
  choices(render(),'one').props.onChange(vehicle);
  const tree=render();find(tree,'Field').props.onChangeText('Specific permission');find(tree,'DatePicker').props.onChange('2999-01-01');find(tree,'FilePicker').props.onChange(file);
 }
 const assertEmpty=tree=>{
  assert.equal(find(tree,'FilePicker').props.file,null);
  assert.equal(find(tree,'Field').props.value,'');
  assert.equal(find(tree,'DatePicker')?.props.value,'');
  assert.equal(action(tree,'Send for review').props.disabled,true);
  action(tree,'Send for review').props.onPress();
 };
 action(render(),'Submit document').props.onPress();
 choices(render(),'VEHICLE_AUTHORIZATION').props.onChange('VEHICLE_AUTHORIZATION');
 fillDraft();
 let tree=render(),before=find(tree,'FilePicker').key;
 choices(tree,'one').props.onChange('one');
 assert.equal(find(render(),'FilePicker').props.file,file);
 choices(render(),'two').props.onChange('two');
 tree=render();assertEmpty(tree);assert.notEqual(find(tree,'FilePicker').key,before);
 fillDraft('two');before=find(render(),'FilePicker').key;
 choices(render(),'VEHICLE_OPERATING_LICENSE').props.onChange('VEHICLE_OPERATING_LICENSE');
 tree=render();assertEmpty(tree);assert.notEqual(find(tree,'FilePicker').key,before);
 assert.equal(choices(tree,'one').props.value,'');
 fillDraft();
 actor='other-owner';
 assert.equal(find(render(),'DocumentUploadView'),undefined);
 action(render(),'Submit document').props.onPress();
 assert.equal(find(render(),'FilePicker').props.file,null);
 choices(render(),'VEHICLE_AUTHORIZATION').props.onChange('VEHICLE_AUTHORIZATION');
 fillDraft();
 subject={...subject,id:'other-profile'};
 assert.equal(find(render(),'DocumentUploadView'),undefined);
 action(render(),'Submit document').props.onPress();
 assert.equal(find(render(),'FilePicker').props.file,null);
 await settle();
 assert.deepEqual(writes,[]);
});
test('an employed driver cannot mount owner fleet queries from an old or direct mobile route',()=>{
 const view=runtime(),paths=[],screen=view.compile('apps/mobile/src/screens/fleet.tsx',{useAccount:()=>({session:{state:'ACTIVE',user:{id:'employee',role:'DRIVER',operatingModel:'COMPANY_DRIVER',ownsProviderAccount:false,canManageFleet:false,drivesTruck:true},access:{granted:true}}}),useAccountQuery:path=>{paths.push(path);throw Error('Owner query must not mount');}}).default;
 const tree=view.render(screen);assert.equal(find(tree,'Redirect').props.href,'/account');assert.deepEqual(paths,[]);
});

test('native fleet separates tasks and opens saved details before any editor',()=>{
 const view=runtime(),account={session:{state:'ACTIVE',user:{id:'owner',role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true,drivesTruck:false},access:{granted:true}}};
 const data={canManage:true,canAddTruck:true,canManageDrivers:true,publication,vehicles:[{id:'truck',make:'Make',model:'Model',plate:'PLATE',configuration:'Pickup truck',image:'/pickup.jpg',publicationState:'LIVE',capacityStatus:'OFF_DUTY'}],drivers:[{id:'employee',isOwner:false,name:'Employee',email:'employee@example.test',phone:'phone',vehicleId:'truck',canManageCapacity:true,canManageTracking:false}],retired:[],invitations:[],configurations:[],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const screen=view.compile('apps/mobile/src/screens/fleet.tsx',{useAccount:()=>account,useAccountQuery:()=>({data,error:'',reload:async()=>{},reloadConfirmed:async()=>true}),ProviderPublicationNotice:'ProviderPublicationNotice',TruckAuthorityBadges:'TruckAuthorityBadges',TruckPublicationControl:'TruckPublicationControl'}).default;
 let tree=view.render(screen);assert.equal(find(tree,'TruckControls'),undefined);assert.equal(find(tree,'Button',node=>node.props.message==='Add driver'),undefined);assert.equal(find(tree,'FleetDevices'),undefined);assert.equal(find(tree,'Button',node=>node.props.message==='Retired trucks'),undefined);assert.ok(find(tree,'Text',node=>node.props.children?.includes('Published')));data.vehicles[0].capacityStatus='';tree=view.render(screen);assert.ok(find(tree,'Text',node=>node.props.children?.includes('No capacity published yet')));data.vehicles[0].capacityStatus='OFF_DUTY';tree=view.render(screen);
 data.vehicles[0].capacityStatus='FULL';tree=view.render(screen);
 assert.ok(find(tree,'Text',node=>node.props.children?.includes('Full')));
 assert.equal(find(tree,'Text',node=>node.props.children?.includes('No capacity published yet')),undefined);
 assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel==='Manage vehicle: Make Model · PLATE'));
 Object.assign(data.vehicles[0],{platformNumber:'LG-VEH-F0102',driver:'Employee',driverId:'employee',locationSource:'GPS',locationUpdatedAt:'2020-01-01T00:00:00Z'});tree=view.render(screen);
 find(tree,'Pressable',node=>node.props.accessibilityLabel==='Manage vehicle: Make Model · LG-VEH-F0102').props.onPress();tree=view.render(screen);
 assert.equal(find(tree,'WorkspaceTaskHeader').props.subtitle,'LG-VEH-F0102 · Pickup truck');
 assert.ok(find(tree,'TruckControls'));
 assert.equal(find(tree,'WorkspaceTabs').props.value,'DETAILS');
 assert.equal(find(tree,'WorkspaceAction',node=>node.props.label==='GPS device').props.detail,'Location out of date');
 find(tree,'WorkspaceAction',node=>node.props.label==='Employee').props.onPress();tree=view.render(screen);
 assert.equal(find(tree,'WorkspaceTaskHeader').props.backMessage,'Back to vehicle');
 find(tree,'WorkspaceTaskHeader').props.onBack();tree=view.render(screen);
 assert.equal(find(tree,'WorkspaceTaskHeader').props.title,'Make Model');
 find(tree,'WorkspaceAction',node=>node.props.label==='GPS device').props.onPress();tree=view.render(screen);
 assert.equal(find(tree,'TruckLocationSource').props.vehicleId,'truck');
 find(tree,'WorkspaceTabs').props.onChange('SIGNALS');tree=view.render(screen);
 assert.ok(find(tree,'CapacityManagement'));find(tree,'WorkspaceTaskHeader').props.onBack();tree=view.render(screen);
 find(tree,'WorkspaceTabs').props.onChange('DRIVERS');tree=view.render(screen);assert.equal(nodes(tree).filter(node=>node.type==='Button'&&node.props.message==='Add driver').length,1);find(tree,'Pressable',node=>node.props.accessibilityLabel==='Manage driver: Employee').props.onPress();tree=view.render(screen);assert.equal(find(tree,'WorkspaceFact',node=>node.props.message==='Update current capacity').props.value,'Allowed');assert.equal(find(tree,'WorkspaceFact',node=>node.props.message==='Update capacity'),undefined);assert.equal(find(tree,'Button',node=>node.props.message==='Save assignment and access'),undefined);assert.equal(find(tree,'Switch'),undefined);find(tree,'Button',node=>node.props.message==='Edit assignment and access').props.onPress();tree=view.render(screen);assert.ok(find(tree,'Button',node=>node.props.message==='Save assignment and access'));assert.equal(find(tree,'Switch',node=>node.props.accessibilityLabel==='Update current capacity').props.value,true);assert.ok(find(tree,'Copy',node=>node.props.message==='Update current capacity'));find(tree,'Button',node=>node.props.message==='Cancel').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Switch'),undefined);
});

test('native fleet defaults to List and Map uses the same scoped filtered roster and details',()=>{
 const view=runtime(),account={session:{state:'ACTIVE',user:{id:'owner',role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true,drivesTruck:false},access:{granted:true}}};
 const data={canManage:true,canAddTruck:true,canManageDrivers:true,publication,vehicles:[{id:'hino',make:'Hino',model:'Box',plate:'111',configuration:'Box',image:'/x.png',publicationState:'LIVE',capacityStatus:'PARTIAL'},{id:'isuzu',make:'Isuzu',model:'Stake',plate:'222',configuration:'Stake',image:'/y.png',publicationState:'DRAFT'}],
  dispatch:[{id:'hino'},{id:'isuzu'},{id:'unrelated'}],drivers:[],retired:[],invitations:[],configurations:[],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const calls=[];
 const {default:screen}=view.compile('apps/mobile/src/screens/fleet.tsx',{
  useAccount:()=>account,useAccountQuery:()=>({data,error:'',reload:async()=>{},reloadConfirmed:async()=>true}),FleetDispatchMap:'FleetDispatchMap',fleetMapItem:value=>value,
  router:{push:href=>calls.push(href)},ProviderPublicationNotice:'ProviderPublicationNotice',TruckAuthorityBadges:'TruckAuthorityBadges',TruckPublicationControl:'TruckPublicationControl',
 });
 const render=()=>view.render(screen);
 let tree=render();assert.equal(find(tree,'FleetDispatchMap'),undefined);
 find(tree,'Field',node=>node.props.message==='Search vehicles').props.onChangeText('Hino');tree=render();
 find(tree,'WorkspaceTabs',node=>node.props.items.some(item=>item.id==='MAP')).props.onChange('MAP');tree=render();
 let map=find(tree,'FleetDispatchMap');assert.deepEqual(map.props.vehicles,[{id:'hino'}]);
 const lastCamera={center:[39,9],zoom:10,bearing:0,pitch:0};map.props.onCamera(lastCamera);map.props.onManage('hino');tree=render();
 assert.equal(find(tree,'WorkspaceTaskHeader').props.title,'Hino Box');assert.equal(find(tree,'FleetDispatchMap'),undefined);
 find(tree,'WorkspaceTaskHeader').props.onBack();tree=render();map=find(tree,'FleetDispatchMap');
 assert.equal(map.props.initialCamera,lastCamera);assert.deepEqual(map.props.vehicles,[{id:'hino'}]);
 map.props.onTracking('hino');assert.deepEqual(calls,[{pathname:'/shipments',params:{fleetVehicle:'hino'}}]);
});

test('native fleet requests the next roster page and returns to it after a focused vehicle read',()=>{
 const view=runtime(),paths=[];
 const account={session:{state:'ACTIVE',user:{id:'owner',role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true},access:{granted:true}}};
 const first={id:'11111111-1111-4111-8111-111111111111',make:'Isuzu',model:'First',configuration:'Box'},last={id:'22222222-2222-4222-8222-222222222222',make:'Isuzu',model:'Last',configuration:'Box'};
 const base={mapAvailable:true,canManage:true,canAddTruck:true,activeTotal:13,vehiclePageCount:2,drivers:[],retired:[],invitations:[],configurations:[],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const screen=view.compile('apps/mobile/src/screens/fleet.tsx',{
  TruckAuthorityBadges:'TruckAuthorityBadges',TruckPublicationControl:'TruckPublicationControl',
  useAccount:()=>account,useAccountQuery:path=>{
   paths.push(path);const vehiclePage=path.includes('truckPage=2')?2:1;
   const vehicles=path.includes('view=vehicle&id=')||vehiclePage===2?[last]:[first];
   return {data:{...base,vehicles,vehiclePage},error:'',reloadConfirmed:async()=>true};
  },
 }).default;
 let tree=view.render(screen);
 find(tree,'Button',node=>node.props.message==='Next page').props.onPress();tree=view.render(screen);
 assert.equal(paths.at(-1),'/api/mobile/fleet?view=vehicles&truckPage=2');
 assert.equal(find(tree,'Button',node=>node.props.message==='Next page').props.disabled,true);
 find(tree,'Pressable',node=>node.props.accessibilityLabel.startsWith('Manage vehicle: Isuzu Last')).props.onPress();tree=view.render(screen);
 assert.equal(paths.at(-1),`/api/mobile/fleet?view=vehicle&id=${last.id}`);
 assert.equal(find(tree,'WorkspaceTaskHeader').props.title,'Isuzu Last');
 find(tree,'WorkspaceTaskHeader').props.onBack();view.render(screen);
 assert.equal(paths.at(-1),'/api/mobile/fleet?view=vehicles&truckPage=2');
});

test('restricted web employees review duty before confirming it, without a capacity editor',()=>{
 const view=runtime({trackEffects:true}),screen=view.compile('src/components/driver-capacity-home.tsx',{CapacityEditDialog:'CapacityEditDialog',RouteStops:'RouteStops',useRouter:()=>({refresh(){}}),useTranslation:()=>({t:value=>value}),StatusPill:'StatusPill',capacityLocationSource,selectedCapacityFix,locationSourceLabel,capacityPositionSourceLabel}).DriverCapacityHome;
 const vehicle={id:'truck',make:'Make',model:'Model',platform_number:'TRUCK',assigned_driver:{id:'employee'},driver_location:{lat:9,lng:39,radius:20,area:'Approximate area',updatedAt:'2026-10-15'}};
 const props={vehicles:[vehicle],capacities:[{vehicle_id:'truck',status:'OFF_DUTY'}],preferredCoverage:[],access:{kind:'COMPANY',can_manage_capacity:false},query:{},renderedAt:0};
 const render=()=>view.render(screen,props);
 const button=(tree,label)=>find(tree,'button',node=>node.props['aria-label']===label||find(node,'Text',text=>text.props.message===label));
 let tree=render();
 assert.ok(find(tree,'section',node=>node.props['data-testid']==='restricted-driver-map'));
 assert.ok(find(tree,'CapacityLocationMap'));
 assert.equal(find(tree,'CapacityForm'),undefined);
 assert.equal(find(tree,'form'),undefined);
 assert.ok(button(tree,'Location'));
 assert.equal(button(tree,'Duty status').props.disabled,true);assert.equal(button(tree,'Location').props.disabled,true);
 button(tree,'Duty status').props.onClick();tree=render();assert.equal(find(tree,'CapacityEditDialog'),undefined);
 view.flushEffects();tree=render();assert.equal(button(tree,'Duty status').props.disabled,false);assert.equal(button(tree,'Location').props.disabled,false);
 button(tree,'Duty status').props.onClick();tree=render();
 assert.equal(button(tree,'Go On Duty').props.disabled,true);
 props.capacities=[{vehicle_id:'truck',status:'EMPTY',availability_geometry:'ROUTE',current_route_points:[{lat:9,lng:39,label:'A'},{lat:10,lng:40,label:'B'}]}];
 tree=render();
 assert.equal(button(tree,'Go Off Duty').props.disabled,false);
 assert.equal(find(tree,'CapacityLocationMap').props.routePoints.length,2);
});

test('a fleet-managed driver stops offering local space when the saved work period expires',context=>{
 const now=Date.parse('2027-01-01T08:00:00Z');
 context.mock.timers.enable({apis:['Date','setTimeout'],now});
 const view=runtime({trackEffects:true}),phoneUpdates=[];
 const screen=view.compile('src/components/driver-capacity-home.tsx',{
  CapacityEditDialog:'CapacityEditDialog',RouteStops:'RouteStops',useRouter:()=>({refresh(){}}),
  useTranslation:()=>({t:value=>value}),StatusPill:'StatusPill',capacityLocationSource,selectedCapacityFix,
  locationSourceLabel,capacityPositionSourceLabel,useCapacityPhoneLocation:options=>{
   phoneUpdates.push(options.available);
   return {refreshing:false,refreshLocation:async()=>{}};
  }
 }).DriverCapacityHome;
 const vehicle={id:'van',assigned_driver:{id:'employee'},location_selection:'MOBILE',duty_configuration_available:true,
  driver_location:{lat:9,lng:39,radius:20,area:'Approximate area',updatedAt:new Date(now).toISOString()}};
 const capacity={vehicle_id:vehicle.id,status:'EMPTY',availability_geometry:'RADIUS',
  capacity_area_center_label:'Adama',capacity_area_center_lat:8.54,capacity_area_center_lng:39.27,
  work_radius_km:10,capacity_area_until:new Date(now+3600000).toISOString()};
 const render=()=>view.render(screen,{vehicles:[vehicle],capacities:[capacity],preferredCoverage:[],
  access:{kind:'COMPANY',can_manage_capacity:false},query:{},renderedAt:now});
 render();view.flushEffects();
 context.mock.timers.tick(3599999);
 assert.equal(find(render(),'CapacityLocationMap').props.local.km,10);
 assert.equal(phoneUpdates.at(-1),true);
 context.mock.timers.tick(1);
 const expired=render();
 assert.equal(find(expired,'CapacityLocationMap')?.props.local??null,null);
 assert.equal(find(expired,'StatusPill').props.status,'OFF_DUTY');
 assert.equal(phoneUpdates.at(-1),false);
});

test('retired Manual is unselected, hides its point and cannot resume duty without GPS or Phone',()=>{
 for(const source of ['MANUAL','MANUAL_ADMIN',null]){
  const view=runtime({trackEffects:true}),screen=view.compile('src/components/driver-capacity-home.tsx',{CapacityEditDialog:'CapacityEditDialog',RouteStops:'RouteStops',useRouter:()=>({refresh(){}}),useTranslation:()=>({t:value=>value}),StatusPill:'StatusPill',capacityLocationSource,selectedCapacityFix,locationSourceLabel,capacityPositionSourceLabel}).DriverCapacityHome;
  const vehicle={id:'truck',make:'Make',model:'Model',platform_number:'TRUCK',assigned_driver:{id:'employee'},duty_configuration_available:true,location_selection:{source}};
  const props={vehicles:[vehicle],capacities:[{vehicle_id:'truck',status:'OFF_DUTY',location_source:'MANUAL_ADMIN',location_lat:40,location_lng:-105,location_precision_km:5,location_updated_at:'2026-10-15'}],preferredCoverage:[],access:{kind:'COMPANY',can_manage_capacity:false},query:{},renderedAt:0};
  let tree=view.render(screen,props);
  assert.ok(find(tree,'Text',node=>node.props.message==='Choose GPS or Phone'));
  assert.equal(find(tree,'Text',node=>node.props.message==='Manually entered'),undefined);
  assert.equal(find(tree,'CapacityLocationMap'),undefined);assert.deepEqual(find(tree,'PublicCapacityMap').props.items,[]);
  view.flushEffects();tree=view.render(screen,props);
  find(tree,'button',node=>node.props['aria-label']==='Duty status').props.onClick();
  tree=view.render(screen,props);
  assert.equal(find(tree,'button',node=>find(node,'Text',text=>text.props.message==='Go On Duty')).props.disabled,true);
  for(const name of ['locationSource','locationArea','approximateLat','approximateLng','locationPrecisionKm'])assert.equal(find(tree,'input',node=>node.props.name===name).props.value,'');
  assert.equal(vehicle.location_selection.source,source,'presentation preserves the historical selection');
 }
});

test('an assigned owner sees the assignment step before turning off driving',async()=>{
 const owner={id:'owner',name:'Abebe',active:true,role:'TRANSPORTER',organization_id:'fleet',owns_provider_account:true,can_manage_fleet:true,drives_truck:true,current_driver_id:'owner',current_driven_vehicle_id:'vehicle'};
 const screen=runtime().compile('src/app/app/more/page.tsx',{
  requireUser:async()=>owner,getWorkspaceAccess:async()=>({granted:true}),providerWorkspaceCapabilities,getDriverPortraitWorkspace:async()=>null,
  canEditAccountDetails:()=>false,transporterKindLabel:()=>'Multi Fleet Operator',PageHeader:'PageHeader',Flash:'Flash',UserRound:'UserRound',
  ExampleVisibilitySetting:'ExampleVisibilitySetting',LogoutButton:'LogoutButton',WorkspaceTaskDialog:'WorkspaceTaskDialog',Building2:'Building2',FileCheck2:'FileCheck2'
 }).default;
 const details=()=>screen({searchParams:Promise.resolve({tab:'details'})});
 const assigned=await details();
 assert.ok(find(assigned,'Link',link=>link.props.href==='/app/home/vehicles?view=drivers&driver=owner'));
 assert.equal(find(assigned,'form',form=>form.props.action==='/api/account/driving-mode'),undefined);
 owner.current_driven_vehicle_id=null;
 const unassigned=await details();
 assert.ok(find(unassigned,'form',form=>form.props.action==='/api/account/driving-mode'));
 assert.equal(find(unassigned,'Link',link=>link.props.href.includes('view=drivers')),undefined);
});

test('imported approvals and pending reviews are not empty document histories on Account',()=>{
 const read=runtime().compile('src/components/subject-documents.tsx',{VerificationBadges:'VerificationBadges'}).SubjectDocuments;
 const subject={subject_type:'DRIVER',subject_id:'owner',allowed_types:[]};
 const empty=extra=>Boolean(find(read({accountId:'owner',kind:'DRIVER',id:'owner',readOnly:true,
  center:{subjects:[{...subject,...extra}],requests:[]}}),'Text',item=>item.props.message==='No verification requests submitted yet.'));
 assert.equal(empty({badges:[{verified:true}]}),false);
 assert.equal(empty({badges:[{verified:false,expired:true}]}),false);
 assert.equal(empty({pending_count:1}),false);
 assert.equal(empty({badges:[{verified:false}]}),true);
});

test('web Account never places another employee’s documents under the owner’s personal details',async()=>{
 const view=runtime(),user={id:'owner',active:true,role:'TRANSPORTER',organization_id:'company',owns_provider_account:true,can_manage_fleet:true,drives_truck:true};
 const screen=view.compile('src/app/app/more/page.tsx',{requireUser:async()=>user,getWorkspaceAccess:async()=>({granted:true}),providerWorkspaceCapabilities,getDriverPortraitWorkspace:async()=>null,getVerificationCenter:async()=>({subjects:[{subject_type:'DRIVER',subject_id:'owner'},{subject_type:'DRIVER',subject_id:'employee'}],requests:[]}),createSupabaseServerClient:async()=>({auth:{getUser:async()=>({data:{user:{}}})}}),accountDeactivationBlockers:async()=>[],PageHeader:'PageHeader',Flash:'Flash',UserRound:'UserRound',AccountDetailsForm:'AccountDetailsForm',SubjectDocuments:'SubjectDocuments',ProviderProfileWorkspace:'ProviderProfileWorkspace',AccountSecurityControls:'AccountSecurityControls',AccountDeletionForm:'AccountDeletionForm',LogoutButton:'LogoutButton',WorkspaceTaskDialog:'WorkspaceTaskDialog',Localized:'Localized',Building2:'Building2',FileCheck:'FileCheck',FileCheck2:'FileCheck2',Camera:'Camera',DriverPortraitEditor:'DriverPortraitEditor',ShieldCheck:'ShieldCheck',ChevronRight:'ChevronRight',ArrowLeft:'ArrowLeft',Pencil:'Pencil'}).default;
 const tree=await screen({searchParams:Promise.resolve({tab:'documents'})});assert.deepEqual(nodes(tree).filter(node=>node.type==='SubjectDocuments').map(node=>[node.props.kind,node.props.id]),[['DRIVER','owner']]);
});

test('native Account keeps both provider and own-driver documents together without opening an editor',()=>{
 for(const role of ['DRIVER','TRANSPORTER']){
  const view=runtime(),session={state:'ACTIVE',user:{id:'owner',role,ownsProviderAccount:true,canManageFleet:true,drivesTruck:true},access:{granted:true}};
  const screen=view.compile('apps/mobile/src/screens/account-settings.tsx',{useAccount:()=>({session}),accountSections,hasWorkspace,AccountDetails:'AccountDetails',Security:'Security',DriverPhoto:'DriverPhoto',Profile:'Profile',Documents:'Documents'}).default;
  let tree=view.render(screen);assert.equal(find(tree,'Documents'),undefined);assert.equal(find(tree,'AccountDetails'),undefined);find(tree,'WorkspaceAction',node=>node.props.message==='Your documents').props.onPress();tree=view.render(screen);const panels=nodes(tree).filter(node=>node.type==='Documents');assert.equal(panels.length,1);assert.deepEqual(panels[0].props.scope,{kind:'ACCOUNT',includeDriver:true,driverId:'owner',includeOwner:true});
 }
});

test('employed My truck exposes its scoped documents and returns to Home for driving actions',()=>{
 const view=runtime(),session={state:'ACTIVE',user:{id:'employee',role:'DRIVER',ownsProviderAccount:false,canManageFleet:false,drivesTruck:true,operatingModel:'COMPANY_DRIVER'},access:{granted:true}};
 const screen=view.compile('apps/mobile/src/screens/manage-capacity.tsx',{currentCapacityLocation,useAccount:()=>({session}),useAccountQuery:()=>({data:{vehicles:[{id:'assigned',label:'Assigned truck',plate:'PLATE',driver:'Employee',current:{status:'OFF_DUTY'},selectedLocationSource:'MOBILE',publishedLocationSource:null,location:null}],canPublish:false},error:'',reload:async()=>{},reloadConfirmed:async()=>true}),AppLink:'AppLink'}).default;
 const tree=view.render(screen);assert.equal(find(tree,'AppLink').props.href,'/account');assert.equal(find(tree,'Button',node=>node.props.message==='Save current capacity'),undefined);assert.deepEqual(find(tree,'Documents').props.scope,{kind:'ENTITY',subjectKind:'VEHICLE',id:'assigned'});
});

test('mobile members can open Support directly from Menu without notification history',()=>{
 const view=runtime(),navigations=[],session={state:'ACTIVE',user:{id:'employee',role:'DRIVER',operatingModel:'COMPANY_DRIVER'},access:{granted:true}};
 const ports={router:{navigate:path=>navigations.push(path)},require:()=>({}),useContext:()=>false,useAccount:()=>({session}),useChatUpdates:()=>({unreadCount:0,open(){}}),BackgroundNoticeLayout:{},navigationHeaderEdges:()=>[],useNavigation:()=>({navigate(){}}),usePathname:()=>'/account',useGlobalSearchParams:()=>({}),hasWorkspace,activeDestination,isWorkspace,navigationTarget,publicDestinations,phoneDestinations,aboutDestination,workspaceDestinations,workspaceRoleLabel,StatusBar:'StatusBar',ChatUpdatesButton:'ChatUpdatesButton',ExternalButton:'ExternalButton',languages:[],Keyboard:{dismiss(){},addListener:()=>({remove(){}})}};
 const screen=view.compile('apps/mobile/src/components/navigation-shell.tsx',{...ports,ProfileSignInProvider:'ProfileSignInProvider'}).NavigationShell;
 let tree=view.render(screen);find(tree,'Pressable',node=>node.props.accessibilityLabel==='More').props.onPress();tree=view.render(screen);
 assert.ok(find(tree,'Text',node=>node.props.children?.includes('Support')));find(tree,'Pressable',node=>find(node,'Text',text=>text.props.children?.includes('Support'))).props.onPress();assert.deepEqual(navigations,['/support']);
});

test('workspace sections keep user labels raw and preserve mounted drafts when collapsed',()=>{
 const view=runtime(),translated=[],screen=view.compile('apps/mobile/src/components/workspace-section.tsx',{useLanguage:()=>({t:key=>{translated.push(key);return `translated:${key}`;}}),Keyboard:{dismiss(){}}}).WorkspaceSection,props={label:'Capacity',icon:'gps'},WithDraft=props=>screen({...props,children:{type:'DraftField',props:{children:[]}}});
 let tree=view.render(WithDraft,props);assert.equal(find(tree,'Pressable').props.accessibilityLabel,'Capacity');assert.equal(find(tree,'DraftField'),undefined);assert.deepEqual(translated,[]);
 find(tree,'Pressable').props.onPress();tree=view.render(WithDraft,props);assert.ok(find(tree,'DraftField'));find(tree,'Pressable').props.onPress();tree=view.render(WithDraft,props);assert.ok(find(tree,'View',node=>node.props.accessibilityElementsHidden===true&&find(node,'DraftField')));assert.deepEqual(translated,[]);
 tree=view.render(WithDraft,{message:'Truck documents',icon:'documents'});assert.equal(find(tree,'Pressable').props.accessibilityLabel,'translated:Truck documents');
});

test('native assignment keeps a saved checkpoint when its readback fails and Refresh never repeats the command',async()=>{
 const view=runtime(),writes=[];let confirmed=false,reads=0,error='';const account={session:{state:'ACTIVE',user:{id:'owner',role:'TRANSPORTER',ownsProviderAccount:true,canManageFleet:true,drivesTruck:true},access:{granted:true}},request:async(path,body)=>writes.push({path,body})};
 const data={canManage:true,canAddTruck:true,canManageDrivers:true,publication,vehicles:[{id:'truck',make:'Make',model:'Model',plate:'PLATE',configuration:'Pickup truck',image:'/pickup.jpg',publicationState:'DRAFT'}],drivers:[{id:'owner',isOwner:true,name:'Owner',phone:'phone',email:'owner@example.test',vehicleId:'truck',canManageCapacity:true,canManageTracking:true}],retired:[],invitations:[],configurations:[],driverPage:1,driverPageCount:1,retiredPage:1,retiredPageCount:1};
 const screen=view.compile('apps/mobile/src/screens/fleet.tsx',{useAccount:()=>account,useAccountQuery:()=>({data,error,reload:async()=>{},reloadConfirmed:async()=>{reads++;return confirmed;}}),ProviderPublicationNotice:'ProviderPublicationNotice',TruckAuthorityBadges:'TruckAuthorityBadges',TruckPublicationControl:'TruckPublicationControl'}).default;
 let tree=view.render(screen);find(tree,'WorkspaceTabs').props.onChange('DRIVERS');tree=view.render(screen);find(tree,'Pressable').props.onPress();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit assignment and access').props.onPress();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Save assignment and access').props.onPress();await settle();error='Temporary service outage';tree=view.render(screen);assert.equal(writes.length,1);assert.equal(reads,1);assert.ok(find(tree,'ErrorText',node=>node.props.message===error),'focused views keep the actual read failure visible');assert.ok(find(tree,'ErrorText',node=>node.props.message==='Your change is saved. Refresh to load the updated details.'));assert.equal(find(tree,'Button',node=>node.props.message==='Cancel').props.disabled,true);find(tree,'WorkspaceTaskHeader').props.onBack();tree=view.render(screen);assert.ok(find(tree,'Button',node=>node.props.message==='Refresh'),'Back cannot discard an unresolved saved checkpoint');confirmed=true;error='';find(tree,'Button',node=>node.props.message==='Refresh').props.onPress();await settle();tree=view.render(screen);assert.equal(writes.length,1);assert.equal(reads,2);assert.ok(find(tree,'Button',node=>node.props.message==='Edit assignment and access'));assert.equal(find(tree,'Button',node=>node.props.message==='Refresh'),undefined);
});

test('native vehicle editing retries only its authoritative read after a saved command',async()=>{
 const view=runtime(),writes=[],blocks=[];let confirmed=false,reads=0;const ui=view.compile('apps/mobile/src/components/fleet-management.tsx',{useAccount:()=>({request:async(path,body)=>writes.push({path,body})}),ConfigurationPicker:'ConfigurationPicker',ConfirmationButton:'ConfirmationButton'}),props={truck:{id:'truck',make:'Make',model:'Model',plate:'PLATE',configuration:'Pickup truck',image:'/pickup.jpg',driver:null,interchangeable:false,supported:[],publicationState:'DRAFT',useBasis:'OWNED'},configurations:[],reload:async()=>{reads++;if(!confirmed)throw Error('Temporary read failure');},onReadbackPending:value=>blocks.push(value)};
 let tree=view.render(ui.TruckControls,props);find(tree,'Button',node=>node.props.message==='Edit vehicle').props.onPress();tree=view.render(ui.TruckControls,props);find(tree,'Field',node=>node.props.message==='Make').props.onChangeText('Updated');tree=view.render(ui.TruckControls,props);find(tree,'Button',node=>node.props.message==='Save vehicle details').props.onPress();await settle();tree=view.render(ui.TruckControls,props);assert.equal(writes.length,1);assert.equal(writes[0].body.make,'Updated');assert.equal(find(tree,'Field',node=>node.props.message==='Make').props.editable,false);assert.equal(find(tree,'WorkspaceTaskHeader').props.disabled,true);find(tree,'WorkspaceTaskHeader').props.onBack();tree=view.render(ui.TruckControls,props);assert.ok(find(tree,'Button',node=>node.props.message==='Refresh'));confirmed=true;find(tree,'Button',node=>node.props.message==='Refresh').props.onPress();await settle();tree=view.render(ui.TruckControls,props);assert.equal(writes.length,1);assert.equal(reads,2);assert.ok(find(tree,'Button',node=>node.props.message==='Edit vehicle'));assert.equal(blocks.at(-1),false);
});


test('restricted web Phone refresh is assignment-scoped, pauses for tasks and cannot prime a later Available action',()=>{
 const view=runtime({trackEffects:true});let observed,refreshes=0,refreshing=false,manual=0;
 const screen=view.compile('src/components/driver-capacity-home.tsx',{CapacityEditDialog:'CapacityEditDialog',DriverCapacityLocationEditor:'LocationEditor',RouteStops:'RouteStops',RefreshCw:'RefreshCw',useRouter:()=>({refresh(){refreshes++;}}),useTranslation:()=>({t:value=>value}),StatusPill:'StatusPill',capacityLocationSource,selectedCapacityFix,locationSourceLabel,capacityPositionSourceLabel,useCapacityPhoneLocation:value=>{observed=value;return {refreshing,refreshLocation:async()=>{manual++;}};}}).DriverCapacityHome;
 const vehicle={id:'truck',make:'Make',model:'Model',assigned_driver:{id:'employee'},duty_configuration_available:true,location_selection:{source:'MOBILE'},driver_location:{lat:9,lng:39,radius:10,area:'Approximate area',updatedAt:'2026-10-15'}};
 const props={vehicles:[vehicle],capacities:[{vehicle_id:'truck',status:'EMPTY'}],preferredCoverage:[],access:{kind:'COMPANY',can_manage_capacity:false},query:{},renderedAt:0};
 const render=()=>view.render(screen,props),button=(tree,label)=>find(tree,'button',node=>node.props['aria-label']===label||find(node,'Text',text=>text.props.message===label));
 let tree=render();view.flushEffects();tree=render();assert.deepEqual(Object.fromEntries(['vehicleId','driverId','source','canLocate','available','paused','radius'].map(key=>[key,observed[key]])),{vehicleId:'truck',driverId:'employee',source:'MOBILE',canLocate:true,available:true,paused:false,radius:10});
 props.renderedAt=Date.parse('2026-10-21T12:00:00Z');tree=render();
 const refreshButton=tree=>find(tree,'button',node=>node.props['aria-label']==='Refresh vehicle location');
 assert.ok(find(tree,'Text',node=>node.props.message==='Location out of date'));
 refreshButton(tree).props.onClick();assert.equal(manual,1);
 observed.onSaved({lat:9.1,lng:39.1,radius:10,area:'Fresh area',updatedAt:'now'},true);assert.equal(refreshes,1);
 // A background location result is never the explicit off-duty first fix.
 props.capacities=[{vehicle_id:'truck',status:'OFF_DUTY'}];tree=render();assert.equal(observed.available,false);assert.equal(refreshButton(tree),undefined);
 button(tree,'Duty status').props.onClick();tree=render();assert.equal(observed.paused,true);assert.equal(button(tree,'Go On Duty').props.disabled,true);
 for(const name of ['locationSource','locationArea','approximateLat','approximateLng','locationPrecisionKm'])assert.equal(find(tree,'input',node=>node.props.name===name).props.value,'');
 button(tree,'Close').props.onClick();tree=render();assert.equal(observed.paused,false);
 button(tree,'Location').props.onClick();tree=render();assert.equal(observed.paused,true);button(tree,'Edit').props.onClick();tree=render();assert.equal(observed.paused,true);
 const editor=find(tree,'LocationEditor');editor.props.onBusyChange(true);tree=render();assert.equal(observed.paused,true);assert.equal(find(tree,'CapacityEditDialog').props.busy,true);
 editor.props.onBusyChange(false);editor.props.onSaved('MOBILE',{lat:9.2,lng:39.2,radius:10,area:'Deliberate fix',updatedAt:'now'});tree=render();button(tree,'Duty status').props.onClick();tree=render();assert.equal(button(tree,'Go On Duty').props.disabled,false);assert.equal(find(tree,'input',node=>node.props.name==='approximateLat').props.value,9.2);assert.equal(refreshes,2);
 assert.equal(find(tree,'CapacityForm'),undefined,'restricted location reporting does not grant capacity editing');
 button(tree,'Close').props.onClick();refreshing=true;tree=render();assert.equal(button(tree,'Duty status').props.disabled,true);assert.equal(button(tree,'Location').props.disabled,true);button(tree,'Location').props.onClick();tree=render();assert.equal(find(tree,'CapacityEditDialog'),undefined,'in-flight automatic capture cannot overlap a manual task');
});


test('restricted Driver planned-route map selection opens a read-only review and preserves the map on Close',()=>{
 const view=runtime({trackEffects:true});let observer;
 const screen=view.compile('src/components/driver-capacity-home.tsx',{CapacityEditDialog:'CapacityEditDialog',RouteStops:'RouteStops',SavedCapacityConditions:'SavedCapacityConditions',useRouter:()=>({refresh(){throw Error('Read-only route review must not write or refresh');}}),useTranslation:()=>({t:(message,values={})=>message.replace(/\{(\w+)\}/g,(match,key)=>String(values[key]??match)),locale:'en'}),StatusPill:'StatusPill',capacityLocationSource,selectedCapacityFix,locationSourceLabel,capacityPositionSourceLabel,plannedSpaceSummary,routeReportTime,useCapacityPhoneLocation:value=>{observer=value;return {refreshing:false,refreshLocation:async()=>{}};}}).DriverCapacityHome;
 const points=[{lat:9,lng:39,label:'Adama, Ethiopia'},{lat:10,lng:40,label:'Addis Ababa, Ethiopia'}];
 const vehicle={id:'truck',make:'Make',model:'Model',assigned_driver:{id:'employee'},location_selection:{source:'MOBILE'},driver_location:{lat:9,lng:39,radius:10,area:'Approximate area',updatedAt:'2026-10-15'}};
 const leg={route_id:'future',route_points:points,reserved:25,starts:'2026-12-08T06:00:00Z',ends:'2026-12-08T10:00:00Z',space_updated_at:'2026-12-07T06:00:00Z',inquiries:false};
 const props={vehicles:[vehicle],capacities:[{vehicle_id:'truck',status:'PARTIAL',available_percent:35,available_percent_reported_at:'2026-12-07T06:00:00Z',planned_legs:[leg]}],preferredCoverage:[],access:{kind:'COMPANY',can_manage_capacity:false},query:{},renderedAt:0};
 const render=()=>view.render(screen,props);let tree=render();view.flushEffects();tree=render();let map=find(tree,'CapacityLocationMap');const initialRoutes=map.props.additionalRoutes;
 const button=label=>find(tree,'button',node=>node.props['aria-label']===label);
 assert.ok(button('Planned route'));
 button('Current capacity').props.onClick();tree=render();
 const currentDialog=find(tree,'CapacityEditDialog');
 assert.equal(find(currentDialog,'SavedCapacityConditions').props.current.vehicle_id,'truck');
 assert.equal(find(currentDialog,'Text',node=>node.props.message==='Available space: {percent}%').props.values.percent,35);
 assert.equal(find(currentDialog,'form'),undefined);
 const options=nodes(currentDialog).filter(node=>node.type==='button');
 assert.equal(options.length,1);options[0].props.onClick();tree=render();
 assert.equal(observer.paused,false);map.props.onSelectSignal('PLANNED');tree=render();const dialog=find(tree,'CapacityEditDialog');assert.ok(dialog,'visible planned lane has a real review destination');assert.equal(dialog.props.title,'Planned route');assert.equal(observer.paused,true);
 const summary=find(dialog,'p',node=>node.props.className==='reviewValue');assert.deepEqual(summary.props.children,['Estimated space available: 75%']);
 assert.deepEqual(find(dialog,'RouteStops').props,{kind:'leg',compact:true,labels:points.map(point=>point.label),children:[]});
 for(const [label,time]of [['Departs {time} EAT',leg.starts],['Arrives {time} EAT',leg.ends],['Estimate updated {time} EAT',leg.space_updated_at]])assert.equal(find(dialog,'Text',node=>node.props.message===label).props.values.time,routeReportTime(time,'en'));
 assert.ok(find(dialog,'Text',node=>node.props.message==='Route information only'));
 assert.equal(find(dialog,'form'),undefined);assert.equal(find(dialog,'input'),undefined);assert.equal(find(dialog,'TripPlanEditor'),undefined);assert.equal(find(dialog,'ProviderCargoSpacePhoto'),undefined);
 const actions=nodes(dialog).filter(node=>node.type==='button');assert.equal(actions.length,1);assert.ok(find(actions[0],'Text',node=>node.props.message==='Close'));actions[0].props.onClick();tree=render();assert.equal(find(tree,'CapacityEditDialog'),undefined);assert.equal(observer.paused,false);assert.deepEqual(find(tree,'CapacityLocationMap').props.additionalRoutes,initialRoutes);
 // Missing dates and a missing/invalid estimate stay unknown, never become an
 // assumed loaded shipment, booking or invented scheduled time.
 props.capacities[0].planned_legs=[{...leg,starts:null,ends:null,reserved:null,space_updated_at:null}];tree=render();find(tree,'CapacityLocationMap').props.onSelectSignal('PLANNED');tree=render();const unknown=find(tree,'CapacityEditDialog');assert.deepEqual(find(unknown,'p',node=>node.props.className==='reviewValue').props.children,['Future space estimate not reported']);assert.ok(find(unknown,'Text',node=>node.props.message==='Dates not provided'));assert.equal(find(unknown,'Text',node=>node.props.message==='Departs {time} EAT'),undefined);
 find(unknown,'button').props.onClick();
 // A stale client cache may supply extra records. It must never restore a
 // second plan, label it, or infer a replacement from an incomplete first leg.
 props.capacities[0].planned_legs=[leg,{...leg,route_id:'other',reserved:55,route_points:[...points].reverse()}];
 tree=render();find(tree,'CapacityLocationMap').props.onSelectSignal('PLANNED');tree=render();
 const single=find(tree,'CapacityEditDialog');
 assert.equal(nodes(single).filter(node=>node.type==='RouteStops').length,1);
 assert.deepEqual(find(single,'RouteStops').props.labels,points.map(point=>point.label));
 assert.equal(find(single,'h3'),undefined);
 find(single,'button').props.onClick();
 props.capacities[0].planned_legs=[{...leg,route_points:[points[0]]}];
 tree=render();find(tree,'CapacityLocationMap').props.onSelectSignal('PLANNED');
 assert.equal(find(render(),'CapacityEditDialog'),undefined);
});
