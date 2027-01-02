// Browser-only adapter. No push subscription, credentials, offline cache or private transcript.
export function safeNotificationPath(value){
 if(typeof value!=='string'||value.length>160)return null;
 const id='[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
 return new RegExp('^(?:/\\?view=private&workspace='+id+'|/support(?:\\?view=WAITING|/'+id+')?|/app/support\\?conversation='+id+'|/app/tracking/'+id+'|/tracking-update\\?sessionId='+id+'|/app/provider-shipments|/shipments|/app/home|/account\\?tab=capacity|/(?:app/)?network(?:\\?workspace='+id+')?|/app/company-page|/profile|/app/capacity-update/'+id+'|/app/capacity-review/'+id+'|/manage-capacity\\?vehicleId='+id+'|/app/provider-shipments/'+id+'|/support-chat\\?id='+id+'|/shipment-detail\\?id='+id+')$','i').test(value)?value:null;
}
export function createBrowserAlertDelivery(identity){
 let enabled=false,disposed=false,registration=null,key='',status='OFF';
 const supported=()=>typeof window!=='undefined'&&window.isSecureContext&&'Notification'in window&&'serviceWorker'in navigator&&!!globalThis.crypto?.subtle;
 const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
 const scopes=new Map();
 const saved=value=>{
  try{
   if(value===undefined)return localStorage.getItem(key)==='1';
   localStorage.setItem(key,value?'1':'0');
   return true;
  }catch{return false;}
 };
 async function worker(){
  registration??=await navigator.serviceWorker.register('/loadgistic-alerts-sw.js',{scope:'/_loadgistic-alerts/'});
  if(!registration.active)await new Promise((resolve,reject)=>{const candidate=registration.installing||registration.waiting;if(!candidate)return reject(Error('WORKER_UNAVAILABLE'));
   const timer=setTimeout(()=>{candidate.removeEventListener('statechange',changed);reject(Error('WORKER_UNAVAILABLE'));},8000);
   const changed=()=>{if(candidate.state==='activated'){clearTimeout(timer);candidate.removeEventListener('statechange',changed);resolve();}};candidate.addEventListener('statechange',changed);changed();});
  return registration;
 }
 async function clear(tag){if(!key)return;try{const current=registration||await navigator.serviceWorker.getRegistration('/_loadgistic-alerts/');for(const item of await current?.getNotifications()||[])if(tag?item.tag===tag:item.tag.startsWith(key+':'))item.close();}catch{/* Permission/worker failure cannot affect chat. */}}
 // Re-read the person's saved choice at every delivery boundary. A different
 // tab may have opted out while this one was waiting on a lock or a worker.
 function currentStatus(){
  if(!supported())return 'UNSUPPORTED';
  if(disposed||!key)return 'OFF';
  if(Notification.permission!=='granted'){
   if(enabled||saved()){saved(false);void clear();}
   enabled=false;
   return status=Notification.permission==='denied'?'DENIED':'OFF';
  }
  if(saved()){enabled=true;return status='ON';}
  if(enabled){enabled=false;void clear();}
  return status=status==='UNAVAILABLE'?'UNAVAILABLE':'OFF';
 }
 return {
  async prepare(){
   if(!supported())return 'UNSUPPORTED';
   key='loadgistic-alert:'+await hash(identity);
   return currentStatus();
  },
  async toggle(){
   if(!supported())return 'UNSUPPORTED';
   if(!key)await this.prepare();
   if(disposed)return 'OFF';
   if(enabled){
    enabled=false;saved(false);await clear();return status='OFF';
   }
   try{
    const permission=await Notification.requestPermission();
    if(permission!=='granted')return status=permission==='denied'?'DENIED':'OFF';
    await worker();
    if(disposed||Notification.permission!=='granted')return currentStatus();
    if(!saved(true))return status='UNAVAILABLE';
    enabled=true;return status='ON';
   }catch{enabled=false;return status='UNAVAILABLE';}
  },
  enabled(){return currentStatus()==='ON';},
  status:currentStatus,
  async reconcile(category,hrefs){
   if(disposed||!['chat','handover','continuity','tasks'].includes(category))return;
   scopes.set(category,new Set(hrefs));
   if(!this.enabled())return;
   try{
    const current=registration||await navigator.serviceWorker.getRegistration('/_loadgistic-alerts/');
    for(const item of await current?.getNotifications()||[]){
     if(item.tag.startsWith(key+':')&&item.data?.category===category&&!scopes.get(category).has(item.data?.href))item.close();
    }
   }catch{/* Stale-delivery cleanup is independent of unread authority. */}
  },
  async deliver({eventKey,body,href}){
   const path=safeNotificationPath(href);
   if(!path||typeof eventKey!=='string'||typeof body!=='string')return false;
   const category=eventKey.startsWith('handover:')?'handover':eventKey.startsWith('continuity:')?'continuity':eventKey.startsWith('tasks:')?'tasks':'chat';
   const allowed=()=>this.enabled()&&(!scopes.has(category)||scopes.get(category).has(path));
   if(!allowed())return false;
   try{const tag=key+':'+await hash(eventKey),claimKey=tag+':sent';
    const send=async()=>{if(!allowed())return false;try{if(localStorage.getItem(claimKey))return false;}catch{/* Notification tags still coalesce without storage. */}
     const current=await worker();if(!allowed())return false;
     await current.showNotification('Loadgistic',{body,tag,data:{href:path,category},silent:true});
     if(!allowed()){await clear(tag);return false;}
     try{localStorage.setItem(claimKey,String(Date.now()));const stale=[];for(let i=0;i<localStorage.length;i++){const name=localStorage.key(i);if(name?.startsWith(key+':')&&name.endsWith(':sent'))stale.push(name);}
      stale.sort((a,b)=>Number(localStorage.getItem(b))-Number(localStorage.getItem(a)));for(const name of stale.slice(200))localStorage.removeItem(name);
     }catch{/* Delivery succeeded; local dedup storage is optional. */}return true;};
    return navigator.locks?await navigator.locks.request(tag,send):await send();
   }catch{return false;}
  },
  async dispose(){disposed=true;enabled=false;await clear();}
 };
}
