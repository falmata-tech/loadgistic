// Exact whitelist shared by web/native. Updates contain no contact/route/proof data.
const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const stamp=value=>typeof value==='string'&&value.length<=40&&Number.isFinite(Date.parse(value));
export function handoverAlertInput(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||!uuid(value.id)||!stamp(value.approvedAt))throw Error('INVALID_HANDOVER_ALERT');
 return {id:value.id,approvedAt:value.approvedAt};
}
const reminderCopy={
 MISSING_REPORT:'Report capacity for this shared vehicle',
 MISSING_PLAN:'Add a planned route so partners can see this vehicle',
 STALE_SPACE:'Confirm the space left on this route',
 ENDED_PLAN:'This shared route has ended. Update the vehicle’s plans.',
 DIRECTORY_BASE:'Add a base city to appear on the transporter map'
};
export function visibilityReminder(item){return Object.hasOwn(reminderCopy,item.approvalKind);}
export function isTrackingApproval(item){return item.approvalKind==='OWNER'||item.approvalKind==='STAFF';}
export function providerUpdateAction(item){
 if(isTrackingApproval(item))return 'Open Tracking';
 if(item.approvalKind==='DIRECTORY_BASE')return 'Edit profile';
 return item.approvalKind==='CAPACITY'?'Review available space':'Update capacity';
}
export function handoverAlertSnapshot(value){
 if(!value||!Number.isSafeInteger(value.unreadCount)||value.unreadCount<0||!Array.isArray(value.items)||value.items.length>82)throw Error('HANDOVER_ALERT_UNAVAILABLE');
 const ids=new Set();const items=value.items.map(item=>{
  const key=item?.id+':'+(isTrackingApproval(item||{})?'handover':item?.approvalKind);
  if(!item||!uuid(item.id)||!stamp(item.approvedAt)||(!isTrackingApproval(item)&&item.approvalKind!=='CAPACITY'&&!visibilityReminder(item))||typeof item.unread!=='boolean'||ids.has(key))throw Error('HANDOVER_ALERT_UNAVAILABLE');
  ids.add(key);return {id:item.id,approvedAt:item.approvedAt,approvalKind:item.approvalKind,unread:item.unread,...(visibilityReminder(item)&&typeof item.truck==='string'&&item.truck.length<=60?{truck:item.truck}:{})};
 });return {unreadCount:value.unreadCount,items,...(typeof value.reminderEmail==='boolean'?{reminderEmail:value.reminderEmail}:{})};
}
export function handoverAlertCopy(item){if(visibilityReminder(item))return reminderCopy[item.approvalKind];return item.approvalKind==='CAPACITY'?'Review available space after loading':item.approvalKind==='OWNER'?'Unloading approved · Tracking completed':'Team approved unloading · Tracking completed';}
export function handoverAlertHref(item){
 if(!uuid(item.id))throw Error('INVALID_HANDOVER_ALERT');
 if(item.approvalKind==='DIRECTORY_BASE')return '/app/company-page';
 if(visibilityReminder(item))return '/app/capacity-update/'+item.id;
 if(item.approvalKind==='CAPACITY')return '/app/capacity-review/'+item.id;
 return '/app/provider-shipments/'+item.id;
}
export function mobileProviderUpdateHref(item){
 if(!uuid(item.id))throw Error('INVALID_HANDOVER_ALERT');
 if(item.approvalKind==='DIRECTORY_BASE')return '/profile';
 return !isTrackingApproval(item)?'/manage-capacity?vehicleId='+item.id:'/shipment-detail?id='+item.id;
}
export function createHandoverAlertTracker(){
 let initialized=false,watermark=0;const delivered=new Set();
 return {reset(){initialized=false;watermark=0;delivered.clear();},next(snapshot){
  const key=item=>item.approvalKind+':'+item.id+':'+item.approvedAt;
  const changes=snapshot.items.filter(item=>initialized&&item.unread&&(visibilityReminder(item)||Date.parse(item.approvedAt)>watermark)&&!delivered.has(key(item)));
  for(const item of snapshot.items){watermark=Math.max(watermark,Date.parse(item.approvedAt));delivered.add(key(item));if(delivered.size>200)delivered.delete(delivered.values().next().value);}
  initialized=true;return changes;
 }};
}

// A same-window invalidation hint, never permission or a status projection.
export const SHIPMENT_APPROVAL_REFRESH_EVENT='loadgistic-shipment-approval-refresh';
export function shipmentApprovalRefreshMatches(value,actorId,shipmentId){
 return Boolean(value&&typeof value==='object'&&!Array.isArray(value)
  &&Object.keys(value).length===3&&uuid(value.actorId)&&uuid(value.shipmentId)&&stamp(value.approvedAt)
  &&value.actorId===actorId&&value.shipmentId===shipmentId);
}
export function createShipmentApprovalPublisher(actorId,emit){
 const seen=new Set();
 return snapshot=>{
  if(!uuid(actorId))return;
  for(const item of snapshot.items){
   if(!isTrackingApproval(item))continue;
   const key=item.id+':'+item.approvedAt;
   if(seen.has(key))continue;
   seen.add(key);if(seen.size>200)seen.delete(seen.values().next().value);
   emit({actorId,shipmentId:item.id,approvedAt:item.approvedAt});
  }
 };
}
