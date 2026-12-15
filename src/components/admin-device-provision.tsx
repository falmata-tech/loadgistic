'use client';
import React from 'react';
import {Text,FeedbackText,useTranslation} from './localization';
import {browserRequest} from '@/lib/browser-request';
type Owner={id:string;name:string;kind:'ORGANIZATION'|'PROVIDER_PROFILE'};
export function AdminDeviceProvision({owners,selectedOwnerId,gatewayId,demoGatewayId,demoFixtures,syntheticOnlyLocal,query,providerPage}:{owners:Owner[];selectedOwnerId:string;gatewayId:string;demoGatewayId:string;demoFixtures:Array<{imei:string;label:string;ready:boolean;linked:boolean}>;syntheticOnlyLocal:boolean;query:string;providerPage:number}){
 const {t}=useTranslation(),lock=React.useRef(false),[busy,setBusy]=React.useState(false),[feedback,setFeedback]=React.useState(''),[failed,setFailed]=React.useState(false),[preferredMode,setMode]=React.useState((gatewayId&&!syntheticOnlyLocal?'REAL':'DEMO') as 'REAL'|'DEMO');
 const physicalAvailable=Boolean(gatewayId&&!syntheticOnlyLocal),demoAvailable=Boolean(demoGatewayId),unavailable=!physicalAvailable&&!demoAvailable;
 const mode=preferredMode==='REAL'&&physicalAvailable?'REAL':preferredMode==='DEMO'&&demoAvailable?'DEMO':physicalAvailable?'REAL':'DEMO';
 const [imei,setImei]=React.useState(''),[identifier,setIdentifier]=React.useState('');
 const [needsRead,setNeedsRead]=React.useState(false),checkpoint=React.useRef(false);
 const availableDemo=demoFixtures.filter(fixture=>fixture.ready);
 const owner=owners.find(item=>item.id===selectedOwnerId);
 const params=new URLSearchParams({...(query?{q:query}:{}),page:String(providerPage),owner:selectedOwnerId,...(owner?{kind:owner.kind}:{})});
 const readbackHref=`/admin/devices?${params}`;
 async function save(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(lock.current||checkpoint.current||unavailable||mode==='DEMO'&&!availableDemo.length)return;
  lock.current=true;setBusy(true);setFeedback('');let writeStarted=false;
  try{
   if(!owner)throw Error('Choose an active transport provider.');
   const form=new FormData(event.currentTarget);
   const body={mode,...(owner.kind==='ORGANIZATION'?{ownerOrganizationId:owner.id}:{ownerProviderProfileId:owner.id}),imei:String(form.get('imei')),...(mode==='REAL'?{enrollment:'REGISTER',protocol:'gt06',protocolDeviceId:identifier,model:String(form.get('model')),label:String(form.get('label'))}:{})};
   writeStarted=true;
   const {response,data:value}=await browserRequest<{ok?:unknown;result?:{id?:unknown;revision?:unknown};error?:{code?:string;message?:string}}>('/api/admin/telematics/devices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(!response.ok){
    if([400,413,415,422,429].includes(response.status)||response.status===409&&value?.error?.code!=='GATEWAY_REGISTRATION_PENDING_LINK')writeStarted=false;
    throw Error(value?.error?.message||'Could not confirm this change. Refresh before retrying.');
   }
   if(value?.ok!==true||typeof value.result?.id!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value.result.id)||typeof value.result.revision!=='string'||!Number.isFinite(Date.parse(value.result.revision)))throw Error('Could not confirm this change. Refresh before retrying.');
   // Navigation/readback, never another enrollment, after an acknowledged write.
   checkpoint.current=true;setNeedsRead(true);setFailed(false);setFeedback('GPS device added to the provider’s fleet.');window.location.assign(readbackHref);
  }catch(error){
   if(writeStarted){checkpoint.current=true;setNeedsRead(true);}
   setFailed(true);setFeedback(writeStarted?'Could not confirm this change. Refresh before retrying.':error instanceof Error&&error.name==='Error'?error.message:'Could not confirm this change. Refresh before retrying.');
  }finally{lock.current=false;setBusy(false);}
 }
 return <form onSubmit={save} className="stack" aria-busy={busy||needsRead}><fieldset disabled={busy||needsRead} style={{border:0,padding:0,margin:0,minWidth:0}}><div className="form-grid"><label><Text message="Transport Provider"/><input value={owner?.name||''} readOnly/></label>
  <label><Text message="Tracker type"/><select name="mode" value={mode} disabled={busy||unavailable} onChange={event=>setMode(event.target.value as 'REAL'|'DEMO')}>{physicalAvailable?<option value="REAL">{t('Physical GPS tracker')}</option>:null}{demoAvailable||unavailable?<option value="DEMO">{t('Example GPS device')}</option>:null}</select></label>
  {mode==='REAL'?<><label><Text message="Device name"/><input name="label" minLength={2} maxLength={100} required/></label><label>IMEI<input name="imei" inputMode="numeric" pattern="[0-9]{15}" minLength={15} maxLength={15} required value={imei} onChange={event=>{const next=event.target.value;setImei(next);if(!identifier||identifier===imei)setIdentifier(next);}}/></label>
   <label><Text message="Device protocol"/><select name="protocol" value="gt06" disabled><option value="gt06">GT06</option></select></label><label><Text message="Hardware model"/><input name="model" minLength={2} maxLength={80} required/></label>
   <label><Text message="Tracker identifier"/><input name="protocolDeviceId" pattern="[A-Za-z0-9_-]{5,40}" required value={identifier} onChange={event=>setIdentifier(event.target.value)}/></label></>:<label><Text message="Configured example GPS device"/><select name="imei" required defaultValue="" disabled={!availableDemo.length}><option value="" disabled><Text message="Choose"/></option>{availableDemo.map(fixture=><option key={fixture.imei} value={fixture.imei}>{fixture.label}</option>)}</select></label>}</div></fieldset>
  <p className={mode==='DEMO'?'alert':'meta'}><Text message={mode==='DEMO'?"This example device shows a location only after a simulator reports.":"Loadgistic registers this tracker on the GPS server, then links it to the provider. A location appears only after a verified device report."}/></p>
  {unavailable?<p className="meta" role="status"><Text message="Example GPS setup is unavailable."/></p>:mode==='DEMO'&&!availableDemo.length?<p className="meta"><Text message={demoFixtures.length&&demoFixtures.every(fixture=>fixture.linked)?'All example GPS devices for this provider have already been added.':'No configured example GPS device is ready for this provider.'}/></p>:null}
  {feedback?<p role={failed?'alert':'status'} className={failed?'alert error':'alert success'}><FeedbackText message={feedback} fallback={failed?"Could not confirm this change. Refresh before retrying.":"Your request was completed."}/></p>:null}
  <div>{needsRead?<button type="button" className="button secondary" disabled={busy} onClick={()=>window.location.assign(readbackHref)}><Text message="Refresh"/></button>:<button className="button" disabled={busy||unavailable||!owners.length||mode==='DEMO'&&!availableDemo.length}><Text message={busy?'Saving…':'Add GPS device'}/></button>}</div></form>;
}
