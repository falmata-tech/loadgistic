import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as locationSource from '../src/lib/location-source.js';
import * as trackingMap from '../src/lib/tracking-map.js';
import * as contracts from '../src/lib/tracking-sessions/contracts.ts';
import * as client from '../src/lib/tracking-sessions/client.ts';
import * as refresh from '../src/lib/tracking-refresh-policy.js';
import * as sessionStatus from '../src/lib/tracking-sessions/status.ts';
function load(file,imports,scope={}){const compiled=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,exports={};new Function('require','exports',...Object.keys(scope),compiled)(name=>{assert.ok(name in imports,name);return imports[name];},exports,...Object.values(scope));return exports;}
const {trackingMapData}=load('src/components/tracking-map-data.ts',{'@/lib/tracking-map.js':trackingMap});
const node=(type,props)=>({type,props:props||{}}),nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
function render(canViewLocation,source,{status='IN_TRANSIT',events=[],hooks,scope}={}){
 const projected=trackingMapData({tracking_mode:'LOCATION_AND_STATUS',operational_status:'IN_TRANSIT',can_view_location:canViewLocation,current_location:{location_area:'Area',location_lat:9,location_lng:38,location_precision_km:5,updated_at:'2026-10-18T12:00:00Z',location_source:source},events:[]});
 const id='16000000-0000-4000-8000-000000000001',shipmentId='16000000-0000-4000-8000-000000000002';
 const session={id,reference:'Local load',state:'CONNECTED',revision:1,workspaceId:null,shipmentId,route:[{placeRef:'A',label:'A',coordinate:[38,9]},{placeRef:'B',label:'B',coordinate:[39,10]}],cargoSummary:'Local cargo',pickupDate:'',deliveryDate:'',capabilities:{canIssueLink:false,canRevokeLink:false,canAcceptProvider:false},links:[],tracking:{shipmentId,code:'Local reference',status,updatedAt:'',trackingMode:projected.trackingMode,location:projected.location,events}};
 const React=hooks||{useState:value=>[value,()=>{}],useRef:value=>({current:value}),useCallback:fn=>fn,useEffect(){}};
 const {TrackingSessionGuest}=load('src/components/tracking-session-guest.tsx',{'@/components/display-date':{DisplayDate:'DisplayDate'},'react/jsx-runtime':{jsx:node,jsxs:node},react:{__esModule:true,default:React},'./tracking-activity':{useTrackingOpen:()=>({failed:false,retry(){}})},'./tracking-progress-panel':{trackingStatusLabels:{}},'@/lib/tracking-sessions/contracts':contracts,'@/lib/tracking-sessions/client':client,'@/lib/tracking-sessions/status':sessionStatus,'@/lib/tracking-refresh-policy.js':refresh,'@/lib/location-source.js':locationSource,'./tracking-detail-dialog':{TrackingDetailDialog:'Dialog'},'./tracking-location-map':{TrackingLocationMap:'Map'},'./localization':{Text:'Text',useTranslation:()=>({t:value=>value})},'./tracking-record.module.css':{timeline:'timeline'}},scope);
 return nodes(TrackingSessionGuest({initial:{session,expiresAt:new Date(Date.now()+300000).toISOString()},browserGrant:'b'.repeat(64)}));
}
test('a recipient opens dated updates in a focused timeline without restoring the long inline history',()=>{
 const state=[];let position=0;
 const hooks={useState(initial){const index=position++;if(!(index in state))state[index]=initial;return [state[index],value=>{state[index]=value;}];},useRef:value=>({current:value}),useCallback:fn=>fn,useEffect(){}};
 const events=[{id:'event-id',status:'IN_TRANSIT',createdAt:'2026-11-01T12:30:00Z',note:'Shipment departed'}];
 const tree=()=>{position=0;return render(false,'TELEMATICS',{events,hooks});};
 assert.equal(tree().some(item=>item.type==='Dialog'||item.type==='DisplayDate'),false);
 const trigger=tree().find(item=>item.type==='button'&&item.props['aria-haspopup']==='dialog');
 assert.equal(trigger.props.children.props.message,'Status timeline');
 trigger.props.onClick();
 const dialog=tree().find(item=>item.type==='Dialog');
 assert.equal(dialog.props.title,'Status timeline');
 assert.ok(nodes(dialog).some(item=>item.type==='DisplayDate'&&item.props.value===events[0].createdAt));
 assert.ok(nodes(dialog).some(item=>item.type==='p'&&item.props.children===events[0].note));
 dialog.props.onClose();
 assert.equal(tree().some(item=>item.type==='Dialog'||item.type==='DisplayDate'),false);
});
test('route-only recipients see status guidance and no location source despite underlying shipment mode',()=>{
 const tree=render(false,'TELEMATICS'),banner=tree.find(item=>item.props.className==='tracking-mode-banner'),labels=nodes(banner).filter(item=>item.type==='Text').map(item=>item.props.message);
 const current=tree.find(item=>item.props.role==='status');assert.equal(current.props.children.props.message,'En route');
 assert.ok(labels.includes('Status updates'));assert.equal(labels.includes('Location and status updates'),false);assert.equal(labels.includes('GPS device'),false);assert.equal(tree.find(item=>item.type==='Map').props.shipment.location,null);assert.equal(tree.some(item=>['Proof','Sharing','PrivateFile'].includes(item.type)),false);
});
test('location recipients see the actual saved source without obsolete phone foreground claims',()=>{
 for(const [source,label]of [['TELEMATICS','GPS device'],['DEVICE_OBSCURED','Driver’s phone']]){const tree=render(true,source),banner=tree.find(item=>item.props.className==='tracking-mode-banner'),labels=nodes(banner).filter(item=>item.type==='Text').map(item=>item.props.message);assert.ok(labels.includes('Location and status updates'));assert.ok(labels.includes(label));assert.equal(labels.some(value=>/phone locks|visible Tracking screen/.test(value)),false);assert.ok(tree.find(item=>item.type==='Map').props.shipment.location);}
});
test('retired and malformed Tracking provenance cannot become an unlabelled current point',()=>{
 for(const source of ['MANUAL_ADMIN','MANUAL','unknown']){const tree=render(true,source);assert.equal(tree.find(item=>item.type==='Map').props.shipment.location,null);assert.equal(tree.some(item=>item.type==='Text'&&item.props.message==='Manually entered'),false);}
});
test('returning to completed guest Tracking revalidates and clears revoked location without restarting polling',async()=>{
 const state=[],refs=[],effects=[],calls=[];let position=0,refPosition=0,visibility,finishRead;
 const hooks={useState(initial){const index=position++;if(!(index in state))state[index]=initial;return [state[index],value=>{state[index]=value;}];},useRef(initial){const index=refPosition++;return refs[index]??={current:initial};},useCallback:fn=>fn,useEffect:fn=>effects.push(fn)};
 const document={visibilityState:'visible',addEventListener(type,handler){assert.equal(type,'visibilitychange');visibility=handler;},removeEventListener(){}};
 const window={setInterval(){},setTimeout(){assert.fail('completed shipment must not start progress polling');},addEventListener(){},removeEventListener(){}};
 const scope={document,window,fetch:(path,options)=>{calls.push({path,method:options.method||'GET',browserGrant:options.headers[client.trackingBrowserGrantHeader]});return new Promise(resolve=>{finishRead=resolve;});}};
 const tree=()=>{position=refPosition=0;return render(true,'TELEMATICS',{status:'COMPLETED',hooks,scope});};
 assert.ok(tree().find(item=>item.type==='Map').props.shipment.location);
 effects.splice(0).forEach(mount=>mount());
 document.visibilityState='hidden';visibility();assert.equal(calls.length,0);
 document.visibilityState='visible';visibility();
 assert.equal(tree().some(item=>item.type==='Map'),false,'the old projection remains covered while access is checked');
 finishRead({status:403,ok:false});await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(calls,[{path:'/api/tracking/sessions/16000000-0000-4000-8000-000000000001',method:'GET',browserGrant:'b'.repeat(64)}]);
 assert.equal(tree().some(item=>item.type==='Map'),false);
 assert.ok(tree().some(item=>item.type==='Text'&&item.props.message==='This tracking view has closed. If the link no longer works, contact the sender.'));
});
