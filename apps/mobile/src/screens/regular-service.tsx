import {capacityMapColors} from '../theme/capacity-status-presentation';
import {Text, View} from 'react-native';
import {CoveragePreview} from '../components/coverage-preview';
import { useEffect, useRef, useState } from 'react';

import { Redirect } from 'expo-router';
import { useAccount } from '../session/provider';
import { useAccountQuery } from '../hooks/account-query';
import { Page, Title, Copy, Card, Button, ErrorText, LoadingSkeleton } from '../components/ui';
import {AppLink} from '../components/app-link';
import { Choices } from '../components/choices';
import { Cities } from '../components/cities';
import { PlacePicker, emptyPlace } from '../components/place-picker';
import type {Service} from '../api/regular';
import {ApiError} from '../api/response';
export type {Service} from '../api/regular';
type Scope={vehicleId:string;expectedDriverId:string};
type Props=Partial<Scope>&{embedded?:boolean;startEditing?:boolean;onBusy?:(busy:boolean)=>void;onSaved?:()=>void;confirmRefresh?:()=>Promise<boolean>};
export default function RegularService({embedded=false,startEditing=false,vehicleId,expectedDriverId,onBusy,onSaved,confirmRefresh}:Props={}) {
 const account = useAccount();
 if (account.busy) return <Page embedded={embedded}><LoadingSkeleton layout="detail" /></Page>;
 if (!account.session) return <Redirect href="/account" />;
 if(!vehicleId||!expectedDriverId)return <Redirect href={account.session.user.operatingModel==='COMPANY_DRIVER'?'/manage-capacity':'/fleet'}/>;
 return <ScopedRegularService key={`${account.session.user.id}:${vehicleId}:${expectedDriverId}`} embedded={embedded} startEditing={startEditing} vehicleId={vehicleId} expectedDriverId={expectedDriverId} onBusy={onBusy} onSaved={onSaved} confirmRefresh={confirmRefresh}/>;
}
function ScopedRegularService({embedded,startEditing,vehicleId,expectedDriverId,onBusy,onSaved,confirmRefresh}:Props&Scope) {
 const path=`/api/mobile/regular-service?${new URLSearchParams({vehicleId,expectedDriverId})}`;
 const query=useAccountQuery<{services:Service[]}>(path);
 const service=query.data?.services.find(item=>item.vehicleId===vehicleId&&item.driverId===expectedDriverId);
 return <Page embedded={embedded}>{!embedded&&<Title message={service?.geometry==='RADIUS'?'Preferred area':'Preferred route'}/>}<ErrorText message={query.error}/>{query.error?<Button secondary message="Retry" busy={query.loading} onPress={()=>{void query.reload();}}/>:null}{query.loading&&!query.data?<LoadingSkeleton/>:null}{query.data&&<Editor key={`${vehicleId}:${expectedDriverId}`} vehicleId={vehicleId} expectedDriverId={expectedDriverId} service={service} startEditing={startEditing} reload={query.reloadConfirmed} confirmRefresh={confirmRefresh} onBusy={onBusy} onSaved={onSaved}/>}</Page>;
}
function Editor({ service, startEditing, vehicleId, expectedDriverId, reload, onBusy, onSaved, confirmRefresh }: { service?: Service; startEditing?:boolean; reload: () => Promise<boolean>;onBusy?:(busy:boolean)=>void;onSaved?:()=>void;confirmRefresh?:()=>Promise<boolean> }&Scope) {
 const account = useAccount(), lock = useRef(false), [editing, setEditing] = useState(!service||Boolean(startEditing));
 const [geometry, setGeometry] = useState(service?.geometry || 'ROUTE'), [route, setRoute] = useState(service?.route.length ? service.route : [emptyPlace(), emptyPlace()]), [center, setCenter] = useState(service?.center || emptyPlace()), [boundary, setBoundary] = useState(service?.boundary.length ? service.boundary : [emptyPlace(), emptyPlace(), emptyPlace()]);
 const [busy, setBusy] = useState(false), [error, setError] = useState(''),[confirmRemove,setConfirmRemove]=useState(false);
 const [checkpoint,setCheckpoint]=useState<'COMMITTED'|'UNKNOWN'|null>(null),[checked,setChecked]=useState(false);
 const pending=useRef<'COMMITTED'|'UNKNOWN'|null>(null),mounted=useRef(true),busyCallback=useRef(onBusy);
 useEffect(()=>{busyCallback.current=onBusy;},[onBusy]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;busyCallback.current?.(false);};},[]);
 const guidance=(service?.geometry||geometry)==='RADIUS'?'Refresh to check your saved preferred area before trying again.':'Refresh to check your saved preferred route before trying again.';
 function editSaved(){if(pending.current||!service)return;setGeometry(service.geometry);setRoute(service.route.length?service.route:[emptyPlace(),emptyPlace()]);setCenter(service.center);setBoundary(service.boundary.length?service.boundary:[emptyPlace(),emptyPlace(),emptyPlace()]);setEditing(true);}
 async function readback(){
  if(!await reload()||!mounted.current)throw Error(guidance);
  if(confirmRefresh&&!await confirmRefresh())throw Error(pending.current==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':guidance);
  if(!mounted.current)return;
  if(pending.current==='COMMITTED'){
   pending.current=null;setCheckpoint(null);setChecked(false);setEditing(false);setConfirmRemove(false);onSaved?.();
  }else setChecked(true);
 }
 async function refreshSaved(){
  if(lock.current)return;lock.current=true;setBusy(true);onBusy?.(true);setError('');
  try{await readback();}catch(error){if(mounted.current)setError(error instanceof Error?error.message:guidance);}
  finally{lock.current=false;if(mounted.current){setBusy(false);onBusy?.(Boolean(pending.current));}}
 }
 async function save(remove = false) { if (lock.current||pending.current) return;
  const places = geometry === 'ROUTE' ? route : [center, ...boundary];
  if(!remove&&places.some(place=>!place.placeRef)){setError('Choose every city from the suggestions.');return;}
  lock.current = true; onBusy?.(true); setBusy(true); setError('');setChecked(false);
  try {
   pending.current='UNKNOWN';setCheckpoint('UNKNOWN');
   const result=await account.request('/api/mobile/regular-service', remove ? { action: 'REMOVE', vehicleId, expectedDriverId, id: service?.id, confirm: true } : { action: 'SAVE', vehicleId, expectedDriverId, replaceId: service?.id || null, geometry, routePlaces: route.filter(place => place.placeRef).map(place => ({ placeRef: place.placeRef })), areaCenterPlaceRef: center.placeRef, areaBoundaryPlaces: boundary.filter(place => place.placeRef).map(place => ({ placeRef: place.placeRef })) });
   if(!mounted.current)return;
   if(!result||typeof result!=='object'||(result as {ok?:unknown}).ok!==true)throw Error(guidance);
   pending.current='COMMITTED';setCheckpoint('COMMITTED');
   await readback();
  } catch (error) {
   if(!mounted.current)return;
   if(pending.current!=='COMMITTED'&&error instanceof ApiError&&[400,401,403,404,409,410,422,429].includes(error.status)){pending.current=null;setCheckpoint(null);}
   setError(pending.current==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':pending.current?guidance:error instanceof Error?error.message:guidance);
  } finally { lock.current = false; if(mounted.current){onBusy?.(Boolean(pending.current));setBusy(false);} }
 }

 return <Card><AppLink href={'/profile?vehicle='+encodeURIComponent(vehicleId||'')} message="Manage preferred routes"/><ErrorText message={error} />{checkpoint&&<>{(checkpoint==='COMMITTED'||!checked)&&<Copy message={checkpoint==='COMMITTED'?'Your change is saved. Refresh to load the updated details.':(service?.geometry||geometry)==='RADIUS'?'Refresh to check your saved preferred area before trying again.':'Refresh to check your saved preferred route before trying again.'}/>}<Button secondary message="Refresh" busy={busy} onPress={()=>{void refreshSaved();}}/>{checkpoint==='UNKNOWN'&&checked&&<View testID="preferred-coverage-readback" style={{gap:4}}>{service?<><Copy message={service.geometry==='ROUTE'?'Preferred route':'Preferred area'}/>{(service.geometry==='ROUTE'?service.route:[service.center,...service.boundary]).filter(place=>place.label).map(place=><Copy key={place.placeRef}>{place.label}</Copy>)}</>:<Copy message="None"/>}</View>}{checkpoint==='UNKNOWN'&&checked&&<Button secondary message="Resume draft" disabled={busy} onPress={()=>{pending.current=null;setCheckpoint(null);setChecked(false);setError('');setEditing(true);onBusy?.(false);}}/>}</>}{!!error&&!checkpoint&&<Copy message={(service?.geometry||geometry)==='RADIUS'?'Refresh to check your saved preferred area before trying again.':'Refresh to check your saved preferred route before trying again.'}/>}{service && !editing ? <>{service.geometry==='ROUTE'?<View style={{gap:6}}>{service.route.map((place,index)=><View key={place.placeRef} style={{gap:6}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{minWidth:26,textAlign:'center',padding:4,borderRadius:13,borderWidth:1,borderColor:capacityMapColors.preferred,color:'#0b1d3a'}}>{index+1}</Text><Copy>{place.label}</Copy></View>{index<service.route.length-1&&<Text accessibilityElementsHidden style={{color:capacityMapColors.preferred,paddingLeft:8}}>↔</Text>}</View>)}</View>:<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[service.center,...service.boundary].filter(place=>place.label).map(place=><Text key={place.placeRef} style={{paddingHorizontal:10,paddingVertical:6,borderRadius:14,backgroundColor:'#f2f4f7',color:'#0b1d3a'}}>{place.label}</Text>)}</View>}<Copy message={service.geometry === 'ROUTE' ? 'Preferred route' : 'Preferred area'}/><CoveragePreview kind={service.geometry} places={service.geometry==='ROUTE'?service.route:service.boundary} regular/>{confirmRemove?<><Copy message={service.geometry==='ROUTE'?'Remove preferred route?':'Remove preferred area?'}/><Copy message="Current vehicle availability will stay as published."/><Button secondary message="Cancel" disabled={busy||Boolean(checkpoint)} onPress={()=>setConfirmRemove(false)}/><Button message="Remove" busy={busy} disabled={Boolean(checkpoint)} onPress={()=>{void save(true);}}/></>:<><Button message={service.geometry==='ROUTE'?'Edit preferred route':'Edit preferred area'} onPress={editSaved} disabled={busy||Boolean(checkpoint)} /><Button secondary message={service.geometry==='ROUTE'?'Remove preferred route':'Remove preferred area'} busy={busy} disabled={Boolean(checkpoint)} onPress={()=>setConfirmRemove(true)}/></>}</> : <><Choices value={geometry} options={[{ id: 'ROUTE', label: 'Preferred route' }, { id: 'RADIUS', label: 'Preferred area' }]} onChange={value=>{if(value==='ROUTE'||value==='RADIUS')setGeometry(value);}} disabled={busy||Boolean(checkpoint)} />{geometry === 'ROUTE' ? <Cities items={route} onChange={setRoute} minimum={2} label="Route city" busy={busy||Boolean(checkpoint)} /> : <><PlacePicker label="Area center" value={center} onChange={setCenter} disabled={busy||Boolean(checkpoint)} /><Cities items={boundary} onChange={setBoundary} minimum={3} label="Boundary city" busy={busy||Boolean(checkpoint)} /></>}<CoveragePreview kind={geometry} places={geometry==='ROUTE'?route:boundary} regular/><Button message={geometry==='ROUTE'?'Save preferred route':'Save preferred area'} busy={busy} disabled={Boolean(checkpoint)} onPress={() => { void save(); }} />{service && <Button secondary message="Cancel changes" disabled={busy||Boolean(checkpoint)} onPress={() => { setGeometry(service.geometry); setRoute(service.route.length ? service.route : [emptyPlace(), emptyPlace()]); setBoundary(service.boundary.length ? service.boundary : [emptyPlace(), emptyPlace(), emptyPlace()]); setCenter(service.center); setEditing(false); }} />}</>}</Card>;
}
