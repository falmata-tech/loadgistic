"use client";


import {Text,Localized,useTranslation} from '@/components/localization';
import {localOffer} from '@/lib/local-availability.js';
import {networkTrackingHref} from '@/lib/tracking-sessions/network-origin.js';
import {DateTimePicker} from './date-picker';
import Link from 'next/link';
import Form from 'next/form';
import {
  CircleDotDashed,
  PanelLeftClose,
  Clock3,
  ChevronDown,
  LocateFixed,
  List,
  MapPinned,
  RefreshCw,
  Route,
  Search,
  SlidersHorizontal,
  Truck,
  UsersRound,
  X
} from 'lucide-react';
import {matchesProfileVehicle,profileVehicleNumber} from '@/lib/vehicle-number.js';
import {returnedFromProfile} from './profile-origin-navigation';
import React from 'react';
import {FleetShifts} from './fleet-shifts';
import {useBlockedProviders} from './content-safety';
import {loadCapacityMapWindow,reconcileCapacityMapWindow,capacityVehicleIdentity,currentCapacitySelection} from '@/lib/capacity-map-loading.js';
import {BUSINESS_SEARCH_PRIVACY_KM,obscureCoordinate,isValidCoordinate} from '@/lib/location-privacy.js';
import {capacityJourneyInput} from '@/lib/capacity-journey.js';
import {privatePhotoFilterAvailable} from '@/lib/business-capacity/photo-filter.js';
import {CAPACITY_FILTER_DEFAULT_SECTIONS,CAPACITY_FILTER_PRESENTATION as filterPresentation,routeStatusChoices,initialCapacityQueryShape} from '@/lib/capacity-filter-presentation';
import {CapacityConfigurationPicker} from './capacity-configuration-picker';
import {CapacityMultiOptions} from './capacity-multi-options';
import {DispatchGroups} from './dispatch-groups';
import {DispatchExampleSelector} from './dispatch-example-selector';
import {isExampleDispatchGroup,matchesExampleDispatchGroup} from '@/lib/dispatch-examples.js';
import {DispatchVehicleWork} from './dispatch-vehicle-work';
import {DispatchProviderFilter} from './dispatch-provider-filter';
import { EthiopiaPlaceInput } from './ethiopia-place-input';
import { PublicCapacityMap } from './public-capacity-map';
import type {VehicleCardActions} from './public-capacity-map-leaflet';
import { MapTruckDocuments, MapTruckIdentity } from './map-truck-details';
import {LoadingIndicator} from './loading-state';
import {CapacitySearchResults,CapacityDocumentFilters} from './capacity-search-results';
import {TRANSPORTER_SEARCH_DELAY_MS,transporterSearchQuery} from '@/lib/transporter-search.js';
import {useDispatchReadings} from './dispatch-readiness';
import {DispatchVehicleList} from './dispatch-vehicle-list';
import searchStyles from './transporter-search.module.css';

type FeedResult={items:any[];nextCursor:string|null;hasMore:boolean;pageSize:number;filterError?:string|null;loadError?:string};
type Point={lat:number;lng:number};
type VisitorLocationState='idle'|'locating'|'ready'|'denied'|'timeout'|'unavailable'|'unsupported'|'insecure'|'outside'|'error';

type FeedProps={trackingAllowed?:boolean;preview?:boolean;showExampleGroups?:boolean;previewDispatchHref?:string;profileMap?:boolean;initial:FeedResult;query:Record<string,string>;searchPath?:string;apiPath?:string;searchApiPath?:string;ownSignalIds?:string[]};
type ProfileSearchControls={
  searchTerm:string;submittedSearch:string|null;drawerOpen:boolean;setDrawerOpen:React.Dispatch<React.SetStateAction<boolean>>;
  inputRef:React.RefObject<HTMLInputElement|null>;change:(value:string)=>void;clear:()=>void;submit:()=>void;pause:()=>void;
  compositionStart:()=>void;compositionEnd:(value:string)=>void;preventComposedEnter:(event:React.KeyboardEvent<HTMLInputElement>)=>void;
};

function workspaceForCapacity(apiPath=''){
  return /^\/api\/business-workspaces\/([0-9a-f-]{36})\/capacity$/.exec(apiPath)?.[1]||'';
}

export function PublicCapacityFeed(props:FeedProps){
  const [resetVersion,setResetVersion]=React.useState(0);
  const [drawerOpen,setDrawerOpen]=React.useState(false);
  const [searchTerm,setSearchTerm]=React.useState(props.query.q||'');
  const [submittedSearch,setSubmittedSearch]=React.useState(transporterSearchQuery(props.query.q||'')||null);
  const [searchVersion,setSearchVersion]=React.useState(0);
  const [composing,setComposing]=React.useState(false);
  const composition=React.useRef(false),searchInput=React.useRef(null as HTMLInputElement|null),searchTimer=React.useRef(null as ReturnType<typeof setTimeout>|null);
  function cancelSearchDelay(){if(searchTimer.current!==null){clearTimeout(searchTimer.current);searchTimer.current=null;}}
  function changeSearch(value:string){cancelSearchDelay();setSearchTerm(value);setSubmittedSearch(null);setSearchVersion((current:number)=>current+1);}
  function clearSearch(){changeSearch('');searchInput.current?.focus();}
  function pauseSearch(){cancelSearchDelay();setSubmittedSearch(null);setSearchVersion((current:number)=>current+1);setDrawerOpen(false);}
  function submitSearch(){if(composition.current)return;cancelSearchDelay();setSubmittedSearch(transporterSearchQuery(searchTerm)||null);setSearchVersion((current:number)=>current+1);}
  React.useEffect(()=>{
    cancelSearchDelay();const value=transporterSearchQuery(searchTerm);
    if(drawerOpen&&!composing&&value&&value!==submittedSearch)searchTimer.current=setTimeout(()=>{searchTimer.current=null;setSubmittedSearch(value);},TRANSPORTER_SEARCH_DELAY_MS);
    return cancelSearchDelay;
  },[searchTerm,drawerOpen,composing,submittedSearch]);
  const search:ProfileSearchControls={searchTerm,submittedSearch,drawerOpen,setDrawerOpen,inputRef:searchInput,change:changeSearch,clear:clearSearch,submit:submitSearch,pause:pauseSearch,
    compositionStart:()=>{composition.current=true;setComposing(true);cancelSearchDelay();setSubmittedSearch(null);},
    compositionEnd:value=>{composition.current=false;setComposing(false);changeSearch(value);},
    preventComposedEnter:event=>{if(event.key==='Enter'&&(composition.current||event.nativeEvent.isComposing))event.preventDefault();}};
  // Truck filters still reset map state and drafts. Profile search stays above
  // that boundary, with its request authority and exclusions owned separately.
  const queryKey=JSON.stringify(Object.entries(props.query).sort(([a],[b])=>a.localeCompare(b)));
  // A group scopes both the map and transporter search. The other criteria
  // (space, time and location) apply only at the map destination.
  const workspace=workspaceForCapacity(props.apiPath);
  const mapQuery=workspace?{...props.query,workspace}:props.query;
  const searchQuery:Record<string,string>={q:submittedSearch||''};
  if(workspace&&props.query.dispatchGroup)searchQuery.dispatchGroup=props.query.dispatchGroup;
  else if(props.showExampleGroups&&props.preview&&props.query.exampleGroup)searchQuery.exampleGroup=props.query.exampleGroup;
  return <CapacitySearchResults examplesOnly={props.preview===true} active={drawerOpen&&submittedSearch!==null} requestVersion={searchVersion} query={searchQuery} mapQuery={mapQuery} view={props.apiPath==='/api/shared-capacity'?'private':props.apiPath==='/api/account-capacity'?'account':props.apiPath==='/api/admin/capacity-network'?'loadgistic':'open'} searchPath={props.searchPath||'/'} apiPath={props.searchApiPath} onProfileSelect={pauseSearch} render={profileResults=><CapacityFeedState key={`${props.apiPath||''}:${queryKey}:${resetVersion}`} {...props} search={search} profileResults={profileResults} onReset={()=>setResetVersion((value:number)=>value+1)}/>}/>;
}

function CapacityFeedState({initial,query,trackingAllowed=false,preview=false,showExampleGroups=false,previewDispatchHref,profileMap=false,searchPath='/',apiPath='/api/public/capacity',ownSignalIds=[],onReset,search,profileResults}:FeedProps&{onReset:()=>void;search:ProfileSearchControls;profileResults:React.ReactNode}){
  const {t}=useTranslation();
  const {searchTerm,submittedSearch,drawerOpen,setDrawerOpen}=search;
  const [narrowSearch,setNarrowSearch]=React.useState(false);
  React.useEffect(()=>{
    if(typeof window.matchMedia!=='function')return;
    const media=window.matchMedia('(max-width: 760px)'),update=()=>setNarrowSearch(media.matches);
    update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);
  },[]);
  const focusedSearch=drawerOpen&&narrowSearch;
  // A link to the current unfiltered URL does not navigate. Reset local drafts
  // and the map explicitly in that case; other clears use the new query key.
  function clearUnappliedFilters(){if(!Object.entries(query).some(([key,value])=>!['view','exampleGroup'].includes(key)&&Boolean(value)))onReset();}
  const {blocked}=useBlockedProviders(),blockKey=JSON.stringify(blocked);
  const guestGroups=showExampleGroups&&preview&&!profileMap&&apiPath==='/api/public/capacity';
  const exampleGroup=guestGroups&&isExampleDispatchGroup(query.exampleGroup)?query.exampleGroup:'';
  const [allItems,setItems]=React.useState(initial.items);
  const clearExclusiveBadges=React.useCallback(()=>{
    setItems((items:FeedResult['items'])=>items.some(item=>item.exclusive_to_workspace===true||item.dedicated_until)
      ?items.map(item=>item.exclusive_to_workspace===true||item.dedicated_until
        ?{...item,exclusive_to_workspace:false,dedicated_until:undefined}:item)
      :items);
  },[]);

  const visibleRows=React.useMemo(()=>allItems.filter((item:any)=>!blocked.includes(item.provider_handle)&&
    (!exampleGroup||matchesExampleDispatchGroup(exampleGroup,item.cargo_configuration))&&
    (!profileMap||matchesProfileVehicle(item,query.provider,query.vehicle,preview))),[allItems,blockKey,profileMap,query.provider,query.vehicle,preview,exampleGroup]);
  const items=useDispatchReadings(visibleRows,exampleGroup,Boolean(exampleGroup||query.dispatchGroup&&!preview&&!profileMap));
  const [loading,setLoading]=React.useState(profileMap);
  const [error,setError]=React.useState(initial.filterError||initial.loadError||'');
  const [selectedId,setSelectedId]:[string|null,(value:string|null)=>void]=React.useState(
    items.some((item:any)=>item.id===query.truck)?query.truck
      :!initial.filterError&&items.length===1&&(query.vehicle?profileVehicleNumber(query.vehicle)===profileVehicleNumber(items[0].platform_number):query.truck)?items[0].id:null);
  const selected=items.find((item:any)=>item.id===selectedId)||null;
  // An initial server timeout has no authorized item yet. Keep the deep link
  // until the exact browser request completes or the person leaves it.
  const pendingLinkedTruck=React.useRef(Boolean(initial.loadError&&!initial.filterError&&(query.truck||profileVehicleNumber(query.vehicle))&&!selectedId));
  const [viewer,setViewer]:[Point|null,(value:Point|null)=>void]=React.useState(null);
  const parsedNearLat=Number(query.nearLat);
  const parsedNearLng=Number(query.nearLng);
  const initialNear=query.nearLat!==''&&query.nearLng!==''&&query.nearLat!==undefined&&query.nearLng!==undefined&&Number.isFinite(parsedNearLat)&&parsedNearLat>=-90&&parsedNearLat<=90&&Number.isFinite(parsedNearLng)&&parsedNearLng>=-180&&parsedNearLng<=180
    ?{lat:parsedNearLat,lng:parsedNearLng,radius:Number(query.nearRadiusKm)||filterPresentation.nearbyDistance.defaultKm}
    :null;
  const [near,setNear]:[{lat:number;lng:number;radius:number}|null,(value:{lat:number;lng:number;radius:number}|null)=>void]=React.useState(initialNear);
  const [nearFilterEnabled,setNearFilterEnabled]=React.useState(Boolean(initialNear)&&!query.truckCityPlaceRef&&!query.truckCity);
  const [truckCityName,setTruckCityName]=React.useState(query.truckCity||'');
  const [queryShape,setQueryShape]=React.useState(initialCapacityQueryShape(query));
  const [areaCityName,setAreaCityName]=React.useState(query.currentArea||'');
  const [locationState,setLocationState]:[VisitorLocationState,(value:VisitorLocationState)=>void]=React.useState('idle');
  const [locationFeedback,setLocationFeedback]=React.useState('');
  const [filterOpen,setFilterOpen]=React.useState(false);
  const [controlsReady,setControlsReady]=React.useState(false);
  const drawerTrigger=React.useRef(null as HTMLButtonElement|null);
  const drawer=React.useRef(null as HTMLElement|null);
  const resultsScroll=React.useRef(null as HTMLDivElement|null);
  const savedResultsScroll=React.useRef(0);
  const vehicleListPageSize=20;
  const [vehicleLimit,setVehicleLimit]=React.useState(vehicleListPageSize);
  const listOrigin=React.useRef(null as string|null);
  const browsingVehicles=!searchTerm.trim()&&!submittedSearch;
  const grouped=Boolean(exampleGroup||query.dispatchGroup&&workspaceForCapacity(apiPath));
  const rosterLabel=grouped?'Vehicle list':'Search transporters';
  function selectTruck(id:string|null,fromList=false){
    pendingLinkedTruck.current=false;
    selectedRef.current=id;
    selectedVehicle.current=capacityVehicleIdentity(allItems.find((item:any)=>item.id===id));
    if(id){
      listOrigin.current=fromList?(selectedVehicle.current||id):null;
      if(fromList)savedResultsScroll.current=resultsScroll.current?.scrollTop||0;
      search.pause();
      setSelectedId(id);
    }
    else closeTruck();
    // A deliberate new selection supersedes its old exact authorization read.
    if(selectionLookup.current)void loadWindow();
  }
  function closeTruck(){
    pendingLinkedTruck.current=false;
    selectedRef.current=null;selectedVehicle.current=null;
    const origin=listOrigin.current===(capacityVehicleIdentity(selected)||selected?.id)?listOrigin.current:null;
    listOrigin.current=null;
    setSelectedId(null);
    if(!origin)return;
    setDrawerOpen(true);
    requestAnimationFrame(()=>{
      const scroll=resultsScroll.current as HTMLDivElement|null;
      if(!scroll)return;
      scroll.scrollTop=savedResultsScroll.current;
      const row=Array.from(scroll.querySelectorAll<HTMLElement>('[data-dispatch-choice]'))
        .find(item=>item.dataset.dispatchChoice===origin);
      (row||drawer.current)?.focus({preventScroll:true});
      row?.scrollIntoView({block:'nearest'});
    });
  }
  const swipeStart=React.useRef(null as {x:number;y:number}|null);
  const swipeOpened=React.useRef(false);
  React.useEffect(()=>{
    setControlsReady(true);
    function restore(){
      if(profileMap)return;
      const returned=returnedFromProfile('capacity');
      if(!returned?.recordId)return;
      const current=currentCapacitySelection({id:returned.recordId,vehicle_id:returned.vehicleId},initial.items);
      pendingLinkedTruck.current=false;
      selectedRef.current=current?.id||returned.recordId;
      selectedVehicle.current=returned.vehicleId||null;
      setSelectedId(selectedRef.current);
    }
    restore();
    window.addEventListener('pageshow',restore);
    return ()=>window.removeEventListener('pageshow',restore);
  },[]);
  function closeDrawer(){search.pause();requestAnimationFrame(()=>drawerTrigger.current?.focus());}
  function openDrawer(){setDrawerOpen(true);requestAnimationFrame(()=>drawer.current?.focus());}
  function startSwipe(event:React.PointerEvent<HTMLElement>){
    if((event.target as HTMLElement).closest('button,input,select,a'))return;
    swipeStart.current={x:event.clientX,y:event.clientY};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function finishSwipe(event:React.PointerEvent<HTMLElement>,open:boolean){
    const start=swipeStart.current;swipeStart.current=null;
    if(!start)return;
    const dx=event.clientX-start.x,dy=event.clientY-start.y;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){
      if(open&&dx<0)closeDrawer();
      if(!open&&dx>0){
        swipeOpened.current=true;
        openDrawer();
        // A pointer swipe may synthesize a click on this same button. Consume
        // that click without swallowing a later deliberate tap.
        window.setTimeout(()=>{swipeOpened.current=false;},500);
      }
    }
  }
  const [statusFilter,setStatusFilter]=React.useState(query.status||'');
  const [routeScope,setRouteScope]=React.useState(query.routeScope||'');
  const [dispatchGroup,setDispatchGroup]=React.useState(query.dispatchGroup||'');
  const [providerFilter,setProviderFilter]=React.useState(query.providers||'');
  const [journeyChanged,setJourneyChanged]=React.useState(false);
  const preferred=routeScope==='PREFERRED';
  const photoFilterAvailable=privatePhotoFilterAvailable(routeScope);
  const journeyDraft=journeyChanged?{}:query;
  function changeRouteScope(scope:string){
    if(scope===routeScope)return;
    setRouteScope(scope);setStatusFilter('');
    if(!privatePhotoFilterAvailable(scope))setPhotoFilter('');
    if(scope==='PREFERRED'||preferred){setJourneyChanged(true);setQueryShape('ROUTE');setAreaCityName('');setFreshnessFilter('');setStopFilter('');setTruckCityName('');setNearFilterEnabled(false);setLocationSourceFilter('');}
  }
  const [vehicleFilter,setVehicleFilter]=React.useState(query.vehicleCategory||'');
  const [locationSourceFilter,setLocationSourceFilter]=React.useState(query.locationSource||'');
  const [stopFilter,setStopFilter]=React.useState(query.stopOption||'');
  const [freshnessFilter,setFreshnessFilter]=React.useState(query.freshness||'');
  const [photoFilter,setPhotoFilter]=React.useState(photoFilterAvailable&&(query.photoMaxAgeHours||query.photoPresent==='true'&&'present')||'');
  const filterDialog=React.useRef(null as HTMLDialogElement|null);
  const viewport=React.useRef('');
  const selectedRef=React.useRef(selectedId);selectedRef.current=selectedId;
  const selectedVehicle=React.useRef(capacityVehicleIdentity(allItems.find((item:any)=>item.id===selectedId)) as string|null);
  const selectedRow=allItems.find((item:any)=>item.id===selectedId);
  if(selectedRow)selectedVehicle.current=capacityVehicleIdentity(selectedRow);
  else if(!selectedId)selectedVehicle.current=null;
  const generation=React.useRef(0);
  const pendingRequest=React.useRef(null as AbortController|null);
  const selectionLookup=React.useRef(null as AbortController|null);
  React.useEffect(()=>()=>{generation.current+=1;pendingRequest.current?.abort();pendingRequest.current=null;},[]);

  const loadWindow=React.useCallback(async()=>{
    // A rejected query needs an explicit correction, not a background retry.
    if(initial.filterError)return;
    generation.current+=1;pendingRequest.current?.abort();
    selectionLookup.current=null;
    const version=generation.current;
    const controller=new AbortController();pendingRequest.current=controller;
    const params=new URLSearchParams(query);
    params.delete('q');params.set('exampleLocations','1');
    if(blocked.length)params.set('blocked',blockKey);
    params.delete('overview');params.delete('cursor');
    if(viewport.current&&!query.provider&&!query.truck&&!query.vehicle)params.set('viewport',viewport.current);
    setLoading(true);setError('');
    const privateFeed=apiPath!=='/api/public/capacity';
    let privateDenied=false,completedItems:FeedResult['items']|null=null;
    const requestPage=async(pageParams:URLSearchParams,deadlineMs=30000)=>{
      const timeout=window.setTimeout(()=>controller.abort('timeout'),deadlineMs);
      try{
        const response=await fetch(`${apiPath}?${pageParams.toString()}`,{signal:controller.signal,cache:'no-store'});
        if(!response.ok){
          if(privateFeed&&[401,403,404].includes(response.status)&&version===generation.current){
            pendingLinkedTruck.current=false;privateDenied=true;setItems([]);selectedRef.current=null;selectedVehicle.current=null;setSelectedId(null);
          }
          throw new Error('Capacity could not be loaded.');
        }
        return await response.json();
      }finally{window.clearTimeout(timeout);}
    };
    try{
      await loadCapacityMapWindow({
        signal:controller.signal,
        requestPage:async(cursor:string|null)=>{
          const pageParams=new URLSearchParams(params);
          if(cursor)pageParams.set('cursor',cursor);
          return requestPage(pageParams);
        },
        onPage:(incoming:FeedResult['items'],state:{complete:boolean})=>{
          if(version!==generation.current)return;
          const replacement=selectedRef.current?currentCapacitySelection({id:selectedRef.current,vehicle_id:selectedVehicle.current},incoming):null;
          if(replacement&&replacement.id!==selectedRef.current){selectedRef.current=replacement.id;setSelectedId(replacement.id);}
          if(state.complete)completedItems=incoming;
          // A missing selection may be outside the viewport or no longer eligible.
          // Keep the current window until its one exact current read settles.
          setItems((current:FeedResult['items'])=>reconcileCapacityMapWindow(current,incoming,selectedRef.current,false));
        }
      });
      if(completedItems&&version===generation.current&&!controller.signal.aborted){
        const incoming=completedItems as FeedResult['items'],verifyingSelected=selectedRef.current,verifyingVehicle=selectedVehicle.current;
        let authorizedSelected:FeedResult['items'][number]|null=null;
        if(verifyingSelected&&!incoming.some(item=>item.id===verifyingSelected)){
          const selectedParams=new URLSearchParams(params);
          selectedParams.delete('viewport');selectedParams.delete('cursor');selectedParams.delete('capacityId');
          selectedParams.set('truck',verifyingSelected);
          selectionLookup.current=controller;
          try{
            const result=await requestPage(selectedParams,10000);
            if(result.filterError||result.hasMore!==false||!Array.isArray(result.items)||result.items.length>1
              ||result.items.some((item:FeedResult['items'][number])=>verifyingVehicle
                ?capacityVehicleIdentity(item)!==verifyingVehicle:item?.id!==verifyingSelected))throw new Error('Capacity could not be loaded.');
            authorizedSelected=result.items[0]||null;
          }catch(problem){
            if(version===generation.current&&(!controller.signal.aborted||controller.signal.reason==='timeout')){
              if(privateFeed){
                if(!privateDenied)setItems(incoming);
                if(selectedRef.current===verifyingSelected){selectedRef.current=null;selectedVehicle.current=null;setSelectedId(null);}
              }else setItems((current:FeedResult['items'])=>reconcileCapacityMapWindow(current,incoming,selectedRef.current,true));
            }
            throw problem;
          }finally{if(selectionLookup.current===controller)selectionLookup.current=null;}
        }
        if(version===generation.current&&!controller.signal.aborted){
          if(pendingLinkedTruck.current){
            pendingLinkedTruck.current=false;
            const candidate=incoming.length===1?incoming[0]:null;
            const linked=profileMap?matchesProfileVehicle(candidate,query.provider,query.vehicle,preview):
              query.vehicle?Boolean(candidate&&profileVehicleNumber(candidate.platform_number)===profileVehicleNumber(query.vehicle)):Boolean(query.truck&&params.get('truck')===query.truck);
            const row=linked?candidate:null;
            if(row&&!blocked.includes(row.provider_handle)){
              selectedVehicle.current=capacityVehicleIdentity(row);
              selectedRef.current=row.id;setSelectedId(row.id);
            }
          }
          const selected=selectedRef.current;
          const authorized=incoming.find(item=>item.id===selected)
            ||(selected===verifyingSelected?authorizedSelected:null);
          setItems(authorized&&!incoming.some(item=>item.id===authorized.id)?[authorized,...incoming]:incoming);
          if(authorized&&authorized.id!==selected){selectedRef.current=authorized.id;setSelectedId(authorized.id);}
          if(selected&&!authorized){selectedRef.current=null;selectedVehicle.current=null;setSelectedId(null);}
        }
      }
    }catch(problem){
      if(version===generation.current&&(!controller.signal.aborted||controller.signal.reason==='timeout')){
        if(privateFeed)clearExclusiveBadges();
        setError(controller.signal.reason==='timeout'?'Capacity could not be loaded.':problem instanceof Error?problem.message:'Capacity could not be loaded.');
      }
    }finally{
      if(pendingRequest.current===controller)pendingRequest.current=null;
      if(version===generation.current)setLoading(false);
    }
  },[apiPath,query,blockKey,initial.filterError,profileMap,preview,clearExclusiveBadges]);
  const restartPolling=React.useRef(null as null|(()=>void));
  React.useEffect(()=>{
    if(initial.filterError)return;
    const refresh=()=>{
      if(document.visibilityState!=='visible'){
        clearExclusiveBadges();
        if(pendingRequest.current){generation.current+=1;pendingRequest.current.abort();pendingRequest.current=null;setLoading(false);}
        return;
      }
      // A slow map module can mount after the first poll or a visibility
      // change. Let explore() make the first bounded request in that case.
      if(!viewport.current&&!profileMap&&!selectedRef.current&&!query.provider&&!query.truck&&!query.vehicle)return;
      if(!pendingRequest.current)void loadWindow();
    };
    if(profileMap)refresh();
    let timer:number|undefined;
    restartPolling.current=()=>{
      window.clearInterval(timer);
      timer=window.setInterval(refresh,15000);
    };
    restartPolling.current();
    document.addEventListener('visibilitychange',refresh);
    return()=>{
      restartPolling.current=null;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
      generation.current+=1;
      pendingRequest.current?.abort();
      pendingRequest.current=null;
      selectionLookup.current=null;
    };
  },[loadWindow,initial.filterError,profileMap,clearExclusiveBadges]);
  function explore(bounds:number[]){
    const key=bounds.map(value=>value.toFixed(4)).join(',');
    if(key===viewport.current||viewport.current&&Boolean(query.provider||query.truck||query.vehicle))return;
    viewport.current=key;
    // Panning or zooming already fetches the entire viewport. Give the new
    // view its own interval so the previous timer won't fetch it twice.
    restartPolling.current?.();
    void loadWindow();
  }

  function useMyLocation(){
    setLocationFeedback('');
    if(!window.isSecureContext){setLocationState('insecure');return;}
    if(!navigator.geolocation){setLocationState('unsupported');return;}
    setLocationState('locating');
    navigator.geolocation.getCurrentPosition(position=>{
      const exact={lat:position.coords.latitude,lng:position.coords.longitude};
      if(!isValidCoordinate(exact.lat,exact.lng)){
        setLocationState('unavailable');
        return;
      }
      const displaced=obscureCoordinate(exact.lat,exact.lng,BUSINESS_SEARCH_PRIVACY_KM);
      const requestedNearRadius=Number(query.nearRadiusKm);
      const nextNear={lat:displaced.lat,lng:displaced.lng,radius:filterPresentation.nearbyDistance.choices.some(([radius])=>Number(radius)===requestedNearRadius)?requestedNearRadius:filterPresentation.nearbyDistance.defaultKm};
      setViewer(exact);
      setNear(nextNear);
      setLocationState('ready');
      setLocationFeedback('Location updated');
    },event=>setLocationState(event.code===event.PERMISSION_DENIED?'denied':event.code===event.TIMEOUT?'timeout':'unavailable'),{
      enableHighAccuracy:true,
      timeout:20000,
      maximumAge:0
    });
  }



  React.useEffect(()=>{
    const dialog:HTMLDialogElement|null=filterDialog.current;
    if(!dialog)return;
    if(filterOpen&&!dialog.open){
      for(const section of dialog.querySelectorAll<HTMLDetailsElement>('details[data-filter-section]')){
        const group=section.dataset.filterSection as keyof typeof CAPACITY_FILTER_DEFAULT_SECTIONS;
        section.open=CAPACITY_FILTER_DEFAULT_SECTIONS[group]===true;
      }
      dialog.showModal();
    }
    if(!filterOpen&&dialog.open)dialog.close();
  },[filterOpen]);

  function closeFilters(){
    if(filterDialog.current?.open)filterDialog.current.close();
    setFilterOpen(false);
  }

  const selectedHasDocuments=selected&&Boolean(selected.authority||selected.driver_verification_badges?.length||selected.truck_verification_badges?.length);
  const businessWorkspaceId=workspaceForCapacity(apiPath);
  const locationActionLabel=locationState==='locating'
    ?'Finding your location…'
    :locationState==='ready'
      ?'Refresh my location'
      :['denied','timeout','unavailable','outside','error'].includes(locationState)
        ?'Retry location permission'
        :'Use my location';
  const activeFilterCount=[query.routeScope,query.dispatchGroup,query.providers,query.ownerDocs,query.driverDocs,query.truckDocs,query.status,query.vehicleCategory,query.minAvailablePercent,query.locationSource,query.stopOption,query.freshness,query.photoPresent,
    query.currentAreaPlaceRef||query.currentArea,query.originPlaceRef||query.origin,query.destinationPlaceRef||query.destination,query.departAfter,query.arriveBy,
    query.truckCityPlaceRef||query.truckCity||(query.nearLat&&query.nearLng)].filter(Boolean).length;
  // A return from assignment can target a vehicle by platform number
  // without a partner handle. Releasing that focus keeps the team and filters.
  const focused=Boolean(query.provider||query.truck||query.vehicle);
  const view=query.view==='private'||query.view==='example'?query.view:'';
  const context=new URLSearchParams();
  if(view)context.set('view',view);
  if(exampleGroup)context.set('exampleGroup',exampleGroup);
  if(businessWorkspaceId)context.set('workspace',businessWorkspaceId);
  const clearFiltersHref=context.size?`${searchPath}?${context}`:searchPath;
  const unfocused=new URLSearchParams(context);
  for(const [key,value] of Object.entries(query)){
    if(value&&!['q','provider','truck','vehicle','cursor','workspace','view'].includes(key))unfocused.set(key,value);
  }
  const clearSearchHref=unfocused.size?`${searchPath}?${unfocused}`:searchPath;
  const hasSearch=Boolean(searchTerm||submittedSearch!==null);
  const locationNotice=locationFeedback||({
    denied:'Location permission is blocked. Enable location for this site in browser settings, then retry.',
    timeout:'The location request timed out. Move somewhere with a clearer signal and retry.',
    unavailable:'The device could not provide a location. Check the device location service and retry.',
    unsupported:'Location is not supported by this browser. You can continue browsing all vehicles.',
    insecure:'Location is available only through a secure connection.',
    error:'Location could not be updated. Try again or continue browsing.'
  } as Partial<Record<VisitorLocationState,string>>)[locationState]||'';
  const overlayKind=error?'error':loading?'loading':!items.length?'empty':'';

  const privateAccountMap=apiPath==='/api/account-capacity'||apiPath.startsWith('/api/business-workspaces/');
  const privateRouteFilters=privateAccountMap||apiPath==='/api/shared-capacity'||apiPath==='/api/public/capacity';
  const clearGroupFilters=exampleGroup&&activeFilterCount>0
    ?<Link href={clearFiltersHref} scroll={false}><Text message="Clear filters"/></Link>:null;
  const feedback=overlayKind?<div className={`public-feed-overlay ${overlayKind}`} role={overlayKind==='loading'?undefined:overlayKind==='error'?'alert':'status'} aria-live={overlayKind==='loading'?undefined:overlayKind==='error'?'assertive':'polite'} data-testid="capacity-feed-state">{overlayKind==='error'?<><Text message={error}/>{initial.filterError?<button type="button" onClick={()=>setFilterOpen(true)}><SlidersHorizontal aria-hidden="true"/><Text message="Review filters"/></button>:<button type="button" onClick={()=>void loadWindow()}><RefreshCw aria-hidden="true"/><Text message="Try again"/></button>}</>:overlayKind==='loading'?<LoadingIndicator label="Loading vehicles in this map area…"/>:overlayKind==='empty'?privateAccountMap&&activeFilterCount===0&&!query.truck&&!query.vehicle?<><Text message={query.provider?'This transporter has no available vehicles shared with your account.':'No vehicles are shared with this account yet.'}/> <Link href={businessWorkspaceId?'/?view=directory':'/app/network'}><Text message={businessWorkspaceId?'Discover Transporters':'Manage partners'}/></Link></>:<><Text message={query.routeScope==='PREFERRED'?'No vehicles match this preferred coverage.':'No matching available vehicles.'}/>{clearGroupFilters||(activeFilterCount>0?<button type="button" onClick={()=>setFilterOpen(true)}><SlidersHorizontal aria-hidden="true"/><Text message="Review filters"/></button>:null)}</>:locationNotice}</div>:null;

  const searchControls=<form className="capacity-people-search-form" onSubmit={event=>{event.preventDefault();search.submit();}}><div className={searchStyles.field}>
    <label className="sr-only" htmlFor="capacity-market-search"><Text message="Search transporters"/></label><Search aria-hidden="true"/>
    <Localized as="input" copy={["placeholder"]} ref={search.inputRef} id="capacity-market-search" type="search" name="q" maxLength={120} value={searchTerm} onChange={(event:React.ChangeEvent<HTMLInputElement>)=>search.change(event.target.value)} onCompositionStart={search.compositionStart} onCompositionEnd={(event:React.CompositionEvent<HTMLInputElement>)=>search.compositionEnd(event.currentTarget.value)} onKeyDown={search.preventComposedEnter} placeholder="Name, manager or @username"/>
    <Localized as="button" copy={["aria-label"]} type="button" className={searchStyles.clear} aria-label="Clear search" hidden={!hasSearch} disabled={!hasSearch} onClick={search.clear}><X aria-hidden="true"/></Localized>
    <Localized as="button" copy={["aria-label"]} type="submit" className={searchStyles.submit} aria-label="Search"><Search aria-hidden="true"/></Localized>
  </div></form>;

  const mapSurface=<section id="capacity-map-view" className="public-map-shell" inert={focusedSearch} aria-hidden={focusedSearch||undefined}>
    <div className="public-map-canvas">
      <PublicCapacityMap
        workspaceInspector={privateAccountMap||preview||profileMap}
        examplePhoto={preview?{signInHref:previewDispatchHref}:false}
        workspaceId={businessWorkspaceId}
        dispatchGroup={query.dispatchGroup}
        trackingAllowed={trackingAllowed}
        rememberPublicView={!profileMap&&apiPath==='/api/public/capacity'}
        items={items}
        ownSignalIds={ownSignalIds}
        viewer={viewer}
        selectedId={selectedId}
        keepItemsInView={focused||Boolean(exampleGroup||query.dispatchGroup)}
        onSelect={selectTruck}
        returnToResults={Boolean(selected&&listOrigin.current===(capacityVehicleIdentity(selected)||selected.id))}
        onDeselect={()=>{
          if(profileMap&&query.provider)window.location.assign('/@'+encodeURIComponent(query.provider)+'#fleet');
          else closeTruck();
        }}
        onExplore={profileMap?undefined:explore}
        renderVehicleCard={selected?(actions:VehicleCardActions)=><MapTruckIdentity
          key={selected.vehicle_id||selected.id}
          truck={selected}
          planShift={trackingAllowed&&businessWorkspaceId&&!preview&&selected.vehicle_id
            ?label=><FleetShifts key={[businessWorkspaceId,selected.vehicle_id,query.dispatchGroup].join(':')}
              position="dispatch" workspaceId={businessWorkspaceId} groupId={query.dispatchGroup}
              reservation={{label,vehicleId:selected.vehicle_id,operation:selected.dispatch_operation}}/>
            :undefined}
          workload={trackingAllowed&&businessWorkspaceId&&!selected.dispatch_unavailable&&selected.vehicle_id&&
            <DispatchVehicleWork workspaceId={businessWorkspaceId} vehicleId={selected.vehicle_id} groupId={query.dispatchGroup}
              vehicleNumber={profileVehicleNumber(selected.platform_number)}
              facts={{
                configuration:selected.cargo_configuration,status:selected.status,
                acceptsFull:selected.accepts_full_load==null?undefined:Boolean(selected.accepts_full_load),
                acceptsPartial:selected.accepts_partial_load==null?undefined:Boolean(selected.accepts_partial_load),
                multiPick:selected.accepts_multi_pick,multiDrop:selected.accepts_multi_drop,
                currentVisible:selected.current_signal_geometry_visible!==false&&!selected.matched_preferred,
                hasRoute:(selected.current_route_points?.length??0)>=2,
                localArea:localOffer(selected),
                stale:Boolean(selected.capacity_confirmation_needed||selected.location_is_last_reported),
              }}/>}
          privateProfile={Boolean(businessWorkspaceId)}
          onProfile={profileMap}
          previewDispatchHref={previewDispatchHref}
          previewGroup={guestGroups?exampleGroup:undefined}
          startTrackingHref={trackingAllowed&&businessWorkspaceId&&!selected.dispatch_unavailable?networkTrackingHref(false,{workspace:businessWorkspaceId,dispatchGroup:query.dispatchGroup,...(selected.platform_number?{vehicle:selected.platform_number}:{report:selected.id}),vehicleId:selected.vehicle_id}):undefined}
          actions={actions}
        />:undefined}
        truckDocuments={selectedHasDocuments&&selected?<MapTruckDocuments truck={selected}/>:null}
      />
    </div>
    {feedback}
  </section>;
  if(profileMap&&!loading&&!error&&!items.length)return <p><Text message="This vehicle is no longer available here."/></p>;
  if(profileMap)return <div className="provider-map-workbench">{mapSurface}</div>;
  return <div className="market-workbench market-map-view capacity-drawer-workbench">
    <Form action={searchPath} prefetch={false} scroll={false} className="capacity-discovery-form" onSubmit={(event:{currentTarget:HTMLFormElement;preventDefault:()=>void})=>{
      if(event.currentTarget.querySelector('[data-group-editor]')){event.preventDefault();return;}
      closeFilters();
    }}>
    {view&&<input type="hidden" name="view" value={view}/>}
    {exampleGroup&&<input type="hidden" name="exampleGroup" value={exampleGroup}/>}
    {businessWorkspaceId&&<input type="hidden" name="workspace" value={businessWorkspaceId}/>}
    {query.provider?<input type="hidden" name="provider" value={query.provider}/>:null}
    {query.vehicle?<input type="hidden" name="vehicle" value={query.vehicle}/>:null}
    {query.truck?<input type="hidden" name="truck" value={query.truck}/>:null}
    {query.q?<input type="hidden" name="q" value={query.q}/>:null}
    <dialog ref={filterDialog} className="capacity-filter-dialog task-surface" aria-label={t('Vehicle filters')} onClose={()=>setFilterOpen(false)}>
      <div className="capacity-filter-dialog-head filter-task-heading"><span aria-hidden="true"><SlidersHorizontal size={18}/></span><h2 id="capacity-filter-title"><Text message="Vehicle filters"/></h2><Localized as="button" copy={["aria-label"]} type="button" onClick={closeFilters} aria-label="Close filters"><X aria-hidden="true"/></Localized></div>
      <div className="capacity-detail-fields">
        {focused&&<p className="capacity-identity-filter">
          {query.vehicle?<bdi>{query.vehicle}</bdi>:<Text message="Showing selected profile vehicles"/>}
          <Link className={searchStyles.release} href={clearSearchHref} onClick={closeFilters}><Text message={query.provider?'Show all transporters':'All vehicles'}/></Link>
        </p>}
        {businessWorkspaceId&&dispatchGroup&&<input type="hidden" name="dispatchGroup" value={dispatchGroup}/>}
        {businessWorkspaceId&&!focused&&<>
          {filterOpen&&<DispatchGroups key={businessWorkspaceId} workspaceId={businessWorkspaceId} value={dispatchGroup} onChange={setDispatchGroup}/>}
        </>}
        {businessWorkspaceId&&!focused?<details className="capacity-filter-section" data-filter-section="providers">
          <summary><UsersRound aria-hidden="true"/><strong><Text message={filterPresentation.groups.providers.label}/></strong><ChevronDown aria-hidden="true"/></summary>
          <div className="capacity-filter-section-body">{filterOpen?<DispatchProviderFilter apiPath={apiPath} value={providerFilter} onChange={setProviderFilter}/>:null}</div>
        </details>:query.providers?<input type="hidden" name="providers" value={query.providers}/>:null}
        <details className="capacity-filter-section" data-filter-section="vehicle" open>
          <summary><Truck aria-hidden="true"/><strong><Text message={filterPresentation.groups.vehicle.label}/></strong><ChevronDown aria-hidden="true"/></summary>
          <div className="capacity-filter-section-body">
            <div className="capacity-primary-selects">
              <CapacityConfigurationPicker multiple value={vehicleFilter} onChange={setVehicleFilter}
                available={exampleGroup?name=>matchesExampleDispatchGroup(exampleGroup,name):undefined}/>
              {!preferred?<><CapacityMultiOptions name="status" label="Vehicle availability" anyLabel={privateRouteFilters?'Any status':'Any available vehicle'} options={routeStatusChoices(privateRouteFilters,routeScope)} value={statusFilter} onChange={setStatusFilter}/>
              <label htmlFor="capacity-min-available-percent"><Text message={filterPresentation.availableSpace.label}/><select id="capacity-min-available-percent" name="minAvailablePercent" defaultValue={journeyDraft.minAvailablePercent||''}>{filterPresentation.availableSpace.options.map(([value,label])=><option value={value} key={value}><Text message={label}/></option>)}</select></label></>:null}
            </div>
            {!preferred?<details className="capacity-filter-section" data-filter-section="location">
              <summary><MapPinned aria-hidden="true"/><strong><Text message={filterPresentation.groups.location.label}/></strong><ChevronDown aria-hidden="true"/></summary>
              <div className="capacity-filter-section-body">
                <fieldset className="capacity-truck-location-filter">
                  <legend className="sr-only"><Text message="Vehicle location"/></legend>
                  <div className="capacity-geography-filter">
                    <div className="form-group"><label htmlFor="capacity-truck-city"><Text message="In or near a city"/></label><EthiopiaPlaceInput id="capacity-truck-city" name="truckCity" placeRefName="truckCityPlaceRef" defaultPlaceRef={journeyDraft.truckCityPlaceRef||''} defaultValue={journeyDraft.truckCity||''} onChange={event=>{setTruckCityName(event.target.value);setNearFilterEnabled(false);}} placeholder="Choose a city or town"/></div>
                    <div className="form-group"><label htmlFor="capacity-truck-location-radius"><Text message="Distance from city"/></label><select id="capacity-truck-location-radius" name="truckLocationRadiusKm" disabled={!truckCityName.trim()&&!journeyDraft.truckCityPlaceRef} defaultValue={journeyDraft.truckLocationRadiusKm||String(filterPresentation.cityDistance.defaultKm)}>{filterPresentation.cityDistance.choices.map(([value])=><option value={value} key={value}><Text message="Within {distance} km" values={{distance:value}}/></option>)}</select></div>
                  </div>
                  <label className="checkbox-label" htmlFor="capacity-near-enabled"><input id="capacity-near-enabled" type="checkbox" checked={nearFilterEnabled} disabled={!near||Boolean(truckCityName.trim())} onChange={event=>setNearFilterEnabled(event.target.checked)}/><span><Text message="Show vehicles near my area"/></span></label>
                  {nearFilterEnabled&&near?<><input type="hidden" name="nearLat" value={near.lat}/><input type="hidden" name="nearLng" value={near.lng}/><label htmlFor="capacity-near-radius"><span><Text message="Distance"/></span><select id="capacity-near-radius" name="nearRadiusKm" defaultValue={query.nearRadiusKm||String(filterPresentation.nearbyDistance.defaultKm)}>{filterPresentation.nearbyDistance.choices.map(([value])=><option value={value} key={value}><Text message="Within {distance} km" values={{distance:value}}/></option>)}</select></label></>:null}
                  <p>{truckCityName.trim()?<Text message="Clear the city to use your area instead."/>:near?<Text message="Your precise location stays on this device."/>:<Text message="You can choose a city without sharing your location."/>}</p>
                  <CapacityMultiOptions name="locationSource" label={filterPresentation.locationSource.label} anyLabel={filterPresentation.locationSource.anyLabel} options={filterPresentation.locationSource.options} value={locationSourceFilter} onChange={setLocationSourceFilter}/>
                </fieldset>
              </div>
            </details>:null}
          </div>
        </details>
        <details className="capacity-filter-section" data-filter-section="availability">
          <summary><Route aria-hidden="true"/><strong><Text message={filterPresentation.groups.availability.label}/></strong><ChevronDown aria-hidden="true"/></summary>
          <div className="capacity-filter-section-body">
            {privateRouteFilters?<label><Text message={filterPresentation.routeScope.label}/><select name="routeScope" value={routeScope} onChange={event=>changeRouteScope(event.target.value)}>{filterPresentation.routeScope.options.filter(([value])=>businessWorkspaceId||value!=='PREFERRED').map(([value,label])=><option value={value} key={value}><Text message={label}/></option>)}</select></label>:null}
            {preferred?<><input type="hidden" name="geometry" value={queryShape==='AREA'?'RADIUS':'ROUTE'}/><div className="segmented-control geometry-choice"><button type="button" aria-pressed={queryShape==='AREA'} onClick={()=>setQueryShape('AREA')}><CircleDotDashed aria-hidden="true"/><Text message="Area"/></button><button type="button" aria-pressed={queryShape==='ROUTE'} onClick={()=>setQueryShape('ROUTE')}><Route aria-hidden="true"/><Text message="Route"/></button></div></>:null}
            <fieldset key={preferred?'preferred-area':'area'} className="capacity-route-filter" data-query-shape="AREA" disabled={queryShape!=='AREA'} hidden={queryShape!=='AREA'} style={queryShape!=='AREA'?{display:'none'}:undefined}>
              <div className="capacity-geography-filter"><div className="form-group"><label htmlFor="capacity-area-city"><Text message="Area"/></label><EthiopiaPlaceInput id="capacity-area-city" name="currentArea" placeRefName="currentAreaPlaceRef" defaultPlaceRef={journeyDraft.currentAreaPlaceRef||''} defaultValue={journeyDraft.currentArea||''} onChange={event=>setAreaCityName(event.target.value)} placeholder="Choose a city or town"/></div>
              <div className="form-group"><label htmlFor="capacity-area-radius"><Text message="Distance from city"/></label><select id="capacity-area-radius" name="currentAreaRadiusKm" disabled={!areaCityName.trim()&&!journeyDraft.currentAreaPlaceRef} defaultValue={journeyDraft.currentAreaRadiusKm||String(filterPresentation.cityDistance.defaultKm)}>{filterPresentation.cityDistance.choices.map(([value])=><option value={value} key={value}><Text message="Within {distance} km" values={{distance:value}}/></option>)}</select></div></div>
            </fieldset>
            <fieldset key={preferred?'preferred-route':'route'} className="capacity-route-filter" data-query-shape="ROUTE" disabled={queryShape!=='ROUTE'} hidden={queryShape!=='ROUTE'} style={queryShape!=='ROUTE'?{display:'none'}:undefined}>
            <fieldset className="capacity-route-filter"><legend><Text message={preferred?'Preferred route':'Shipment route'}/></legend><div className="capacity-main-route">
              <div className="form-group"><label htmlFor="capacity-route-origin"><Text message="Origin "/><small><Text message="(optional)"/></small></label><EthiopiaPlaceInput id="capacity-route-origin" name="origin" placeRefName="originPlaceRef" defaultPlaceRef={journeyDraft.originPlaceRef||''} defaultValue={journeyDraft.origin||''} placeholder="City or town"/></div>
              <div className="form-group"><label htmlFor="capacity-route-destination"><Text message="Destination "/><small><Text message="(optional)"/></small></label><EthiopiaPlaceInput id="capacity-route-destination" name="destination" placeRefName="destinationPlaceRef" defaultPlaceRef={journeyDraft.destinationPlaceRef||''} defaultValue={journeyDraft.destination||''} placeholder="City or town"/></div>
            </div></fieldset>
            {!preferred?<fieldset className="capacity-route-filter dispatch-journey-filter">
              <legend><Text message="Journey times (optional)"/></legend>
              <div className="capacity-journey-inputs">
                <DateTimePicker label="Depart after" name="departAfter" defaultValue={capacityJourneyInput(journeyDraft.departAfter)}/>
                <DateTimePicker label="Arrive by" name="arriveBy" defaultValue={capacityJourneyInput(journeyDraft.arriveBy)}/>
              </div>
              <p className="meta"><Text message="Times use UTC+3."/></p>
            </fieldset>:null}
            <div className="capacity-geography-filter route">
              <label htmlFor="capacity-origin-radius"><span><Text message="Origin range"/></span><select id="capacity-origin-radius" name="originRadiusKm" defaultValue={journeyDraft.originRadiusKm||String(filterPresentation.routeDistance.defaultKm)}>{filterPresentation.routeDistance.choices.map(([value])=><option value={value} key={value}><Text message="Within {distance} km" values={{distance:value}}/></option>)}</select></label>
              <label htmlFor="capacity-destination-radius"><span><Text message="Destination range"/></span><select id="capacity-destination-radius" name="destinationRadiusKm" defaultValue={journeyDraft.destinationRadiusKm||String(filterPresentation.routeDistance.defaultKm)}>{filterPresentation.routeDistance.choices.map(([value])=><option value={value} key={value}><Text message="Within {distance} km" values={{distance:value}}/></option>)}</select></label>
              {!preferred?<label htmlFor="capacity-route-direction"><span><Text message={filterPresentation.routeDirection.label}/></span><select id="capacity-route-direction" name="directionMode" defaultValue={journeyDraft.directionMode||'DIRECT'}>{filterPresentation.routeDirection.options.map(([value,label])=><option value={value} key={value}><Text message={label}/></option>)}</select></label>:null}
            </div>
            </fieldset>
          </div>
        </details>
        <details className="capacity-filter-section" data-filter-section="more">
          <summary><SlidersHorizontal aria-hidden="true"/><strong><Text message={filterPresentation.groups.more.label}/></strong><ChevronDown aria-hidden="true"/></summary>
          <div className="capacity-filter-section-body">
            {!preferred?<CapacityMultiOptions name="freshness" label={filterPresentation.freshness.label} anyLabel={filterPresentation.freshness.anyLabel} options={filterPresentation.freshness.options} value={freshnessFilter} onChange={setFreshnessFilter} icon={<Clock3 aria-hidden="true"/>}/>:null}
            {businessWorkspaceId&&photoFilterAvailable?<div className="form-group">
              <label htmlFor="capacity-photo-filter"><Text message={filterPresentation.privatePhoto.label}/></label>
              <select id="capacity-photo-filter" value={photoFilter} onChange={event=>setPhotoFilter(event.target.value)}>
                {filterPresentation.privatePhoto.options.map(([value,label])=><option value={value} key={value}><Text message={label}/></option>)}
              </select>
              {photoFilter?<input type="hidden" name="photoPresent" value="true"/>:null}
              {photoFilter&&photoFilter!=='present'?<input type="hidden" name="photoMaxAgeHours" value={photoFilter}/>:null}
            </div>:null}
            {!preferred?<CapacityMultiOptions name="stopOption" label={filterPresentation.stops.label} anyLabel={filterPresentation.stops.anyLabel} options={filterPresentation.stops.options} value={stopFilter} onChange={setStopFilter} icon={<MapPinned aria-hidden="true"/>}/>:null}
            <CapacityDocumentFilters query={query}/>
          </div>
        </details>


        <div className="capacity-filter-actions filter-task-actions"><Link href={clearFiltersHref} onClick={()=>{closeFilters();clearUnappliedFilters();}}><X aria-hidden="true"/><Text message="Clear"/></Link><button className="button" type="submit"><Truck aria-hidden="true"/><Text message="Show vehicles"/></button></div>
      </div>
    </dialog>
    </Form>

    {focusedSearch&&<div className={searchStyles.scrim} aria-hidden="true" onClick={closeDrawer}/>}
    <Localized as="aside" copy={["aria-label"]} ref={drawer} id="capacity-filter-drawer" className={`market-command-column capacity-filter-drawer capacity-people-drawer${drawerOpen?' is-open':''}`} aria-label="Transporter search" aria-hidden={!drawerOpen} inert={!drawerOpen} tabIndex={-1} onKeyDown={(event:React.KeyboardEvent<HTMLAnchorElement>)=>{if(event.key==='Escape'&&!event.defaultPrevented&&!filterOpen){event.preventDefault();closeDrawer();}}}>
      <header className="capacity-drawer-heading" onPointerDown={startSwipe} onPointerUp={event=>finishSwipe(event,true)} onPointerCancel={()=>{swipeStart.current=null;}}>
        <div><h2><Text message={browsingVehicles?'Vehicle list':'Transporter search'}/></h2></div><button type="button" data-testid="capacity-search-back" onClick={closeDrawer}><PanelLeftClose aria-hidden="true"/><span className="capacity-search-close-label"><Text message="Close transporter search"/></span><span className="capacity-search-back-label"><Text message="Back to map"/></span></button>
      </header>
      <div ref={resultsScroll} className="capacity-drawer-scroll" aria-busy={browsingVehicles&&loading}>
        {drawerOpen&&browsingVehicles&&loading&&items.length>0&&<LoadingIndicator className="map-loading-indicator" label="Loading vehicles in this map area…"/>}
        {searchControls}
        {drawerOpen&&browsingVehicles&&(!items.length||error
          ?<p className="capacity-search-instruction" role="status"><Text message={error|| (loading?'Loading vehicles in this map area…':'No matching available vehicles.')}/></p>
          :<DispatchVehicleList group={exampleGroup} items={items} limit={vehicleLimit}
              onMore={()=>setVehicleLimit((current:number)=>current+vehicleListPageSize)}
              onChoose={id=>selectTruck(id,true)}/>)}
        {!browsingVehicles&&submittedSearch===null&&!transporterSearchQuery(searchTerm)
          ?<p className="capacity-search-instruction"><Text message="Enter at least two characters."/></p>:null}
        {profileResults}

      </div>

    </Localized>
    <div className="capacity-drawer-handle capacity-map-controls" data-inspecting={selected?true:undefined} inert={focusedSearch} aria-hidden={focusedSearch||undefined}>
      {guestGroups&&<DispatchExampleSelector value={exampleGroup} query={query} disabled={!controlsReady}/>}
      <Localized as="button" copy={["aria-label","title"]} ref={drawerTrigger} onPointerDown={(event:React.PointerEvent<HTMLButtonElement>)=>{swipeStart.current={x:event.clientX,y:event.clientY};swipeOpened.current=false;event.currentTarget.setPointerCapture(event.pointerId);}} onPointerUp={(event:React.PointerEvent<HTMLButtonElement>)=>finishSwipe(event,false)} onPointerCancel={()=>{swipeStart.current=null;swipeOpened.current=false;}} type="button" disabled={!controlsReady} aria-expanded={drawerOpen} aria-controls="capacity-filter-drawer" aria-label={rosterLabel} title={rosterLabel} onClick={()=>{if(swipeOpened.current){swipeOpened.current=false;return;}if(drawerOpen)closeDrawer();else openDrawer();}}>
        {grouped?<List aria-hidden="true"/>:<Search aria-hidden="true"/>}
        <Text message={grouped?'Vehicle list':'Search'}/>
      </Localized>
      <Localized as="button" copy={["aria-label","title"]} type="button" className="capacity-filter-trigger" disabled={!controlsReady} aria-haspopup="dialog" aria-label="Vehicle filters" title="Vehicle filters" onClick={()=>setFilterOpen(true)}><SlidersHorizontal aria-hidden="true"/><Text message="Filter"/>{activeFilterCount?<span>{activeFilterCount}</span>:null}</Localized>
      {businessWorkspaceId&&trackingAllowed&&!preview&&<FleetShifts key={businessWorkspaceId} position="dispatch" workspaceId={businessWorkspaceId} groupId={query.dispatchGroup}/>}
      {!drawerOpen&&!selected&&<Localized as="section" copy={["aria-label"]} className="capacity-visitor-location" aria-label="Capacity map location controls">
        <button type="button" className="location-action" title={t(locationActionLabel)} onClick={useMyLocation} disabled={locationState==='locating'} aria-describedby="visitor-location-privacy"><LocateFixed aria-hidden="true"/><span><Text message={locationActionLabel}/></span></button>
        <small id="visitor-location-privacy" className={locationState==='idle'?'sr-only':'visitor-location-privacy'}><Text message="Your precise location remains on this device."/></small>
        {locationNotice?<small className={`visitor-location-status ${locationState==='ready'?'ready':'attention'}`} role="status" data-testid="visitor-location-state"><Text message={locationNotice}/></small>:null}
      </Localized>}
    </div>
      {mapSurface}
    </div>;
}
