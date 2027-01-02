const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Exact shared native/preview transport boundary, not data authority. */
export function trackingSessionApiPathAllowed(value,method){
 if(typeof value!=='string'||value.length>2048||/[\u0000-\u0020\u007f\\#%]/.test(value)||!value.startsWith('/api/tracking/'))return false;
 const [path,query,extra]=value.split('?');if(extra!==undefined)return false;
 const params=new URLSearchParams(query||'');if(new Set(params.keys()).size!==params.size)return false;
 const allowed=(methods)=>method===undefined||methods.includes(method);
 if(path==='/api/tracking/phone-consent')return params.size===1&&uuid.test(params.get('vehicleId')||'')&&allowed(['GET','POST']);
 if(path==='/api/tracking/handovers')return query===undefined&&allowed(['POST']);
 if(path==='/api/tracking/manifests'){
  if(query===undefined)return allowed(['POST']);
  if(!allowed(['GET']))return false;
  if(params.has('shipmentId'))return params.size===1&&uuid.test(params.get('shipmentId'));
  return uuid.test(params.get('workspaceId')||'')&&[...params].every(([key,v])=>
   key==='workspaceId'||(key==='page'||key==='candidatePage')&&/^[1-9]\d{0,3}$/.test(v));
 }
 if(path==='/api/tracking/dispatch-access')return query===undefined?allowed(['POST']):
  params.size===1&&uuid.test(params.get('workspaceId')||'')&&allowed(['GET']);
 if(path==='/api/tracking/stops'){
  if(query===undefined)return allowed(['DELETE']);
  if(!allowed(['GET'])||![...params.values()].every(v=>uuid.test(v)))return false;
  if(params.size===1)return params.has('workspaceId')||params.has('shipmentId');
  return params.size===2&&params.has('workspaceId')&&params.has('sessionId');
 }
 if(path==='/api/tracking/customer-access')return query===undefined?allowed(['POST']):
  params.size===1&&[...params].every(([key,v])=>['sessionId','shipmentId'].includes(key)&&uuid.test(v))&&allowed(['GET']);
 if(path==='/api/tracking/activity')return query===undefined?allowed(['POST']):params.has('sessionId')!==params.has('shipmentId')&&[...params].every(([key,v])=>['sessionId','shipmentId','cursor'].includes(key)&&uuid.test(v))&&allowed(['GET']);
 if(path==='/api/tracking/shipment-proof/capture')return query===undefined&&allowed(['POST']);
 if(path==='/api/tracking/terms-availability')return !query&&allowed(['GET']);
 if(path==='/api/tracking/requests')return (!params.size||params.size===1&&params.get('terms')==='1')&&allowed(['POST']);
 if(path==='/api/tracking/access')return params.size===0&&allowed(['POST','DELETE']);
 if(path==='/api/tracking/sessions')return [...params].every(([key,v])=>key==='workspaceId'?uuid.test(v):key==='page'&&/^[1-9]\d{0,3}$/.test(v))&&allowed(params.size?['GET']:['GET','POST']);
 if(['/api/tracking/sessions/from-shipment','/api/tracking/sessions/partner','/api/tracking/sessions/search'].includes(path))return !params.size&&allowed(['POST']);
 const match=path.match(/^\/api\/tracking\/sessions\/([^/]+)(?:\/(links|connect|approve|review|sharing|continuity|proof\/[^/]+))?$/);if(!match||!uuid.test(match[1]))return false;
 if(!match[2])return [...params].every(([key,v])=>key==='workspaceId'?uuid.test(v):key==='terms'?v==='1'||v==='2':
  key==='dispatch'?v==='1'&&params.get('terms')==='2'&&params.get('view')==='manager':
  ['proofCapture','activity','directLinks','teamLinks'].includes(key)?v==='1'&&params.get('view')==='manager':key==='view'&&v==='manager')&&allowed(['GET']);
 if(match[2]==='continuity')return query===undefined?allowed(['GET','POST']):query==='v=2'&&allowed(['GET']);
 if(match[2]==='sharing')return !params.size&&allowed(['GET','POST']);
 if(match[2].startsWith('proof/'))return uuid.test(match[2].slice(6))&&[...params].every(([key,v])=>key==='format'&&v==='base64')&&allowed(['GET']);
 if(match[2]==='links')return [...params].every(([key,v])=>['workspaceId','linkId'].includes(key)&&uuid.test(v))&&allowed(params.has('linkId')?['DELETE']:['POST']);
 return !params.size&&allowed(['POST']);
}
