import {FleetShifts} from '../components/fleet-shifts';
import {useDispatchPermission} from '../hooks/dispatch-permission';
import type {DirectoryPartnerAction} from '../components/transporter-directory-card';
import {DispatchPartners} from '../components/dispatch-partners';
import {WorkspaceRecovery} from '../components/workspace-recovery';
import {PracticeEntry} from '../components/practice-entry';
import {useBlockedProviders} from '../hooks/content-blocks';
import { useLanguage } from '../localization/provider';
import { useVisitor } from '../session/visitor-provider';
import {AppIcon} from '../components/app-icon';
import { Redirect,router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import { BackHandler, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import {TransporterDirectory} from '../components/transporter-directory';
import CapacityMap from '../components/CapacityMap';
import { apiOrigin,apiRequest } from '../api/http';
import {discoveryParams,filterCount,parseDiscovery,peopleSearchFilters,profileTruckFilters,initialPrivateCapacityFilters,type TruckFilters,type DiscoveryResult,type ProfileResult} from '../api/discovery';
import { DiscoveryFilters } from '../components/discovery-filters';
import {dispatchRowTrip} from '../../../../src/lib/dispatch-row-trip';
import {DispatchVehicleRows} from '../components/dispatch-vehicle-rows';
import { ResultsDrawer } from '../components/results-drawer';
import {Title,Copy,LoadingSkeleton,Page,palette} from '../components/ui';
import {AppLink} from '../components/app-link';
import {useAccount} from '../session/provider';
import {hasProviderHome,providerHomeHref} from '../navigation/destinations';
import { VEHICLE_CONFIGURATIONS } from '../../../../src/lib/vehicle-configurations';
import { DiscoveryResults } from '../components/discovery-results';
import { MapLoadingBar } from '../components/loading-bar';
import { capacityIntroduction } from '../../../../src/lib/platform-copy.js';
import {useGuestDispatchGroup} from '../components/guest-example-scope';
import {ExampleDispatchGroups} from '../components/example-dispatch-groups';
import {PublicWorkspaceHeader,WorkspaceModeTabs,workspaceHeaderStyles} from '../components/public-workspace-header';
import { loadCapacity, loadSharedCapacity, type CapacitySignal } from '../api/public-capacity';
import {transporterSearchQuery,TRANSPORTER_SEARCH_DELAY_MS,TRANSPORTER_SEARCH_TIMEOUT_MS} from '../../../../src/lib/transporter-search.js';
import {loadAccountCapacity,loadBusinessCapacity} from '../api/business-workspaces';
import {ApiError} from '../api/response';
import {useForegroundRefresh} from '../hooks/foreground-refresh';
import {capacityRefreshResult,currentCapacitySelection,pauseCapacityRefreshResult,type CapacityRefreshResult} from '../map/capacity-refresh';
import {withNetworkReturn,nativeNetworkDestination,nativePartnersHref} from '../navigation/network-return';
import {networkPartnersIntent} from '../../../../src/lib/network-return-intent.js';
import {BusinessDocuments} from '../components/business-documents';
import {BrokerSavedLanes} from '../components/broker-saved-lanes';
import {savedLaneFilters,savedLaneMapParams} from '../../../../src/lib/broker-saved-lanes.js';
export type BusinessCapacityContext={workspaceId:string;scopeKey:string;request:(path:string)=>Promise<unknown>};
export type AccountCapacityContext={scopeKey:string;request:(path:string)=>Promise<unknown>;networkHref?:'/network'|'/directory'};

const emptySignals:CapacitySignal[]=[];
type SearchState={generation:number;scopeKey:string;query:string;page:number;result:DiscoveryResult|null;loading:boolean;error:string};
type SearchRequest=Pick<SearchState,'generation'|'scopeKey'|'query'|'page'>&{load:(query:string,page:number,signal:AbortSignal)=>Promise<unknown>};

function useTransporterSearch({initialInput,enabled,scopeKey,load}:{initialInput:string;enabled:boolean;scopeKey:string;load:SearchRequest['load']}) {
  const [input,setInput]=useState(initialInput),[state,setState]=useState<SearchState|null>(null);
  const inputValue=useRef(initialInput);
  const generation=useRef(0),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const active=useRef<{controller:AbortController}|null>(null),queued=useRef<SearchRequest|null>(null);
  const requested=useRef<SearchRequest|null>(null);
  const cancelTimer=useCallback(()=>{if(timer.current!==null){clearTimeout(timer.current);timer.current=null;}},[]);
  const invalidate=useCallback((abort=false)=>{generation.current++;cancelTimer();queued.current=null;if(abort)active.current?.controller.abort();},[cancelTimer]);
  const run=useCallback(function start(request:SearchRequest) {
    if(request.generation!==generation.current)return;
    requested.current=request;
    const {generation:version,scopeKey,query,page}=request,fields={generation:version,scopeKey,query,page};
    setState({...fields,result:null,loading:true,error:''});
    if(active.current){queued.current=request;return;}
    const work={controller:new AbortController()};active.current=work;
    const timeout=setTimeout(()=>work.controller.abort('timeout'),TRANSPORTER_SEARCH_TIMEOUT_MS);
    void request.load(request.query,request.page,work.controller.signal).then(raw=>{
      const result=parseDiscovery(raw);
      if(request.generation===generation.current&&!work.controller.signal.aborted)setState({...fields,result,loading:false,error:''});
    }).catch(error=>{
      if(request.generation===generation.current&&(!work.controller.signal.aborted||work.controller.signal.reason==='timeout'))setState({...fields,result:null,loading:false,error:work.controller.signal.reason==='timeout'?'Search is temporarily unavailable. Please try again.':error instanceof Error?error.message:'Could not load transporters.'});
    }).finally(()=>{
      clearTimeout(timeout);if(active.current===work)active.current=null;
      const next=queued.current;queued.current=null;
      if(next&&next.generation===generation.current)start(next);
    });
  },[]);
  // Clear/close discard interest without pretending an HTTP abort cancels SQL.
  // Access-scope changes and unmount still clean up the transport itself.
  useEffect(()=>()=>{invalidate(true);setState(null);},[scopeKey,invalidate]);
  useEffect(()=>{if(enabled)return()=>{invalidate();setState(null);};},[enabled,invalidate]);
  useEffect(()=>{
    const query=transporterSearchQuery(input);if(!enabled||!query)return;
    const previous=requested.current;
    if(previous?.generation===generation.current&&previous.query===query&&previous.scopeKey===scopeKey)return;
    timer.current=setTimeout(()=>{timer.current=null;run({generation:generation.current,scopeKey,query,page:1,load});},TRANSPORTER_SEARCH_DELAY_MS);
    return cancelTimer;
  },[enabled,input,scopeKey,load,run,cancelTimer]);
  const changeInput=(value:string)=>{if(value===inputValue.current)return;invalidate();inputValue.current=value;setInput(value);setState(null);};
  const requestPage=(page=1)=>{const query=transporterSearchQuery(inputValue.current);if(!enabled||!query)return;invalidate();run({generation:generation.current,scopeKey,query,page,load});};
  const clear=useCallback(()=>{invalidate();inputValue.current='';setInput('');setState(null);},[invalidate]);
  const cancel=useCallback(()=>{invalidate();setState(null);},[invalidate]);
  const current=state?.scopeKey===scopeKey&&state.query===transporterSearchQuery(input)?state:null;
  const isCurrent=()=>Boolean(current&&current.generation===generation.current);
  return{input,changeInput,clear,cancel,submit:()=>requestPage(),onPage:(page:number)=>{if(isCurrent())requestPage(page);},retry:()=>{if(isCurrent())requestPage(current?.page||1);},state:current,isCurrent};
}

export default function App() {
  const params = useLocalSearchParams<{q?:string;view?:string;workspace?:string;dispatchGroup?:string;exampleGroup?:string;partners?:string;partnerQuery?:string;provider?:string;truck?:string;vehicle?:string;from?:string}>();
  const auth=useAccount(),session=auth.session;
  const {t}=useLanguage();
  const workspace=session?.user.role==='CUSTOMER'?session.user.selectedBusinessWorkspace:null;
  const directoryView=params.view==='directory'||params.view==='open';
  const exampleView=params.view==='example';
  const privateView=exampleView||params.view==='private'||!session&&!params.view&&Boolean(params.truck||params.provider||params.vehicle)||session?.user.role==='CUSTOMER'&&!directoryView;
  const business=useMemo<BusinessCapacityContext|undefined>(()=>privateView&&!exampleView&&workspace?.permissions.capacity&&session?{
    workspaceId:workspace.id,scopeKey:`${session.user.id}:${workspace.id}:${workspace.membershipRevision||''}:${session.user.hideExamples===true}`,request:auth.request
  }:undefined,[privateView,exampleView,workspace,session,auth.request]);
  const partnerHref=privateView&&workspace&&params.from==='partners'&&params.workspace===workspace.id&&typeof params.provider==='string'&&params.provider
    ?nativePartnersHref('connections','',workspace.id):'';
  const returnToPartners=useCallback(()=>{
    if(!partnerHref)return;
    if(Platform.OS==='android')router.replace(partnerHref);
    else if(router.canGoBack())router.back();
    else router.replace(partnerHref);
  },[partnerHref]);
  const partnerBack=partnerHref?<Pressable accessibilityRole="button" style={styles.partnerBack} onPress={returnToPartners}><AppIcon name="back" size={17} color={palette.blue}/><Text style={styles.link}>{t('Back')} · {t('Manage partners')}</Text></Pressable>:null;
  if(auth.busy)return <Page><LoadingSkeleton layout="map" accessibilityLabel="Restoring your account"/></Page>;
  if(!session&&(auth.restoreRetryable||auth.cleanupRequired||auth.error)){
    if(auth.restoreRetryable&&!auth.cleanupRequired)return <WorkspaceRecovery retry={auth.reload}/>;
    return <Redirect href={privateView?'/account?from=capacity':'/account'}/>;
  }
  if(exampleView&&session?.user.hideExamples)return <Redirect href="/"/>;
  if(params.dispatchGroup&&!session)return <Redirect href="/account?from=capacity"/>;
  const partnerIntent=params.partners?networkPartnersIntent(params.view,params.partners,params.partnerQuery,params.workspace):'';
  if(partnerIntent)return <Redirect href={session?nativeNetworkDestination(session,partnerIntent):withNetworkReturn('/account?from=capacity',partnerIntent)}/>;
  if(privateView&&!exampleView&&session?.state==='ONBOARDING')return <Redirect href="/signup"/>;
  if(privateView&&!exampleView&&session?.state==='JOIN_FLEET')return <Redirect href="/account"/>;
  if(!exampleView&&hasProviderHome(session))return <Redirect href={providerHomeHref(session,params)}/>;
  if(!exampleView&&privateView&&['TRANSPORTER','DRIVER'].includes(session?.user.role||''))return <Redirect href="/"/>;
  if(!exampleView&&privateView&&workspace&&params.workspace!==undefined&&params.workspace!==workspace.id){
    const returnTo=networkPartnersIntent(params.view,params.partners,params.partnerQuery,params.workspace);
    return <Page><Title message="Dispatch workflow"/><Copy message="This selection is no longer available in this workspace."/><AppLink href={withNetworkReturn('/workspaces',returnTo)} message="Switch workspace"/></Page>;
  }
  if(!exampleView&&privateView&&workspace&&!business){
    const verificationRequired=['BROKER','SHIPPER'].includes(workspace.kind)&&workspace.permissions.owner;
    return <Page><Title message="Dispatch workflow"/>{verificationRequired?<BusinessDocuments key={workspace.id} workspaceId={workspace.id} canManage verificationRequired activation onApproved={auth.reload}/>:<><Copy message="Your team access does not include that page. Contact your workspace admin."/><AppLink href="/business-account" message="Account"/></>}
      <PracticeEntry/>{!session?.user.hideExamples&&<AppLink href="/?view=example" message="View dispatch map"/>}</Page>;
  }
  if(!exampleView&&privateView&&session&&!business)return <Page><Copy message="Vehicles shared with you are not available for this account."/><AppLink href="/account" message="Account"/></Page>;
  if(params.view==='partners'&&session)return <Redirect href={workspace?nativePartnersHref('connections','',workspace.id):'/network'}/>;
  const initialQuery = typeof params.q === 'string' ? params.q : '';
  const initialMode=params.view==='partners'&&!session?'partners':privateView?'private':'open';
  let initialFilters:TruckFilters;
  try{initialFilters=privateView?initialPrivateCapacityFilters(params,Boolean(business)):{};}
  catch{return <Page><Copy message="Check your search and vehicle filters."/><AppLink href="/?view=private" message="Clear filters"/></Page>;}
  const brokerId=!exampleView&&privateView&&workspace?.kind==='BROKER'&&workspace.permissions.capacity?workspace.id:undefined;
  const guestGroup=!session&&privateView&&typeof params.exampleGroup==='string'?params.exampleGroup:undefined;
  return <Capacity key={JSON.stringify([initialMode,exampleView,brokerId,business?.scopeKey,session?.user.id,initialQuery,initialFilters,guestGroup])} guestGroup={guestGroup} initialQuery={initialQuery} initialMode={initialMode} initialFilters={initialFilters} business={business} partnerControl={partnerBack} onPartnerBack={partnerHref?returnToPartners:undefined} brokerId={brokerId} showModeSwitch={!exampleView&&(!session||session.user.role==='CUSTOMER')} exampleView={exampleView}/>;
}
export function BusinessCapacityMap({context}:{context:BusinessCapacityContext}){return <Capacity key={context.scopeKey} initialQuery="" initialMode="private" initialFilters={{}} business={context}/>;}
export function AccountCapacityMap({context}:{context:AccountCapacityContext}){return <Capacity key={context.scopeKey} initialQuery="" initialMode="private" initialFilters={{}} account={context}/>;}
export function PublicCapacityHome({active,initialQuery=''}:{active:boolean;initialQuery?:string}){
 return active?<TransporterDirectory signedIn initialQuery={initialQuery.trim().slice(0,100)}/>:null;
}
export function ProviderFleetMap({handle,canConnect,partnerAction}:{handle:string;canConnect:boolean;partnerAction?:DirectoryPartnerAction}){
 const {session}=useAccount();
 return <TransporterDirectory handle={handle} signedIn={Boolean(session)} canConnect={canConnect} partnerAction={partnerAction}/>;
}
function Capacity({profileMap=false,guestGroup,initialQuery,initialMode,initialFilters,business,partnerControl,onPartnerBack,brokerId,account,ownSignalIds,showModeSwitch=false,active=true,exampleView=false}:{profileMap?:boolean;guestGroup?:string;initialQuery:string;initialMode:'open'|'partners'|'private';initialFilters:TruckFilters;business?:BusinessCapacityContext;brokerId?:string;partnerControl?:React.ReactNode;onPartnerBack?:()=>void;account?:AccountCapacityContext;ownSignalIds?:string[];showModeSwitch?:boolean;active?:boolean;exampleView?:boolean}) {
  const {t}=useLanguage(),{width}=useWindowDimensions();
  const mapSurfaceRef=useRef<View>(null),searchTrigger=useRef<View>(null);
  const {session}=useAccount();
  const workspaceName=showModeSwitch&&session?.user.role==='CUSTOMER'?session.user.selectedBusinessWorkspace?.name:undefined;
  const discoveryWorkspace=session?.state==='ACTIVE'&&session.user.role==='CUSTOMER'
    &&session.user.selectedBusinessWorkspace?.kind!=='RECEIVER'?session.user.selectedBusinessWorkspace??undefined:undefined;
  const [focused,setFocused]=useState(false);
  useFocusEffect(useCallback(()=>{setFocused(active);return()=>setFocused(false);},[active]));
  const visitor = useVisitor(), visitorController = visitor.controller;
  const [filters,setFilters]=useState<TruckFilters>(initialFilters),[filtersOpen,setFiltersOpen]=useState(false),[drawer,setDrawer]=useState(false);
  const {blocked}=useBlockedProviders(),blockKey=JSON.stringify(blocked);
  const effectiveFilters=useMemo(()=>({...filters,...(blocked.length?{blocked:blockKey}:{})}),[filters,blockKey,blocked.length]);
  const filterKey=JSON.stringify(effectiveFilters);
  const [controlsHeight,setControlsHeight]=useState(48);
  const [inspectingDirectory,setInspectingDirectory]=useState(false);
  // On narrow Expo web previews the attribution can span the width of a translated map key.
  const bottomInset=Platform.OS==='web'&&width<420?32:20;
  const mode=initialMode;
  const dispatch=useDispatchPermission(mode==='private'&&business&&business.workspaceId===discoveryWorkspace?.id?discoveryWorkspace:null);
  const changeMode=(next:'open'|'partners'|'private')=>{
    if(next===mode)return;
    router.replace(next==='partners'?'/?view=partners':next==='private'?'/?view=private':session?'/?view=directory':'/');
  };
  const signedOutPrivate=mode==='private'&&(!session||exampleView),sharedIdentity = visitor.snapshot.capacity?.startedAt, sharedReady = !signedOutPrivate&&Boolean(business||account||visitor.ready && visitor.snapshot.foreground && sharedIdentity);
  // Dispatch represents an existing network. Sign in without carrying a sample
  // vehicle identifier or a Discovery connection request into the real workspace.
  const previewDispatch=signedOutPrivate&&!session;
  const showExampleGroups=previewDispatch&&!account&&!business&&!profileMap;
  const [exampleGroup,chooseGroup]=useGuestDispatchGroup(showExampleGroups,guestGroup);
  // Real memberships come only from the authenticated workspace request.
  const groupKey=business?effectiveFilters.dispatchGroup||'':exampleGroup;
  const [query, setQuery] = useState(''), [revision, setRevision] = useState(0);
  const [refreshTick,setRefreshTick]=useState(0);
  const [result, setResult] = useState<CapacityRefreshResult<CapacitySignal> | null>(null);
  const pendingCapacityRequest=useRef<AbortController|null>(null);
  const refreshCapacity=useCallback(async()=>{if(!pendingCapacityRequest.current)setRefreshTick(value=>value+1);},[]);
  const pauseCapacityRefresh=useCallback(()=>{
    const pending=pendingCapacityRequest.current;pendingCapacityRequest.current=null;pending?.abort('paused');
    setResult(pauseCapacityRefreshResult);
  },[]);
  const profileFilters=useMemo<TruckFilters>(()=>blocked.length?{blocked:blockKey}:{},[blockKey,blocked.length]);
  // Reuse the base tiles only within this map scope. Group responses still
  // have distinct keys so old rows disappear immediately on a group change.
  const mapScope = `${business?.scopeKey||account?.scopeKey||''}:${mode}:${query}:${filterKey}:${revision}:${business||account?'':sharedIdentity || ''}:${sharedReady}`;
  const requestKey = `${mapScope}:${exampleGroup}`;
  const directory=showModeSwitch&&mode==='open';
  const canLoad = mode!=='partners'&&!directory&&(signedOutPrivate?(showModeSwitch||exampleView)&&!account&&!business:mode==='open'||sharedReady);
  useForegroundRefresh(refreshCapacity,focused&&canLoad&&requestKey,15000,pauseCapacityRefresh);
  const [selection, setSelection] = useState<{ key: string; signal: CapacitySignal; fromList?:boolean } | null>(null);
  const [editingSearch,setEditingSearch]=useState(false);
  const [rosterFacet,setRosterFacet]=useState({key:'',code:''});
  const rosterOffset=useRef({key:'',y:0});
  const selectionRef=useRef(selection);
  useEffect(()=>{selectionRef.current=selection;},[selection]);
  const [initialSelectionActive,setInitialSelectionActive]=useState(Boolean(initialFilters.truck||initialFilters.vehicle));
  const initialSelectionActiveRef=useRef(initialSelectionActive);
  useEffect(()=>{initialSelectionActiveRef.current=initialSelectionActive;},[initialSelectionActive]);
  const clearSelection=useCallback(()=>{setInitialSelectionActive(false);setSelection(null);},[]);
  const searchScopeKey=`${business?.scopeKey||account?.scopeKey||''}:${mode}:${JSON.stringify(profileFilters)}:${business||account?'':sharedIdentity||''}:${sharedReady}`;
  const loadProfiles=useCallback((query:string,page:number,signal:AbortSignal)=>{
    if(business)return business.request(`/api/business-workspaces/${encodeURIComponent(business.workspaceId)}/capacity/discovery?${discoveryParams(query,{},page)}`);
    if(account)return account.request(`/api/mobile/account-capacity/search?${discoveryParams(query,{},page)}`);
    const params=discoveryParams(query,profileFilters,page),path=`/api/mobile/${mode==='private'&&!signedOutPrivate?'visitor/capacity/search':'public/discovery'}?${params}`;
    return mode==='private'&&!signedOutPrivate?visitorController.request('capacity',path,undefined,signal):apiRequest(path,{signal});
  },[mode,signedOutPrivate,profileFilters,visitorController,business,account]);
  const search=useTransporterSearch({initialInput:initialQuery,enabled:focused&&drawer&&canLoad&&!groupKey,scopeKey:searchScopeKey,load:loadProfiles});
  const {input,cancel:cancelSearch,clear:clearSearch}=search,validSearch=transporterSearchQuery(input);
  const priorGroup=useRef(groupKey);
  useEffect(()=>{
    if(priorGroup.current===groupKey)return;
    priorGroup.current=groupKey;
    clearSelection();clearSearch();setDrawer(false);setEditingSearch(false);
    rosterOffset.current={key:'',y:0};setRosterFacet({key:'',code:''});
  },[groupKey,clearSelection,clearSearch]);
  const profileState=search.state;
  const profileResult=profileState?.result||null;
  const current = result?.key === requestKey ? result : null;
  const items = current?.items || emptySignals, loading = canLoad && (current?.loading ?? true), error = current?.error || '';
  // A team or preview group must not expand into an unscoped directory search.
  const term=groupKey?input.trim().toLowerCase():'';
  const roster=useMemo(()=>!term?items:items.filter(item=>[
    item.provider,'@'+item.handle,item.driver,item.truck,item.platformNumber,item.configuration,item.locationPlace,
    item.configuration?t(item.configuration):'',
    ...dispatchRowTrip(item).points.map(stop=>stop.label),
  ].some(value=>value?.toLowerCase().includes(term))),[items,term,t]);
  const rosterKey=term?requestKey+':'+term:requestKey;
  const laneRequest=useAccount().request;
  let laneFilters={};
  if(brokerId){
    try{laneFilters=savedLaneFilters({...filters,origin:filters.originLabel,destination:filters.destinationLabel,currentArea:filters.currentAreaLabel,truckCity:filters.truckCityLabel});}catch{/* Invalid drafts cannot be saved. */}
  }
  // Reconcile the selected vehicle against each refreshed result. Applying a
  // filter should keep its details when it still matches, and remove them when
  // it no longer appears in the returned vehicles.
  const selectedId=selection?.signal.id||(initialSelectionActive?initialFilters.truck:undefined);
  const selected=selectedId?items.find(item=>item.id===selectedId)||currentCapacitySelection(selection?.signal,items):null;
  // A vehicle is a layer on this map. Back closes it before leaving for the previous workspace.
  const inspectingVehicle=!directory&&Boolean(selected);
  const fromList=Boolean(selection?.fromList&&selection.key===requestKey);
  const leaveVehicle=useCallback(()=>{
    clearSelection();
    if(fromList)setDrawer(true);
  },[clearSelection,fromList]);
  useEffect(()=>{
    if(!focused||(!drawer&&!inspectingVehicle&&!onPartnerBack))return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{
      if(drawer){cancelSearch();setEditingSearch(false);setDrawer(false);requestAnimationFrame(()=>searchTrigger.current?.focus());return true;}
      if(inspectingVehicle){leaveVehicle();return true;}
      onPartnerBack?.();return true;
    });
    return()=>subscription.remove();
  },[focused,drawer,cancelSearch,inspectingVehicle,leaveVehicle,onPartnerBack]);
  const selectMapSignal=useCallback((signal:CapacitySignal,fromList=false)=>{
    cancelSearch();setInitialSelectionActive(false);setSelection({key:requestKey,signal,fromList});setEditingSearch(false);setDrawer(false);
  },[requestKey,cancelSearch]);
  useEffect(() => {
    if (!canLoad||!focused) return;
    const controller = new AbortController();
    pendingCapacityRequest.current=controller;
    let active=true;
    let timeout = setTimeout(() => controller.abort('timeout'), 30000);
    let finalItems:CapacitySignal[]=[];
    const onPage = (items: CapacitySignal[]) => { if (active&&!controller.signal.aborted) {finalItems=items;clearTimeout(timeout);timeout=setTimeout(()=>controller.abort('timeout'),30000);setResult(previous=>capacityRefreshResult(previous,requestKey,{phase:'page',items}));} };
    const loading = business?loadBusinessCapacity(business.workspaceId,controller.signal,onPage,business.request,effectiveFilters):account?loadAccountCapacity(controller.signal,onPage,account.request,effectiveFilters):mode === 'private' && !signedOutPrivate ? loadSharedCapacity(query, controller.signal, onPage, (path, signal) => visitorController.request('capacity', path, undefined, signal), effectiveFilters) : loadCapacity(apiOrigin, query, controller.signal, onPage, fetch, effectiveFilters,exampleGroup);
    loading.then(()=>{
      if(!active||controller.signal.aborted)return;
      setResult(previous=>capacityRefreshResult(previous,requestKey,{phase:'complete',items:finalItems}));
      // A deep link may already resolve to a newer authorized publication.
      // Keep that vehicle identity for subsequent refreshes, like a map tap.
      if(!selectionRef.current&&initialSelectionActiveRef.current&&finalItems.length===1&&(!initialFilters.vehicle||initialFilters.vehicle===finalItems[0].platformNumber)){
        const next={key:requestKey,signal:finalItems[0]};selectionRef.current=next;setSelection(next);
      }
      const selectedId=selectionRef.current?.signal.id||(initialSelectionActiveRef.current?initialFilters.truck:undefined);
      const replacement=currentCapacitySelection(selectionRef.current?.signal,finalItems);
      if(replacement&&selectionRef.current){const next={...selectionRef.current,key:requestKey,signal:replacement};selectionRef.current=next;setSelection(next);}
      else if(selectedId&&!finalItems.some(item=>item.id===selectedId))clearSelection();
    }).catch(error => {
      if(!active||controller.signal.aborted&&controller.signal.reason!=='timeout')return;
      // A removed or inaccessible group must never leave its old members
      // selectable on the map, nor silently fall back to every vehicle.
      const unavailable=Boolean(business&&effectiveFilters.dispatchGroup&&error instanceof ApiError&&[400,403,404].includes(error.status));
      const denied=unavailable||Boolean((business||account||mode==='private')&&error instanceof ApiError&&[401,403,404].includes(error.status));
      if(denied)clearSelection();
      setResult(previous=>capacityRefreshResult(previous,requestKey,{phase:denied?'denied':'failed',error:unavailable?'This group is unavailable.':'Could not finish loading vehicles. Please try again.'}));
    }).finally(() => { clearTimeout(timeout); if(pendingCapacityRequest.current===controller)pendingCapacityRequest.current=null; if (active&&(!controller.signal.aborted || controller.signal.reason === 'timeout')) setResult(previous => previous?.key === requestKey ? { ...previous, loading: false } : { key: requestKey, items: [], loading: false, error: '' }); });
    return () => { active=false;controller.abort(); if(pendingCapacityRequest.current===controller)pendingCapacityRequest.current=null; clearTimeout(timeout); };
  }, [query, requestKey, canLoad, focused, mode, signedOutPrivate, visitorController, effectiveFilters,exampleGroup,business,account,refreshTick,clearSelection,initialFilters.truck,initialFilters.vehicle]);
  const resetResults=()=>{setResult(null);clearSelection();};
  const submitSearch=()=>{Keyboard.dismiss();if(groupKey)setEditingSearch(false);else search.submit();};
  const closeSearch=()=>{search.cancel();setEditingSearch(false);setDrawer(false);requestAnimationFrame(()=>searchTrigger.current?.focus());};
  const openLane=(saved:Record<string,string>)=>{
    if(!brokerId)return;
    const params=savedLaneMapParams(saved,brokerId);
    const next=initialPrivateCapacityFilters(params,true);
    // Reopening the current lane must also restore locally edited filters when the URL has not changed.
    resetResults();closeSearch();setQuery('');setFilters(next);setRevision(value=>value+1);
    router.replace({pathname:'/',params});
  };
  const showProfile=(profile:ProfileResult)=>{if(!search.isCurrent())return;resetResults();setQuery('');setFilters(profileTruckFilters(filters,profile));closeSearch();};
  const privateEmpty=Boolean(business||account)&&!query&&filterCount({...filters,provider:undefined})===0;
  const networkHref=privateEmpty?(business?nativePartnersHref('find','',business.workspaceId):account?.networkHref):undefined;
  const guestPreview=showModeSwitch&&!session&&!account&&!business;
  const briefTabs=guestPreview&&width<=600;
  const showShifts=mode==='private'&&!!business&&!signedOutPrivate&&dispatch.allowed;
  const denseControls=Boolean(brokerId)&&width<400&&!showShifts;
  const iconControls=(showExampleGroups||showShifts)&&width<510;
  const searchLabel=groupKey?'Search vehicles':'Search transporters';
  const focusedSearch=drawer&&canLoad&&width<690;
  const browsing=!!groupKey||!input.trim()&&items.length>0;
  // A filter overlays the workspace. Resizing its map would move the pins behind the sheet.
  const showIntro=guestPreview&&!(directory?inspectingDirectory:focusedSearch||width<690&&selected);
  useEffect(()=>{
    if(Platform.OS!=='web')return;
    const element=mapSurfaceRef.current as unknown as HTMLElement|null;
    if(!element)return;
    element.inert=focusedSearch;
    return()=>{element.inert=false;};
  },[focusedSearch,directory]);
  return <View style={styles.screen}>
    {(showModeSwitch||business||exampleView)&&<View style={width<690?styles.compactIntro:[workspaceHeaderStyles.frame,styles.intro]}>
      {showIntro&&<PublicWorkspaceHeader compact={width<690}/>}
      {!guestPreview&&(Boolean(workspaceName)||!showModeSwitch)&&<Text accessibilityRole="header" numberOfLines={workspaceName?1:undefined} style={[styles.title,width<690&&styles.compactTitle]}>{exampleView?t('Dispatch workflow'):workspaceName||t(capacityIntroduction.privateTitle)}</Text>}
      {showModeSwitch&&<WorkspaceModeTabs value={mode} items={guestPreview?[
        ['open','Discover Transporters',briefTabs?'Discover':undefined],
        ['partners','Manage partners',briefTabs?'Partners':undefined],
        ['private','Dispatch workflow',briefTabs?'Dispatch':undefined],
      ]:[['open','Discover Transporters'],['private','Dispatch workflow']]} onChange={changeMode}/>}
      {mode==='private'&&partnerControl}
    </View>}
    {mode==='partners'?(guestPreview?<DispatchPartners blocked={blocked}/>:null):directory?<View testID="directory-map-workspace" style={[styles.map,styles.framedMap]}><TransporterDirectory onInspect={guestPreview?setInspectingDirectory:undefined} key={JSON.stringify([discoveryWorkspace?.id,discoveryWorkspace?.membershipRevision])} discoveryWorkspace={discoveryWorkspace} initialQuery={initialQuery.trim().slice(0,100)} signedIn={Boolean(session)}/></View>:<View testID="capacity-map-workspace" style={[styles.map,showModeSwitch&&styles.framedMap]}><View ref={mapSurfaceRef} testID="dispatch-map-surface" style={StyleSheet.absoluteFill} aria-hidden={focusedSearch||undefined} pointerEvents={focusedSearch?'none':'auto'} accessibilityElementsHidden={focusedSearch} importantForAccessibility={focusedSearch?'no-hide-descendants':'auto'}><CapacityMap key={mapScope} covered={focusedSearch} exampleGroup={exampleGroup} examplePhoto={signedOutPrivate} previewDispatch={previewDispatch} items={mode === 'private' && !signedOutPrivate&&!sharedReady ? emptySignals : items} ownSignalIds={ownSignalIds} selected={selected} loading={loading} topInset={profileMap?12:controlsHeight+20} bottomInset={bottomInset} trackingAllowed={dispatch.allowed} dispatchGroup={mode==='private'&&business?effectiveFilters.dispatchGroup:undefined} privatePhotoWorkspaceId={mode==='private'?business?.workspaceId:undefined} onSelect={selectMapSignal} fromVehicleList={fromList} onDeselect={leaveVehicle} />

      {canLoad&&!profileMap&&<View pointerEvents="box-none" testID="capacity-map-toolbar" onLayout={event=>setControlsHeight(event.nativeEvent.layout.height)} style={[styles.mapToolbar,focusedSearch&&styles.hiddenControls]}><View pointerEvents="box-none" style={styles.mapButtons}>
        {showExampleGroups&&<ExampleDispatchGroups value={exampleGroup} onSelect={chooseGroup} mapSurface={mapSurfaceRef}/>}
        <Pressable ref={searchTrigger} accessibilityRole="button" accessibilityLabel={t(searchLabel)} aria-expanded={drawer} accessibilityState={{expanded:drawer}} onPress={()=>{if(drawer)closeSearch();else setDrawer(true);}}
          style={({pressed})=>[styles.mapButton,brokerId?styles.mapButtonWithLanes:styles.mapButtonFit,denseControls&&styles.denseControl,iconControls&&styles.iconControl,(drawer||pressed)&&styles.mapButtonActive]}>
          {!denseControls&&<AppIcon name="search" size={19} color={palette.blue}/>}{!iconControls&&<Text numberOfLines={denseControls?2:1} style={[styles.link,denseControls&&styles.denseLabel]}>{filters.provider?'@'+filters.provider:t('Search')}</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Vehicle filters')} onPress={()=>setFiltersOpen(true)}
          style={({pressed})=>[styles.mapButton,brokerId?styles.mapButtonWithLanes:styles.mapButtonFit,denseControls&&styles.denseControl,iconControls&&styles.iconControl,(pressed||iconControls&&!!filterCount(filters))&&styles.mapButtonActive]}>
          {!denseControls&&<AppIcon name="filters" size={19} color={palette.blue}/>}{iconControls?
            !!filterCount(filters)&&<Text style={styles.link}>{filterCount(filters)}</Text>:
            <Text numberOfLines={denseControls?2:1} style={[styles.link,denseControls&&styles.denseLabel]}>{t('Filter')}{filterCount(filters)?` (${filterCount(filters)})`:''}</Text>}
        </Pressable>
        {showShifts&&business&&<FleetShifts scope={{workspaceId:business.workspaceId}} groupId={effectiveFilters.dispatchGroup} compact={width<640}/>}
        {mode==='private'&&!!brokerId&&<View style={styles.laneTrigger}><BrokerSavedLanes workspaceId={brokerId} filters={laneFilters} request={laneRequest} onOpenLane={openLane}/></View>}
        </View>
      </View>}

      {loading && <MapLoadingBar label="Loading vehicle availability"/>}
      {!!error && !drawer && <View style={[styles.notice,{top:controlsHeight+20}]}><Text accessibilityRole="alert">{error}</Text><Pressable accessibilityRole="button" onPress={() => { resetResults(); setRevision(value => value + 1); }} style={styles.clear}><Text style={styles.link}>{t('Try again')}</Text></Pressable></View>}
      {!drawer && !loading && !error && items.length === 0 && (signedOutPrivate||mode === 'open' || sharedReady) &&
       <View style={[styles.notice,{top:controlsHeight+20}]}>
        <Text>{t(privateEmpty
          ?filters.provider?'This transporter has no available vehicles shared with your account.':'No vehicles are shared with this account yet.'
          :filters.routeScope==='PREFERRED'?'No vehicles match this preferred coverage.':'No matching available vehicles.')}</Text>
        {business&&privateEmpty&&!filters.provider&&!query?<PracticeEntry/>:null}
        {networkHref?
          <Pressable accessibilityRole="button" onPress={()=>router.navigate(networkHref)} style={{minHeight:44,justifyContent:'center'}}>
            <Text style={styles.link}>{t(business?'Add partners':'Manage partners')}</Text>
          </Pressable>
        :exampleGroup&&filterCount(filters)>0?
          <Pressable accessibilityRole="button" onPress={()=>{resetResults();setFilters({});setQuery('');}} style={styles.clear}>
            <Text style={styles.link}>{t('Clear filters')}</Text>
          </Pressable>
        :filterCount(peopleSearchFilters(filters))>0?
          <Pressable accessibilityRole="button" onPress={()=>setFiltersOpen(true)} style={{minHeight:44,justifyContent:'center'}}>
            <Text style={styles.link}>{t('Review filters')}</Text>
          </Pressable>:null}
        {business&&privateEmpty&&!filters.provider&&!session?.user.hideExamples?<AppLink href="/?view=example" message="View dispatch map"/>:null}
       </View>}
    </View>
      {focusedSearch&&<Pressable accessible={false} style={styles.scrim} onPress={closeSearch}/>}
      {drawer&&canLoad&&<ResultsDrawer top={controlsHeight+20} bottom={bottomInset} browsing={browsing} editing={editingSearch} onClosing={search.cancel} onClose={closeSearch}>
        <View style={styles.search}>
          <View style={styles.inputFrame}>
            <TextInput accessibilityLabel={t(searchLabel)} placeholder={t(searchLabel)} placeholderTextColor={palette.muted}
              value={input} maxLength={120} onChangeText={search.changeInput} onSubmitEditing={submitSearch} returnKeyType="search"
              onFocus={()=>setEditingSearch(true)} style={styles.input}/>
            {input.length>0&&<Pressable accessibilityRole="button" accessibilityLabel={t('Clear search')} onPress={search.clear} style={styles.inputClear}>
              <AppIcon name="close" color={palette.blue} size={19}/>
            </Pressable>}
          </View>
          {!groupKey&&<Pressable accessibilityRole="button" accessibilityLabel={t('Search')} accessibilityState={{disabled:!validSearch}}
           disabled={!validSearch} onPress={submitSearch} style={[styles.button,!validSearch&&{opacity:0.55}]}><AppIcon name="search" color={palette.surface}/></Pressable>
          }
        </View>
        {browsing&&!roster.length?(loading?<LoadingSkeleton layout="list" accessibilityLabel="Loading vehicle availability"/>:
          <Text style={[styles.copy,{padding:12}]}>{error||t('No matching available vehicles.')}</Text>):
         browsing?<DispatchVehicleRows key={rosterKey} items={roster} exampleGroup={previewDispatch?exampleGroup:''} selectedId={selected?.id}
          filter={rosterFacet.key===rosterKey?rosterFacet.code:''}
          rememberFilter={code=>setRosterFacet({key:rosterKey,code})}
          readOffset={()=>rosterOffset.current.key===rosterKey?rosterOffset.current.y:0}
          remember={y=>{rosterOffset.current={key:rosterKey,y};}}
          choose={signal=>selectMapSignal(signal,true)}/>:
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:12,gap:12}}>
            {!validSearch?<Text style={styles.copy}>{t(input.trim()?'Enter at least two characters.':'Search by name, manager, @username or city.')}</Text>
              :profileState?<DiscoveryResults exampleScope={signedOutPrivate} result={profileResult} loading={profileState.loading} error={profileState.error} onPage={search.onPage} onRetry={search.retry} onMap={showProfile}/>
              :<LoadingSkeleton layout="list" accessibilityLabel="Finding transporters"/>}
          </ScrollView>}
      </ResultsDrawer>}
    </View>}
    {exampleView&&session&&<View style={styles.previewActions}><AppLink href={session.user.role==='CUSTOMER'?'/?view=private':'/network'} message="Back to your workspace" style={styles.entryLink}/></View>}
    {filtersOpen&&canLoad&&<DiscoveryFilters exampleGroup={exampleGroup} mapSurface={mapSurfaceRef} initial={peopleSearchFilters(filters)} configurations={profileResult?.configurations||[...VEHICLE_CONFIGURATIONS]} privateBusiness={Boolean(business)} privateRoutes={mode==='private'} providerScope={business} onClose={()=>setFiltersOpen(false)} onClearProfile={filters.provider||filters.truck||filters.vehicle||query?()=>{resetResults();setFilters(peopleSearchFilters(filters));setQuery('');}:undefined} onApply={next=>{setResult(null);setFilters({...next,provider:filters.provider,truck:filters.truck,vehicle:filters.vehicle});setFiltersOpen(false);setRevision(v=>v+1);}}/>}
  </View>;
}
const styles = StyleSheet.create({
  screen:{flex:1,backgroundColor:palette.canvas},
  compactIntro:{gap:4,paddingHorizontal:6,paddingVertical:2},
  compactTitle:{fontSize:15,lineHeight:19,paddingHorizontal:4},
  intro:{margin:6},
  title:{fontSize:19,lineHeight:23,fontWeight:'800',color:palette.ink},
  entryPosition:{position:'absolute',top:0,right:12,bottom:0,left:12,justifyContent:'center',alignItems:'center'},
  entry:{width:'100%',maxWidth:380,padding:16,gap:12,borderRadius:10,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface,boxShadow:'0 3px 12px rgba(11,29,58,0.16)'},
  previewActions:{paddingHorizontal:10,paddingVertical:5,backgroundColor:palette.surface},
  entryLink:{alignSelf:'stretch',minHeight:48,padding:12,borderRadius:8,backgroundColor:palette.blue,color:palette.surface,fontSize:16,lineHeight:22,fontWeight:'700',textAlign:'center'},
  map:{flex:1},
  framedMap:{marginHorizontal:6,marginBottom:4,borderWidth:1,borderColor:palette.border,borderRadius:10,overflow:'hidden'},
  mapToolbar:{position:'absolute',top:8,left:8,right:8,gap:6},
  mapButtons:{flexDirection:'row',gap:6},
  laneTrigger:{maxWidth:'38%',justifyContent:'center'},
  mapButton:{flexShrink:1,minWidth:64,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,minHeight:44,paddingHorizontal:8,paddingVertical:8,backgroundColor:palette.surface,borderRadius:8,borderWidth:1,borderColor:palette.controlBorder,boxShadow:'0 2px 6px rgba(11,29,58,0.12)'},
  // Keep intrinsic label widths unless the two controls share space with saved lanes.
  mapButtonFit:{paddingHorizontal:12},
  iconControl:{minWidth:44,flexShrink:0,paddingHorizontal:8,gap:4},
  mapButtonWithLanes:{flexGrow:1,flexBasis:0},
  denseControl:{paddingHorizontal:4,paddingVertical:4},denseLabel:{fontSize:13,textAlign:'center'},
  mapButtonActive:{backgroundColor:palette.blueSoft,borderColor:palette.blue},
  partnerBack:{minHeight:44,paddingHorizontal:10,borderRadius:8,borderWidth:1,borderColor:palette.borderSoft,flexDirection:'row',alignItems:'center',gap:6,backgroundColor:palette.surface},
  link:{flexShrink:1,color:palette.blue,fontSize:14,fontWeight:'800'},
  hiddenControls:{opacity:0},
  scrim:{position:'absolute',left:0,top:0,right:0,bottom:0,backgroundColor:'rgba(11,29,58,.16)'},
  search:{flexDirection:'row',gap:8,padding:10},
  inputFrame:{flex:1,minWidth:0,flexDirection:'row',borderWidth:1.5,borderColor:palette.controlBorder,borderRadius:8},
  input:{flex:1,minWidth:0,color:palette.ink,fontSize:16,paddingHorizontal:10,minHeight:48},
  inputClear:{minHeight:48,minWidth:44,alignItems:'center',justifyContent:'center'},
  button:{minHeight:48,minWidth:48,backgroundColor:palette.blue,borderRadius:8,alignItems:'center',justifyContent:'center'},
  clear:{minHeight:48,minWidth:48,padding:10,justifyContent:'center'},
  copy:{fontSize:13,lineHeight:19,color:palette.muted,marginTop:4},
  notice:{position:'absolute',left:16,right:16,borderRadius:8,borderWidth:1,borderColor:palette.border,backgroundColor:palette.surface,padding:16},
});
