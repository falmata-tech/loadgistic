import type {BrowserAlertDelivery} from './browser-alert-delivery.js';

type Client='web'|'expo-web';
type Kind='SHIFT_REQUEST'|'SHIFT_ISSUE'|'VEHICLE_OFFER'|'SHIFT_REVIEW'|'PARTNER_REQUEST'|'SHIPMENT_REQUEST'|'PHOTO_REQUEST';
type Task={kind:Kind;id:string;workspaceId:string|null;updatedAt:string};
type Scope={actorId:string;workspaceId:string|null};
type TaskFeed=Scope&{items:Task[]};
type Delivery=Pick<BrowserAlertDelivery,'reconcile'|'deliver'>;
type Subscription=Scope&{
 client:Client;
 request:()=>Promise<unknown>;
 update:(state:{items:Task[];paused:boolean})=>void;
 delivery:()=>Delivery|null;
 translate:(key:string)=>string;
};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const labels={
 SHIFT_REQUEST:['New shift','Fleet shifts'],
 SHIFT_ISSUE:['Issue reported','Fleet shifts'],
 VEHICLE_OFFER:['Vehicle agreement','Manage partners'],
 SHIFT_REVIEW:['Tracking interruption','Manage partners'],
 PARTNER_REQUEST:['Incoming request','Manage partners'],
 SHIPMENT_REQUEST:['Tracking requests','Open Tracking'],
 PHOTO_REQUEST:['New photo requested','Current trip photo'],
} as const;
export type WorkspaceAlert=Task;

// Fail closed if a tab has an older session or selected team. Never display
// an API-supplied destination, contact detail, location or message.
export function workspaceAlertSnapshot(input:unknown,scope:Scope):Task[]{
 const feed=input as TaskFeed;
 if(!feed||feed.actorId!==scope.actorId||feed.workspaceId!==scope.workspaceId||
    !uuid.test(scope.actorId)||scope.workspaceId!==null&&!uuid.test(scope.workspaceId)||
    !Array.isArray(feed.items)||feed.items.length>6)throw Error('INVALID_TASK_ALERTS');
 const seen=new Set<Kind>();
 return feed.items.map(item=>{
  if(!item||typeof item.kind!=='string'||!Object.hasOwn(labels,item.kind)||seen.has(item.kind)||
     typeof item.id!=='string'||!uuid.test(item.id)||item.workspaceId!==scope.workspaceId||
     scope.workspaceId===null&&item.kind==='SHIFT_ISSUE'||
     scope.workspaceId!==null&&!['SHIFT_ISSUE','PARTNER_REQUEST','VEHICLE_OFFER','SHIFT_REVIEW'].includes(item.kind)||typeof item.updatedAt!=='string'||
     !/^\d{4}-\d{2}-\d{2}T/.test(item.updatedAt)||!Number.isFinite(Date.parse(item.updatedAt)))throw Error('INVALID_TASK_ALERTS');
  seen.add(item.kind);
  return {kind:item.kind,id:item.id,workspaceId:item.workspaceId,updatedAt:item.updatedAt};
 });
}

export function workspaceAlertLabels(item:Task){return labels[item.kind];}
export function workspaceAlertHref(item:Task,client:Client){
 const web=client==='web';
 switch(item.kind){
  case 'SHIFT_ISSUE':return '/?view=private&workspace='+item.workspaceId;
  case 'SHIFT_REQUEST':
  case 'PHOTO_REQUEST':return web?'/app/home':'/account?tab=capacity';
  case 'SHIPMENT_REQUEST':return web?'/app/provider-shipments':'/shipments';
  case 'VEHICLE_OFFER':
  case 'SHIFT_REVIEW':
  case 'PARTNER_REQUEST':return (web?'/app/network':'/network')+(item.workspaceId?'?workspace='+item.workspaceId:'');
 }
}

// Piggyback on the active refresh loop. This slower endpoint is independent
// of Support, so its failure cannot pause chat, approvals or interruption alerts.
export function createWorkspaceAlerts(scope:Subscription){
 let busy=false,disposed=false,ready=false,retriedTimeout=false,nextRead=0;
 const last=new Map<Kind,number>(),seen=new Set<string>();
 return {
  dispose(){disposed=true;},
  async poll(visible:boolean){
   if(disposed||!visible||busy||Date.now()<nextRead)return;
   busy=true;nextRead=Date.now()+60_000;
   try{
    const data=await scope.request();
    if(disposed)return;
    const items=workspaceAlertSnapshot(data,scope);
    scope.update({items,paused:false});
    const delivery=scope.delivery();
    void delivery?.reconcile('tasks',items.map(item=>workspaceAlertHref(item,scope.client)));
    for(const item of items){
     const time=Date.parse(item.updatedAt),latest=last.get(item.kind)??0;
     last.set(item.kind,Math.max(latest,time));
     const id=item.kind+':'+item.id+(item.kind==='SHIFT_ISSUE'?':'+item.updatedAt:'');
     if(seen.has(id))continue;
     seen.add(id);if(seen.size>200)seen.delete(seen.values().next().value!);
     if(!ready||time<latest)continue;
     const [headline,action]=workspaceAlertLabels(item);
     void delivery?.deliver({
      eventKey:'tasks:'+id,
      body:scope.translate(headline)+' · '+scope.translate(action),
      href:workspaceAlertHref(item,scope.client),
     });
    }
    ready=true;retriedTimeout=false;
   }catch(error){
    if(disposed)return;
    // A slow first read can time out on a weak connection. Allow one early
    // foreground retry. Denials, rate limits and invalid responses wait as usual.
    if(!retriedTimeout&&error instanceof Error&&(error.message==='REQUEST_TIMEOUT'||
       'code' in error&&error.code==='REQUEST_TIMEOUT')){
     retriedTimeout=true;nextRead=Date.now()+5000;
    }
    ready=false;scope.update({items:[],paused:true});
    void scope.delivery()?.reconcile('tasks',[]);
   }finally{busy=false;}
  }
 };
}
