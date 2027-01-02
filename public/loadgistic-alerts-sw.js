// Notifications only: never intercept requests or cache private app/API responses.
self.addEventListener('notificationclick',event=>{
 event.notification.close();const path=event.notification.data?.href;
 const id='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
 const allowed=typeof path==='string'&&new RegExp('^(?:/\\?view=private&workspace='+id+'|/support(?:\\?view=WAITING|/'+id+')?|/app/support\\?conversation='+id+'|/app/tracking/'+id+'|/tracking-update\\?sessionId='+id+'|/app/provider-shipments|/shipments|/app/home|/account\\?tab=capacity|/(?:app/)?network(?:\\?workspace='+id+')?|/app/company-page|/profile|/app/capacity-update/'+id+'|/app/capacity-review/'+id+'|/manage-capacity\\?vehicleId='+id+'|/app/provider-shipments/'+id+'|/support-chat\\?id='+id+'|/shipment-detail\\?id='+id+')$','i').test(path);
 if(!allowed)return;
 event.waitUntil((async()=>{const destination=new URL(path,self.location.origin).href,windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  // Never redirect another workspace away from a draft or an open task.
  const client=windows.find(item=>item.url===destination);
  if(client)await client.focus();
  else await self.clients.openWindow(destination);
 })());
});
