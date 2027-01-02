import * as dispatchSignals from '../src/lib/dispatch-signals.js';
import * as dispatchGroups from '../src/lib/business-workspaces/dispatch-groups.ts';
import {dispatchRowTrip} from '../src/lib/dispatch-row-trip.ts';
import * as exampleGroups from '../src/lib/dispatch-examples.js';
import * as localAvailability from '../src/lib/local-availability.js';
import * as journey from '../src/lib/capacity-journey.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as transporterKind from '../src/lib/transporter-kind.js';
import * as searchContract from '../src/lib/transporter-search.js';
import * as filterPresentation from '../src/lib/capacity-filter-presentation.ts';
import {privatePhotoFilterAvailable} from '../src/lib/business-capacity/photo-filter.js';
import {capacityVehicleIdentity,currentCapacitySelection} from '../src/lib/capacity-map-loading.js';
import {matchesProfileVehicle,profileVehicleNumber} from '../src/lib/vehicle-number.js';
import {networkTrackingHref} from '../src/lib/tracking-sessions/network-origin.js';
const {CAPACITY_FILTER_PRESENTATION}=filterPresentation;

const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,predicate=()=>true)=>nodes(tree).find(node=>node.type===type&&predicate(node));
const text=tree=>tree==null||typeof tree==='boolean'?'':typeof tree==='string'||typeof tree==='number'?String(tree):Array.isArray(tree)?tree.map(text).join(' '):tree.type==='Text'?tree.props.message:text(tree.props?.children);
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const settle=async()=>{for(let index=0;index<8;index++)await Promise.resolve();};

function harness(name,{phone=false}={}){
 const states=[],refs=[],effects=[],memos=[];let stateIndex,refIndex,effectIndex,memoIndex,dirty=false,now=0,nextTimer=0;
 const timers=new Map(),requests=[];
 const clock={setTimeout(callback,delay){const id=++nextTimer;timers.set(id,{callback,at:now+delay});return id;},clearTimeout:id=>timers.delete(id),advance(delta){const end=now+delta;for(;;){const next=[...timers].filter(([,timer])=>timer.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].callback();}now=end;}};
 const react={
  useState(initial){const index=stateIndex++;if(!(index in states))states[index]=typeof initial==='function'?initial():initial;return [states[index],value=>{const next=typeof value==='function'?value(states[index]):value;if(!Object.is(next,states[index])){states[index]=next;dirty=true;}}];},
  useRef(initial){const index=refIndex++;return refs[index]||(refs[index]={current:initial});},useMemo(callback,deps){const index=memoIndex++,previous=memos[index];if(!previous||deps.some((value,position)=>!Object.is(value,previous.deps[position])))memos[index]={deps,value:callback()};return memos[index].value;},useCallback:callback=>callback,
  useEffect(create,deps){const index=effectIndex++,previous=effects[index];if(!previous||deps.some((value,position)=>!Object.is(value,previous.deps[position])))effects[index]={deps,create,cleanup:previous?.cleanup,pending:true};}
 };
 const node=(type,props,key)=>({type,props:props||{},key}),simple=new Proxy({},{get:(_target,key)=>key});
 const imports={'@/lib/local-availability.js':localAvailability,'./example-badge':{ExampleBadge:'ExampleBadge'},'./profile-origin-navigation':{returnedFromProfile:()=>null},'@/lib/capacity-journey.js':journey,react:{__esModule:true,default:react},'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'},'next/link':{__esModule:true,default:'Link'},'next/form':{__esModule:true,default:'form'},'lucide-react':simple,
  '@/components/localization':{Text:'Text',Localized:'Localized',useTranslation:()=>({t:message=>message})},'./localization':{Text:'Text',Localized:'Localized',useTranslation:()=>({t:(message,vars)=>vars?.percent==null?message:message.replace('{percent}',vars.percent)})},'./content-safety':{useBlockedProviders:()=>({blocked:[]})},
  '@/lib/transporter-search.js':searchContract,'@/lib/transporter-kind.js':transporterKind,'@/lib/capacity-filter-presentation':filterPresentation,'./transporter-search.module.css':{__esModule:true,default:simple},
  '@/lib/business-capacity/photo-filter.js':{privatePhotoFilterAvailable},
  '@/lib/tracking-sessions/network-origin.js':{networkTrackingHref},
  '@/lib/vehicle-number.js':{matchesProfileVehicle,profileVehicleNumber},
  '@/lib/capacity-map-loading.js':{capacityVehicleIdentity,currentCapacitySelection,loadCapacityMapWindow:()=>{throw Error('Unexpected map fetch');},reconcileCapacityMapWindow:()=>{throw Error('Unexpected map reconciliation');}},
  '@/lib/location-privacy.js':{BUSINESS_SEARCH_PRIVACY_KM:20,obscureCoordinate:()=>{throw Error('Unexpected location');},isValidCoordinate:()=>true},
  './capacity-configuration-picker':{CapacityConfigurationPicker:'Configuration'},'./capacity-multi-options':{CapacityMultiOptions:'Options'},'./ethiopia-place-input':{EthiopiaPlaceInput:'Place'},
  './dispatch-readiness':{useDispatchReadings:rows=>rows},
  '@/lib/dispatch-signals.js':dispatchSignals,
  './dispatch-vehicle-work':{DispatchVehicleWork:'DispatchVehicleWork'},
  './fleet-shifts':{FleetShifts:'FleetShifts'},
  './dispatch-groups':{DispatchGroups:'DispatchGroups'},
  '@/lib/business-workspaces/dispatch-groups':dispatchGroups,'./dispatch-groups.module.css':{__esModule:true,default:simple},
  '@/lib/browser-request':{browserRequest:(url,options)=>globalThis.fetch(url,options)},
  './dispatch-example-selector':{DispatchExampleSelector:'DispatchExampleSelector'},
  '@/lib/dispatch-examples.js':exampleGroups,
  './dispatch-provider-filter':{DispatchProviderFilter:'DispatchProviderFilter'},
  './date-picker':{DateTimePicker:'DateTimePicker'},'./public-capacity-map':{PublicCapacityMap:'Map'},'./map-truck-details':{MapTruckIdentity:'VehicleIdentity',MapTruckDocuments:'VehicleDocuments'},'./loading-state':{LoadingIndicator:'Loading'},
  './dispatch-vehicle-list.module.css':{__esModule:true,default:simple},
  '@/lib/vehicle-configurations':{vehicleConfigurationImage:()=>''},
  '@/lib/dispatch-row-trip':{dispatchRowTrip},
  './dispatch-vehicle-list':{DispatchVehicleList:'VehicleChoices'},
  './capacity-search-results':{CapacitySearchResults:'Results',CapacityDocumentFilters:'Documents'}
 };
 const source=readFileSync(new URL(`../src/components/${name}.tsx`,import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const browser={matchMedia:()=>({matches:phone,addEventListener(){},removeEventListener(){}}),addEventListener(){},removeEventListener(){},setTimeout:clock.setTimeout,setInterval:()=>0,clearInterval(){},isSecureContext:true};
 const document={visibilityState:'visible',addEventListener(){},removeEventListener(){}};
 const exports={};new Function('require','exports','window','document',compiled)(key=>{assert.ok(key in imports,'Unexpected dependency '+key);return imports[key];},exports,browser,document);
 let props,tree,childKey,hasChild=false;
 const render=value=>{props=value||props;for(let pass=0;pass<10;pass++){
  dirty=false;stateIndex=refIndex=effectIndex=memoIndex=0;tree=name==='public-capacity-feed'?exports.PublicCapacityFeed(props)
    :name==='dispatch-groups'?exports.DispatchGroups(props)
    :name==='dispatch-vehicle-list'?exports.DispatchVehicleList(props):exports.CapacitySearchResults(props);
  if(name==='public-capacity-feed'){
   if(tree.type==='Results')tree=tree.props.render({...tree,props:{...tree.props,render:undefined}});
   if(hasChild&&childKey!==tree.key){states.splice(stateIndex);refs.splice(refIndex);memos.splice(memoIndex);for(const effect of effects.splice(effectIndex))effect.cleanup?.();}
   childKey=tree.key;hasChild=true;tree=tree.type(tree.props);
  }
  for(const effect of effects)if(effect.pending){effect.pending=false;effect.cleanup?.();effect.cleanup=effect.create();}if(!dirty)return tree;
 }throw Error('Unsettled component');};
 const previous={setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,fetch:globalThis.fetch,requestAnimationFrame:globalThis.requestAnimationFrame};
 globalThis.setTimeout=clock.setTimeout;globalThis.clearTimeout=clock.clearTimeout;globalThis.requestAnimationFrame=callback=>callback();
 globalThis.fetch=(url,options)=>{const pending=deferred();requests.push({url,signal:options.signal,body:options.body,...pending});return pending.promise;};
 return {render,clock,requests,close(){for(const effect of effects)effect.cleanup?.();Object.assign(globalThis,previous);}};
}
const feedProps={initial:{items:[{id:'truck-1',provider_handle:'chosen'}],hasMore:false,nextCursor:null,pageSize:200},query:{status:'EMPTY',provider:'chosen',truck:'truck-1'}};
const input=tree=>find(tree,'Localized',node=>node.props.id==='capacity-market-search');
const form=tree=>find(tree,'form',node=>String(node.props.className).includes('capacity-people-search-form'));
const open=tree=>find(tree,'Localized',node=>node.props['aria-controls']==='capacity-filter-drawer').props.onClick();
const edit=(tree,value)=>input(tree).props.onChange({target:{value},currentTarget:{value}});
const submit=tree=>form(tree).props.onSubmit({preventDefault(){}});
const results=tree=>{const result=find(tree,'Results');return result?.props.active===false?undefined:result;};
const payload=title=>({items:[{kind:'COMPANY',key:title,title,handle:'provider',matching_trucks:2}],total:16,hasMore:true});

test('provider cards lead with chosen account identity without legacy category styling or private names',async()=>{
 const view=harness('capacity-search-results');try{
  let tree=view.render({query:{q:'Meron'},view:'open',searchPath:'/'});
  view.requests[0].resolve({ok:true,json:async()=>({items:[{key:'provider',kind:'OWNER_OPERATOR',accountName:'Blue Road',managerName:'Meron',title:'Legacy first name',handle:'blue-road',matching_trucks:1,owner:'PRIVATE-FATHER-NAME',city:'Adama'}],total:1,hasMore:false})});await settle();tree=view.render();
  assert.equal(text(find(tree,'h3')),'Blue Road');assert.equal(text(find(tree,'span',node=>node.props.className==='capacity-result-identifier')).replace(/\s+/g,''),'@blue-road');assert.ok(text(tree).includes('Account manager'));assert.ok(text(tree).includes('Meron'));assert.ok(!text(tree).includes('PRIVATE-FATHER-NAME'));
  const card=find(tree,'article');assert.equal(card.props.className,'capacity-result-card');assert.ok(!text(tree).includes('Owner-operator'));assert.ok(text(tree).includes('Solo Owner Operator'));
  assert.ok(find(tree,'Text',node=>node.props.message==='{count} result'));assert.ok(find(card,'Text',node=>node.props.message==='{count} vehicle'));
 }finally{view.close();}
});

test('provider result links the account and all matching vehicles without a driver-only card',async()=>{
 const view=harness('capacity-search-results');try{
  let tree=view.render({query:{q:'Blue Road'},view:'open',searchPath:'/'});
  view.requests[0].resolve({ok:true,json:async()=>({items:[{key:'provider',kind:'COMPANY',accountName:'Blue Road',managerName:'Meron',title:'Blue Road',handle:'blue-road',capacity_id:null,matching_trucks:2}],total:1,hasMore:false})});await settle();tree=view.render();
  assert.equal(text(find(tree,'h3')),'Blue Road');assert.ok(text(tree).includes('Multi Fleet Operator'));assert.ok(!text(tree).includes('Dawit'));
  const map=new URL(find(tree,'Link',node=>text(node).includes('Show vehicles on map')).props.href,'http://localhost');assert.equal(map.searchParams.get('provider'),'blue-road');assert.equal(map.searchParams.has('truck'),false);
  assert.equal(find(tree,'a',node=>text(node)==='Profile').props.href,'/@blue-road');
 }finally{view.close();}
});

test('drawer-only Unicode minimum and 500ms typing pause coalesce into one current search',()=>{
 const view=harness('public-capacity-feed');try{
  let tree=view.render({...feedProps,query:{...feedProps.query,q:'Saved draft'}});view.clock.advance(500);tree=view.render();assert.equal(results(tree),undefined);
  open(tree);tree=view.render();edit(tree,'😀');tree=view.render();view.clock.advance(500);tree=view.render();assert.equal(results(tree),undefined);
  assert.ok(text(tree).includes('Enter at least two characters.'));
  edit(tree,'  Ab  ');tree=view.render();view.clock.advance(499);tree=view.render();assert.equal(results(tree),undefined);
  edit(tree,'  Addis  ');tree=view.render();view.clock.advance(499);tree=view.render();assert.equal(results(tree),undefined);
  view.clock.advance(1);tree=view.render();assert.deepEqual(results(tree).props.query,{q:'Addis'});
  assert.equal(find(tree,'Localized',node=>node.props.as==='aside').props['aria-label'],'Transporter search');
 }finally{view.close();}
});

test('typing and clear discard results immediately while preserving applied map state and identity',()=>{
 const view=harness('public-capacity-feed');try{
  let tree=view.render(feedProps);open(tree);tree=view.render();const before=find(tree,'Map').props;
  edit(tree,'First');tree=view.render();submit(tree);tree=view.render();assert.ok(results(tree));
  edit(tree,'Second');tree=view.render();assert.equal(results(tree),undefined);view.clock.advance(500);tree=view.render();assert.equal(results(tree).props.query.q,'Second');
  find(tree,'Localized',node=>node.props['aria-label']==='Clear search').props.onClick();tree=view.render();assert.equal(input(tree).props.value,'');assert.equal(results(tree),undefined);view.clock.advance(500);tree=view.render();assert.equal(results(tree),undefined);
  const after=find(tree,'Map').props;assert.equal(after.selectedId,before.selectedId);assert.equal(after.items,before.items);assert.equal(after.viewer,before.viewer);assert.equal(after.keepItemsInView,true);
  edit(tree,'Again');tree=view.render();submit(tree);tree=view.render();find(tree,'Map').props.onSelect('truck-1');tree=view.render();assert.equal(results(tree),undefined);open(tree);tree=view.render();assert.equal(results(tree),undefined);view.clock.advance(500);tree=view.render();assert.equal(results(tree).props.query.q,'Again');
 }finally{view.close();}
});

test('composition suppresses lookup and immediate submission consumes its delayed duplicate',()=>{
 const view=harness('public-capacity-feed');try{
  let tree=view.render(feedProps);open(tree);tree=view.render();input(tree).props.onCompositionStart();tree=view.render();edit(tree,'አዲ');tree=view.render();view.clock.advance(500);tree=view.render();assert.equal(results(tree),undefined);
  submit(tree);tree=view.render();assert.equal(results(tree),undefined);
  let prevented=false;input(tree).props.onKeyDown({key:'Enter',nativeEvent:{isComposing:true},preventDefault(){prevented=true;}});assert.equal(prevented,true);
  input(tree).props.onCompositionEnd({currentTarget:{value:'አዲ'}});tree=view.render();submit(tree);tree=view.render();const current=results(tree);assert.equal(current.props.query.q,'አዲ');
  view.clock.advance(500);tree=view.render();assert.equal(results(tree).key,current.key);
  find(tree,'button',node=>node.props['data-testid']==='capacity-search-back').props.onClick();tree=view.render();assert.equal(results(tree),undefined);view.clock.advance(500);tree=view.render();assert.equal(results(tree),undefined);
 }finally{view.close();}
});

test('one issued lookup settles before the latest queued query; late body cannot render obsolete matches',async()=>{
 const view=harness('capacity-search-results');try{
  let tree=view.render({query:{q:'First'},mapQuery:{status:'EMPTY',provider:'chosen'},view:'open',searchPath:'/'});const first=view.requests[0],body=deferred();first.resolve({ok:true,json:()=>body.promise});await settle();
  tree=view.render({query:{q:'Second'},mapQuery:{status:'EMPTY',provider:'chosen'},view:'open',searchPath:'/'});assert.equal(first.signal.aborted,false);assert.equal(view.requests.length,1);assert.ok(!text(tree).includes('Obsolete match'));
  body.resolve(payload('Obsolete match'));await settle();tree=view.render();assert.equal(view.requests.length,2);assert.ok(!text(tree).includes('Obsolete match'));
  const second=view.requests[1];second.resolve({ok:true,json:async()=>payload('Current match')});await settle();tree=view.render();assert.ok(text(tree).includes('Current match'));
  const link=find(tree,'Link',node=>text(node).includes('Show vehicles on map'));const url=new URL(link.props.href,'http://localhost');assert.equal(url.searchParams.get('status'),'EMPTY');assert.equal(url.searchParams.get('provider'),'provider');assert.equal(url.searchParams.has('q'),false);
  view.render({query:{q:'Third'},view:'open',searchPath:'/'});view.close();assert.equal(view.requests[2].signal.aborted,true);
 }finally{view.close();}
});

test('bounded timeout retains private view and retry starts the same authorized request',async()=>{
 const view=harness('capacity-search-results');try{
  let tree=view.render({query:{q:'Addis',status:'EMPTY'},view:'private',searchPath:'/'});const request=view.requests[0],url=new URL(request.url,'http://localhost');assert.equal(url.searchParams.get('view'),'private');assert.equal(url.searchParams.get('page'),'1');
  view.clock.advance(searchContract.TRANSPORTER_SEARCH_TIMEOUT_MS);tree=view.render();assert.equal(request.signal.aborted,true);assert.ok(text(tree).includes('Search is temporarily unavailable. Please try again.'));
  find(tree,'button',node=>text(node).includes('Try again')).props.onClick();tree=view.render();assert.equal(view.requests.length,2);assert.equal(view.requests[1].url,request.url);
  view.requests[1].resolve({ok:false,json:async()=>({})});await settle();tree=view.render();assert.ok(text(tree).includes('Search is temporarily unavailable. Please try again.'));
 }finally{view.close();}
});

test('query change resets bounded result pagination to page one',async()=>{
 const view=harness('capacity-search-results');try{
  let tree=view.render({query:{q:'First'},view:'open',searchPath:'/'});view.requests[0].resolve({ok:true,json:async()=>payload('First match')});await settle();tree=view.render();
  find(tree,'button',node=>text(node)==='Next').props.onClick();tree=view.render();assert.equal(new URL(view.requests[1].url,'http://localhost').searchParams.get('page'),'2');
  view.requests[1].resolve({ok:true,json:async()=>payload('Page two')});await settle();tree=view.render();
  tree=view.render({query:{q:'Second'},view:'open',searchPath:'/'});assert.equal(new URL(view.requests.at(-1).url,'http://localhost').searchParams.get('page'),'1');assert.ok(!text(tree).includes('First match'));
 }finally{view.close();}
});

test('web profile search advertises illustrative source support with the selected device filter',()=>{
 const view=harness('capacity-search-results');try{
  view.render({query:{q:'Operator',locationSource:'GPS'},view:'open',searchPath:'/'});
  const params=new URL(view.requests[0].url,'http://localhost').searchParams;
  assert.equal(params.get('locationSource'),'GPS');assert.equal(params.get('exampleLocations'),'1');
 }finally{view.close();}
});

test('clear and close invalidate interest without overlapping a still-issued lookup',async()=>{
 const view=harness('capacity-search-results');try{
  const props={query:{q:'First'},view:'open',searchPath:'/'};let tree=view.render(props);const first=view.requests[0];
  tree=view.render({...props,active:false,query:{q:''}});assert.equal(tree,null);assert.equal(first.signal.aborted,false);
  tree=view.render({...props,query:{q:'Latest'},active:true});assert.equal(view.requests.length,1);
  tree=view.render({...props,active:false,query:{q:''}});first.resolve({ok:true,json:async()=>payload('Obsolete')});await settle();tree=view.render();assert.equal(tree,null);assert.equal(view.requests.length,1);
  tree=view.render({...props,query:{q:'Newest'},active:true});assert.equal(view.requests.length,2);assert.equal(new URL(view.requests[1].url,'http://localhost').searchParams.get('q'),'Newest');
 }finally{view.close();}
});

test('access scope changes abort old transport and malformed decoding remains retryable',async()=>{
 const view=harness('capacity-search-results');try{
  const props={query:{q:'Addis'},view:'open',searchPath:'/'};view.render(props);const first=view.requests[0];
  let tree=view.render({...props,view:'private'});assert.equal(first.signal.aborted,true);assert.equal(view.requests.length,2);assert.equal(new URL(view.requests[1].url,'http://localhost').searchParams.get('view'),'private');
  view.requests[1].resolve({ok:true,json:async()=>null});await settle();tree=view.render();assert.ok(text(tree).includes('Search is temporarily unavailable. Please try again.'));
  find(tree,'button',node=>text(node).includes('Try again')).props.onClick();view.render();assert.equal(view.requests.length,3);
 }finally{view.close();}
});

test('profile search ignores every truck filter while Show trucks receives the actual map query',()=>{
 const restrictive={status:'PARTIAL',vehicleCategory:'Cargo van',loadType:'PTL',stopOption:'SPLIT_STOP',freshness:'FRESH',ownerDocs:'IDENTITY',driverDocs:'DRIVER_IDENTITY',truckDocs:'VEHICLE_OWNERSHIP',origin:'Origin',destination:'Destination',originPlaceRef:'origin-ref',destinationPlaceRef:'destination-ref',truckCity:'City',nearLat:'9',nearLng:'38',nearRadiusKm:'20',provider:'chosen',truck:'truck-1'};
 for(const apiPath of ['/api/public/capacity','/api/shared-capacity']){
  const view=harness('public-capacity-feed');try{
   let tree=view.render({...feedProps,query:restrictive,apiPath});open(tree);tree=view.render();edit(tree,'Same transporter');tree=view.render();submit(tree);tree=view.render();
   assert.deepEqual(results(tree).props.query,{q:'Same transporter'});assert.deepEqual(results(tree).props.mapQuery,restrictive);assert.equal(results(tree).props.view,apiPath==='/api/shared-capacity'?'private':'open');
  }finally{view.close();}
 }
});

test('web map exposes location-source choices in open and shared filters without a separate space-needed control',()=>{
 for(const [apiPath,searchPath] of [['/api/public/capacity','/'],['/api/shared-capacity','/shared-capacity']]){
  const view=harness('public-capacity-feed');try{
   let tree=view.render({...feedProps,apiPath,searchPath,query:{locationSource:'GPS,MOBILE'}});
   const source=find(tree,'Options',node=>node.props.name==='locationSource');
   assert.ok(source);assert.equal(source.props.value,'GPS,MOBILE');
   assert.deepEqual(source.props.options,[['GPS','GPS device'],['MOBILE','Driver’s phone']]);
   assert.equal(find(tree,'Options',node=>node.props.name==='loadType'),undefined);
   assert.equal(find(tree,'Link',node=>text(node).trim()==='Clear').props.href,searchPath);
   const trigger=find(tree,'Localized',node=>String(node.props.className).includes('capacity-filter-trigger'));
   assert.equal(trigger.props['aria-label'],'Vehicle filters');assert.equal(text(trigger).trim(),'Filter 1');
   source.props.onChange('MOBILE');tree=view.render();
   assert.equal(find(tree,'Options',node=>node.props.name==='locationSource').props.value,'MOBILE');
  }finally{view.close();}
 }
});

test('applied map-query changes reset only map state and retain the live search boundary',()=>{
 const view=harness('public-capacity-feed');try{
  let tree=view.render({...feedProps,query:{status:'EMPTY'}});open(tree);tree=view.render();edit(tree,'Current profile');tree=view.render();submit(tree);tree=view.render();const version=results(tree).props.requestVersion;
  tree=view.render({...feedProps,query:{status:'PARTIAL',vehicleCategory:'Cargo van',ownerDocs:'IDENTITY'}});
  assert.equal(input(tree).props.value,'Current profile');assert.equal(find(tree,'Localized',node=>node.props.as==='aside').props['aria-hidden'],false);assert.equal(results(tree).props.requestVersion,version);assert.deepEqual(results(tree).props.query,{q:'Current profile'});
 }finally{view.close();}
});

test('the profile worker retains its page and result without another request when only map filters change',async()=>{
 const view=harness('capacity-search-results');try{
  const props={query:{q:'Current'},mapQuery:{status:'EMPTY'},view:'open',searchPath:'/'};let tree=view.render(props);view.requests[0].resolve({ok:true,json:async()=>payload('Current')});await settle();tree=view.render();
  find(tree,'button',node=>text(node)==='Next').props.onClick();tree=view.render();view.requests[1].resolve({ok:true,json:async()=>payload('Current page two')});await settle();tree=view.render();
  tree=view.render({...props,mapQuery:{status:'PARTIAL',vehicleCategory:'Cargo van',ownerDocs:'IDENTITY'}});assert.equal(view.requests.length,2);assert.ok(text(tree).includes('Current page two'));
  const url=new URL(find(tree,'Link',node=>text(node).includes('Show vehicles on map')).props.href,'http://localhost');assert.equal(url.searchParams.get('status'),'PARTIAL');assert.equal(url.searchParams.get('vehicleCategory'),'Cargo van');assert.equal(url.searchParams.get('ownerDocs'),'IDENTITY');
 }finally{view.close();}
});

test('Dispatch coverage switches between area and route and clears incompatible journey controls',()=>{
 const view=harness('public-capacity-feed');try{
  const props={...feedProps,apiPath:'/api/business-workspaces/11111111-1111-4111-8111-111111111111/capacity',query:{providers:'partner-a,partner-b',routeScope:'CURRENT',status:'PARTIAL',originPlaceRef:'origin-ref',origin:'Adama',destinationPlaceRef:'destination-ref',destination:'Dire Dawa',directionMode:'EITHER',truckCityPlaceRef:'point-ref',truckCity:'Sebeta',locationSource:'GPS'}};
  let tree=view.render(props);
  find(tree,'Localized',node=>node.props['aria-label']==='Vehicle filters').props.onClick();tree=view.render();
  const groups=nodes(tree).filter(node=>node.type==='details'&&node.props['data-filter-section']);
  assert.deepEqual(groups.map(node=>node.props['data-filter-section']),['providers','vehicle','location','availability','more']);
  assert.deepEqual(groups.map(node=>Boolean(node.props.open)),[false,true,false,false,false]);
  assert.ok(nodes(groups[1]).includes(groups[2]),'Vehicle location sits inside Vehicle');
  assert.equal(find(groups[2],'Place',node=>node.props.placeRefName==='truckCityPlaceRef').props.defaultPlaceRef,'point-ref');
  assert.equal(find(groups[0],'DispatchProviderFilter').props.value,'partner-a,partner-b');
  const mode=value=>find(tree,'button',node=>nodes(node).some(child=>child.type==='Text'&&child.props.message===value));
  const scope=()=>find(tree,'select',node=>node.props.name==='routeScope');
  assert.equal(mode('Route'),undefined);
  assert.equal(mode('Area'),undefined);
  assert.deepEqual(nodes(scope()).filter(node=>node.type==='option').map(node=>node.props.value),['','CURRENT','PLANNED','PREFERRED']);
  assert.equal(find(tree,'Options',node=>node.props.name==='status').props.options.some(([value])=>value==='FULL'),false);
  let area=find(tree,'fieldset',node=>node.props['data-query-shape']==='AREA'),route=find(tree,'fieldset',node=>node.props['data-query-shape']==='ROUTE');assert.equal(area.props.disabled,true);assert.equal(route.props.disabled,false);
  scope().props.onChange({target:{value:'PLANNED'}});tree=view.render();
  assert.equal(find(tree,'Place',node=>node.props.placeRefName==='originPlaceRef').props.defaultPlaceRef,'origin-ref');
  assert.equal(find(tree,'Options',node=>node.props.name==='status').props.value,'');
  scope().props.onChange({target:{value:'PREFERRED'}});tree=view.render();assert.equal(mode('Route').props['aria-pressed'],true);
  mode('Area').props.onClick();tree=view.render();area=find(tree,'fieldset',node=>node.props['data-query-shape']==='AREA');route=find(tree,'fieldset',node=>node.props['data-query-shape']==='ROUTE');assert.equal(area.props.disabled,false);assert.equal(route.props.disabled,true);assert.equal(route.props.hidden,true);
  assert.equal(find(tree,'input',node=>node.props.name==='geometry').props.value,'RADIUS');assert.equal(find(area,'Place').props.placeRefName,'currentAreaPlaceRef');assert.equal(find(route,'Place').props.defaultPlaceRef,'');
  assert.ok(!find(tree,'Place',node=>node.props.placeRefName==='truckCityPlaceRef'));assert.ok(!find(tree,'Options',node=>['status','stopOption','freshness','locationSource'].includes(node.props.name)));
  mode('Route').props.onClick();tree=view.render();assert.equal(find(tree,'fieldset',node=>node.props['data-query-shape']==='ROUTE').props.disabled,false);assert.equal(find(tree,'input',node=>node.props.name==='geometry').props.value,'ROUTE');
  scope().props.onChange({target:{value:'PLANNED'}});tree=view.render();assert.equal(mode('Area'),undefined);assert.equal(find(tree,'Options',node=>node.props.name==='status').props.options[1][1],'Some space available (estimate)');assert.equal(find(tree,'DispatchProviderFilter').props.value,'partner-a,partner-b');
 }finally{view.close();}
});
test('web preview starts with a route, and retains existing area deep links',()=>{
 const view=harness('public-capacity-feed');try{
  let tree=view.render({...feedProps,query:{}});assert.equal(find(tree,'fieldset',node=>node.props['data-query-shape']==='ROUTE').props.disabled,false);assert.ok(!find(tree,'details',node=>node.props['data-filter-section']==='location').props.open);
  tree=view.render({...feedProps,query:{currentAreaPlaceRef:'area',currentArea:'Adama'}});assert.equal(find(tree,'fieldset',node=>node.props['data-query-shape']==='AREA').props.disabled,false);assert.ok(!find(tree,'DispatchProviderFilter'));
 }finally{view.close();}
});


test('the rendered vehicle exit keeps the map while explicit Search restores the saved draft',()=>{
 const view=harness('public-capacity-feed');try{
  let tree=view.render(feedProps);const original=find(tree,'Map').props.items;
  find(tree,'Map').props.onDeselect();tree=view.render();
  const drawer=()=>find(tree,'Localized',node=>node.props.id==='capacity-filter-drawer');
  assert.equal(drawer().props['aria-hidden'],true,'the rendered Back to map handler leaves search closed');
  assert.equal(find(tree,'Map').props.selectedId,null);
  assert.equal(find(tree,'Map').props.items,original,'changing view does not replace the loaded map collection');
  find(tree,'Map').props.onSelect('truck-1');tree=view.render();open(tree);tree=view.render();
  assert.equal(drawer().props['aria-hidden'],false,'Search is an explicit request even with a selected vehicle');
  edit(tree,'Saved query');tree=view.render();
  find(tree,'button',node=>node.props['data-testid']==='capacity-search-back').props.onClick();tree=view.render();
  assert.equal(drawer().props['aria-hidden'],true);
  open(tree);tree=view.render();assert.equal(input(tree).props.value,'Saved query','Back to map keeps the search draft');
 }finally{view.close();}
});

for(const phone of [true,false])test(`web ${phone?'phone':'wide'} search isolates only covered map controls and restores them on close`,()=>{
 const view=harness('public-capacity-feed',{phone});try{
  let tree=view.render(feedProps);const items=find(tree,'Map').props.items;
  open(tree);tree=view.render();
  const surface=find(tree,'section',node=>node.props.id==='capacity-map-view');
  const toolbar=find(tree,'div',node=>node.props.className==='capacity-drawer-handle capacity-map-controls');
  assert.equal(surface.props.inert,phone);assert.equal(toolbar.props.inert,phone);
  assert.equal(surface.props['aria-hidden'],phone||undefined);
  assert.equal(find(tree,'Map').props.items,items,'accessibility isolation keeps the map mounted with its loaded collection');
  find(tree,'button',node=>node.props['data-testid']==='capacity-search-back').props.onClick();tree=view.render();
  assert.equal(find(tree,'section',node=>node.props.id==='capacity-map-view').props.inert,false);
 }finally{view.close();}
});

test('vehicle inspection temporarily hides visitor exploration without remounting its map',()=>{
 const view=harness('public-capacity-feed');try{
  let tree=view.render({...feedProps,query:{status:'EMPTY'}});const items=find(tree,'Map').props.items;
  const viewerGroup=()=>find(tree,'Localized',node=>node.props.className==='capacity-visitor-location');
  assert.ok(viewerGroup());find(tree,'Map').props.onSelect('truck-1');tree=view.render();
  assert.equal(viewerGroup(),undefined);assert.equal(find(tree,'Map').props.items,items);
  find(tree,'Map').props.onDeselect();tree=view.render();assert.ok(viewerGroup());
 }finally{view.close();}
});

test('vehicle list pages the authorized map rows and keeps hidden trip details out of coverage matches',()=>{
 const view=harness('dispatch-vehicle-list');
 try{
  const current={id:'current',vehicle_make:'Isuzu',provider_name:'Fleet',status:'EMPTY',availability_geometry:'ROUTE',
   current_route_points:[{label:'Origin, Country'},{label:'Destination, Country'}]};
  const items=[current,{...current,id:'preferred',matched_preferred:true},
   {...current,id:'planned',current_signal_geometry_visible:false,planned_legs:[{}]},
   {...current,id:'position',map_position_only:true}];
  let chosen,limit=2;
  const render=()=>view.render({items,limit,onMore:()=>limit+=2,onChoose:id=>chosen=id});
  const rows=tree=>nodes(tree).filter(node=>node.props?.['data-dispatch-choice']);
  let tree=render();
  assert.equal(rows(tree).length,2);
  assert.match(text(rows(tree)[0]),/Origin\s+→\s+Destination/);
  assert.match(text(rows(tree)[0]),/Available space:/);
  assert.match(text(rows(tree)[1]),/Preferred coverage/);
  find(tree,'button',button=>text(button)==='More').props.onClick();
  tree=render();
  assert.equal(rows(tree).length,4);
  assert.match(text(rows(tree)[2]),/Planned route/);
  for(const row of rows(tree).slice(1))assert.doesNotMatch(text(row),/Origin|Destination|Available space:/);
  rows(tree)[2].props.onClick();
  assert.equal(chosen,'planned');
  assert.equal(view.requests.length,0);
 }finally{view.close();}
});

test('Dispatch rows compare the matching trip on both single and mixed route searches',()=>{
 const view=harness('dispatch-vehicle-list');
 try{
  const planned={route_id:'future',reserved:25,route_points:[{label:'B, Country'},{label:'C, Country'}]};
  const vehicle={id:'truck',vehicle_make:'Isuzu',provider_name:'Fleet',status:'PARTIAL',available_percent:30,
   available_percent_reported_at:'2026-12-23T00:00:00Z',availability_geometry:'ROUTE',
   current_route_points:[{label:'A, Country'},{label:'B, Country'}],matched_routes:['future'],planned_legs:[planned]};
  const row=override=>text(view.render({items:[{...vehicle,...override}],limit:1}));
  assert.match(row({}),/Planned route.*B → C.*Estimated space available: 75%/);
  assert.match(row({matched_routes:['future','current']}),/A → B.*Available space: 30%/);
  assert.match(row({matched_routes:['current']}),/A → B.*Available space: 30%/);
  assert.match(row({planned_legs:[{...planned,reserved:0}]}),/Estimated space available: 100%/);
  assert.match(row({planned_legs:[{...planned,reserved:100}]}),/Estimated space available: 0%/);
  assert.match(row({planned_legs:[{...planned,reserved:null}]}),/Future space estimate not reported/);
  assert.doesNotMatch(row({matched_routes:['another']}),/A → B|B → C|30%|75%/);
  for(const override of [{matched_preferred:true},{map_position_only:true},{current_signal_geometry_visible:false}]){
   assert.doesNotMatch(row(override),/A → B|B → C|30%|75%/);
  }
  assert.equal(view.requests.length,0);
 }finally{view.close();}
});

test('the guest selection scopes the map, vehicle list, profile lookup and filter clear together',()=>{
 const van={id:'van',cargo_configuration:'Cargo van'},box={id:'truck',cargo_configuration:'Light Box Truck'};
 const props={initial:{...feedProps.initial,items:[van,box]},preview:true,showExampleGroups:true,query:{view:'private',exampleGroup:'express'}};
 const view=harness('public-capacity-feed');try{
  let tree=view.render(props);
  assert.equal(find(tree,'DispatchExampleSelector').props.value,'express');
  assert.deepEqual(find(tree,'Map').props.items,[van]);
  assert.equal(find(tree,'input',node=>node.props.name==='exampleGroup').props.value,'express');
  open(tree);tree=view.render();
  assert.deepEqual(find(tree,'VehicleChoices').props.items,[van]);
  edit(tree,'Addis');tree=view.render();view.clock.advance(500);tree=view.render();
  assert.deepEqual(results(tree).props.query,{q:'Addis',exampleGroup:'express'});
  const clear=find(tree,'Link',node=>text(node).includes('Clear'));
  assert.equal(clear.props.href,'/?view=private&exampleGroup=express');
 }finally{view.close();}
});

test('changing the active team clears the previous map, selection and dispatch-group controls',()=>{
 const view=harness('public-capacity-feed');
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222';
 const dispatchGroup='33333333-3333-4333-8333-333333333333';
 const props={...feedProps,query:{view:'private',dispatchGroup},apiPath:'/api/business-workspaces/'+a+'/capacity'};
 try{
  let tree=view.render(props);
  find(tree,'Map').props.onSelect('truck-1');tree=view.render();
  assert.equal(find(tree,'Map').props.selectedId,'truck-1');
  open(tree);tree=view.render();edit(tree,'Addis');tree=view.render();view.clock.advance(500);tree=view.render();
  assert.deepEqual(results(tree).props.query,{q:'Addis',dispatchGroup});
  const other={id:'truck-2',provider_handle:'different'};
  tree=view.render({...props,apiPath:'/api/business-workspaces/'+b+'/capacity',initial:{...feedProps.initial,items:[other]}});
  assert.deepEqual(find(tree,'Map').props.items,[other]);
  assert.equal(find(tree,'Map').props.selectedId,null);
  assert.equal(find(tree,'DispatchExampleSelector'),undefined);
 }finally{view.close();}
});

test('Dispatch returns from a vehicle or partner to the same team, group and journey',()=>{
 const workspace='11111111-1111-4111-8111-111111111111';
 const dispatchGroup='22222222-2222-4222-8222-222222222222';
 const apiPath='/api/business-workspaces/'+workspace+'/capacity';
 for(const scope of [{vehicle:'LG-VEH-001'},{provider:'partner',vehicle:'LG-VEH-001'},{truck:'truck-1'},{provider:'partner'}]){
  const view=harness('public-capacity-feed');
  try{
   const shared={view:'private',dispatchGroup,routeScope:'CURRENT',photoMaxAgeHours:'24',origin:'Adama'};
   let tree=view.render({...feedProps,apiPath,query:{...shared,...scope,q:'partner',cursor:'old'}});
   find(tree,'Localized',node=>node.props['aria-label']==='Vehicle filters').props.onClick();
   tree=view.render();
   const release=find(find(tree,'p',node=>node.props.className==='capacity-identity-filter'),'Link');
   assert.ok(release,'The filter must explain how to leave a vehicle-only view');
   const params=href=>Object.fromEntries(new URL(href,'http://localhost').searchParams);
   assert.deepEqual(params(release.props.href),{...shared,workspace});
   assert.equal(find(tree,'input',node=>node.props.name==='workspace').props.value,workspace);
   assert.equal(find(tree,'input',node=>node.props.name==='dispatchGroup').props.value,dispatchGroup);
   assert.deepEqual(params(find(tree,'Link',node=>text(node).trim()==='Clear').props.href),{view:'private',workspace});
   open(tree);tree=view.render();edit(tree,'Fleet');tree=view.render();submit(tree);tree=view.render();
   assert.equal(results(tree).props.mapQuery.workspace,workspace);
   assert.deepEqual(results(tree).props.query,{q:'Fleet',dispatchGroup});
  }finally{view.close();}
 }
});

test('using filters in an explicitly opened example map never switches to private Dispatch',()=>{
 const view=harness('public-capacity-feed');
 try{
  const tree=view.render({...feedProps,apiPath:'/api/public/capacity',preview:true,query:{view:'example',status:'EMPTY'}});
  assert.equal(find(tree,'input',node=>node.props.name==='view')?.props.value,'example');
  assert.equal(find(tree,'input',node=>node.props.name==='workspace'),undefined);
  assert.equal(find(tree,'Link',node=>text(node).trim()==='Clear').props.href,'/?view=example');
 }finally{view.close();}
});


test('dispatch group guidance is manager-only, optional on create and preserved by ordinary renames',async()=>{
 const workspaceId='11111111-1111-4111-8111-111111111111';
 const group={id:'11111111-1111-4111-8111-111111111113',name:'City group',vehicleIds:[],revision:2,operation:'LOCAL'};
 for(const action of ['read','create','choose','rename','reset','preserve']){
  const view=harness('dispatch-groups');
  const saved={...group,operation:action==='preserve'?'SHARED':group.operation};
  try{
   const data={groups:[saved],vehicles:[],workspaceId,canManage:action!=='read',hasMore:false};
   view.render({workspaceId,value:group.id,onChange(){}});
   view.clock.advance(0);
   view.requests[0].resolve({response:{ok:true},data:{ok:true,data}});
   await settle();
   const button=label=>find(view.render(),'button',node=>text(node).trim()===label);
   if(action==='read'){
    assert.equal(button('New group'),undefined);assert.equal(button('Edit group'),undefined);
    assert.equal(view.requests.length,1);continue;
   }
   const create=action==='create'||action==='choose';
   button(create?'New group':'Edit group').props.onClick();
   const select=()=>find(view.render(),'select');
   assert.equal(select().props.value,create?'GENERAL':saved.operation);
   const choices=nodes(select()).filter(node=>node.type==='option');
   assert.deepEqual(choices.map(node=>node.props.value),['GENERAL','LOCAL','TERMINAL',...(action==='preserve'?['SHARED']:[])]);
   assert.deepEqual(choices.slice(0,3).map(node=>text(node).trim()),['Direct freight','Express parcels','Depot transfers']);
   if(action!=='reset')find(view.render(),'input',node=>node.props.type==='text').props.onChange({target:{value:'Rift Valley'}});
   if(action==='choose'||action==='reset')select().props.onChange({target:{value:create?'TERMINAL':'GENERAL'}});
   assert.equal(view.requests.length,1);
   button(create?'Create group':'Save changes').props.onClick();
   assert.deepEqual(JSON.parse(view.requests[1].body),create?
     {action:'CREATE',name:'Rift Valley',vehicleIds:[],...(action==='choose'?{operation:'TERMINAL'}:{})}:
     {action:'RENAME',groupId:group.id,revision:group.revision,...(action==='reset'?{name:group.name,operation:'GENERAL'}:{name:'Rift Valley'})});
  }finally{view.close();}
 }
});
