import {formatDeviceDate} from '../src/localization/device-date.ts';
import {trackingLocationCopy} from '../src/localization/location-copy.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as contracts from '../../../src/lib/tracking-sessions/contracts.ts';
import {trackingLinkToken} from '../../../src/lib/tracking-sessions/client.ts';
import * as agreementDraft from '../../../src/lib/tracking-sessions/agreement-draft.ts';
import * as refreshPolicy from '../../../src/lib/tracking-refresh-policy.js';
import {ApiError} from '../src/api/response.ts';
const id='16000000-0000-4000-8000-000000000001',shipmentId='16000000-0000-4000-8000-000000000002',linkId='16000000-0000-4000-8000-000000000003';
const view=()=>({id,reference:'Saved load',state:'CONNECTED',revision:0,workspaceId:null,shipmentId,route:[{placeRef:'A',label:'A',coordinate:[38,9]},{placeRef:'B',label:'B',coordinate:[39,10]}],cargoSummary:'Saved cargo',pickupDate:'',deliveryDate:'',capabilities:{canIssueLink:true,canRevokeLink:true,canAcceptProvider:false,canReview:true,canManageTeam:false},links:[],tracking:{shipmentId,code:'Reference',status:'IN_TRANSIT',updatedAt:'2027-01-15T08:00:00Z',trackingMode:'STATUS_ONLY',location:null,events:[]}});
const issue={link:{id:linkId,url:`https://loadgistic.com/track/${'a'.repeat(43)}`,code:'ABCD-EF23',expiresAt:'2027-01-22T08:00:00Z',allowLocation:false}},reply=data=>({ok:true,data});
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const settle=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
function screen(){
 let cursor=0,slots=[],queued=[],props={sessionId:id};const calls=[],timers=[],listeners=new Set(),port={request:async(path,body)=>reply(body?issue:view())};
 const account={session:{user:{id:'local-user'}},request:async(path,body,options)=>{calls.push({path,body,options});return port.request(path,body,options);}};
 const hooks={useState:initial=>{const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>slots[index]=typeof value==='function'?value(slots[index]):value];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useCallback:(callback,deps)=>{const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i])))slots[index]={deps,callback};return slots[index].callback;},useEffect:(fn,deps)=>{const index=cursor++,old=slots[index];if(!old||deps.some((value,i)=>!Object.is(value,old.deps[i]))){slots[index]={deps};queued.push(()=>{old?.cleanup?.();slots[index].cleanup=fn();});}}};
 const React={...hooks,createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}})},AppState={currentState:'active',addEventListener:(_,fn)=>{listeners.add(fn);return {remove:()=>listeners.delete(fn)};}};
 const hosts=Object.fromEntries(['TrackingAgreementDetails','TrackingAgreementFields','TrackingContinuityStatus','TrackingRequests','PartialLoadWarning','Text','View','Button','Card','Copy','ErrorText','Field','LoadingSpinner','Title','Choices','PrivateFile','TrackingMap','Switch','TrackingTeamAccess','PlacePicker','DatePicker'].map(name=>[name,name]));
 const t=(text,values={})=>text.replace(/\{(\w+)\}/g,(_,key)=>String(values[key]));
 const ports={React,formatDeviceDate,trackingLocationCopy,...hooks,...hosts,...contracts,...agreementDraft,...refreshPolicy,AppState,Share:{share:async()=>{}},trackingLinkToken,ApiError,palette:{ink:'#123'},emptyPlace:{},__DEV__:false,statusLabel:value=>value,useAccount:()=>account,useLanguage:()=>({t,locale:'en'}),useFocusEffect:fn=>hooks.useEffect(fn,[fn]),trackingData:(raw,schema)=>{assert.equal(raw.ok,true);return schema.parse(raw.data);},setInterval:(fn,delay)=>{const timer={fn,delay,cleared:false};timers.push(timer);return timer;},clearInterval:timer=>{timer.cleared=true;}};
 const compile=(path)=>{const input=readFileSync(new URL(path,import.meta.url),'utf8'),parsed=ts.createSourceFile(path,input,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,exports={};new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);return exports;};
 Object.assign(ports,compile('../src/hooks/account-query.ts'));Object.assign(ports,compile('../src/hooks/foreground-refresh.ts'));const component=compile('../src/components/tracking-session-manager.tsx');
 return {calls,port,timers,render(next=props){props=next;cursor=0;const wrapper=component.TrackingSessionManager(props),tree=wrapper.type(wrapper.props);queued.splice(0).forEach(fn=>fn());return tree;},background(){AppState.currentState='background';for(const listener of listeners)listener('background');},unmount(){for(const slot of slots)slot?.cleanup?.();}};
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,message)=>nodes(tree).find(node=>node.type===type&&(!message||node.props.message===message));
const secret=tree=>nodes(tree).some(node=>node.type==='Text'&&node.props.children.includes(issue.link.code));
async function ready(h){h.render();await settle();return h.render();}
test('native held/failed readback preserves map, drafts and once-shown credentials, then clears on authoritative denial',async()=>{
 const h=screen();let tree=await ready(h);find(tree,'Field','Comment (optional)').props.onChangeText('Unsaved draft');const held=deferred();h.port.request=async(path,body)=>body?reply(issue):held.promise;find(tree,'Button','Create Tracking link').props.onPress();await settle();tree=h.render();assert.ok(find(tree,'TrackingMap'));assert.ok(secret(tree));held.reject(new ApiError(503,'UNAVAILABLE','Please try again.'));await settle();tree=h.render();assert.ok(find(tree,'TrackingMap'));assert.ok(secret(tree));assert.equal(find(tree,'Field','Comment (optional)').props.value,'Unsaved draft');assert.equal(find(tree,'Button','Create Tracking link').props.disabled,true);
 h.port.request=async()=>reply(view());find(tree,'Button','Refresh Tracking').props.onPress();await settle();tree=h.render();assert.ok(secret(tree));assert.equal(find(tree,'Button','Create Tracking link').props.disabled,false);assert.equal(h.calls.filter(call=>call.body).length,1);
 h.port.request=async()=>{throw new ApiError(410,'EXPIRED','Unavailable');};find(tree,'Button','Refresh Tracking').props.onPress();await settle();tree=h.render();assert.equal(find(tree,'TrackingMap'),undefined);assert.equal(secret(tree),false);h.unmount();
});
test('native minute refresh keeps credentials and draft, and backgrounding clears the displayed secret',async()=>{
 const h=screen();let tree=await ready(h);find(tree,'Field','Comment (optional)').props.onChangeText('Draft');find(tree,'Button','Create Tracking link').props.onPress();await settle();tree=h.render();assert.ok(secret(tree));const timer=h.timers.find(timer=>!timer.cleared);assert.equal(timer.delay,60000);const before=h.calls.length;await timer.fn();await settle();tree=h.render();assert.equal(h.calls.length,before+1);assert.ok(secret(tree));assert.equal(find(tree,'Field','Comment (optional)').props.value,'Draft');assert.equal(h.calls.filter(call=>call.body).length,1);h.background();tree=h.render();assert.equal(secret(tree),false);h.unmount();
});
test('native review uses current capability and exact normal body, then displays the saved review',async()=>{
 const h=screen();let tree=await ready(h);assert.equal(find(tree,'TrackingTeamAccess'),undefined);find(tree,'Field','Comment (optional)').props.onChangeText(' Helpful ');find(tree,'Switch',undefined).props.onValueChange(false);const switches=nodes(tree).filter(node=>node.type==='Switch');switches.at(-1).props.onValueChange(true);tree=h.render();let saved=view();h.port.request=async(path,body)=>{if(body){assert.equal(path,`/api/tracking/sessions/${id}/review`);assert.deepEqual(body,{rating:5,note:'Helpful',termsAccepted:true});saved={...saved,capabilities:{...saved.capabilities,canReview:false},tracking:{...saved.tracking,review:{rating:5,note:'Helpful'}}};return reply({});}return reply(saved);};find(tree,'Button','Publish review').props.onPress();await settle();tree=h.render();assert.ok(find(tree,'Title','Your review'));assert.equal(find(tree,'Button','Publish review'),undefined);h.unmount();
});

test('the signed-in Tracking manager shows place, shipment radius, GPS source and freshness only with location sharing',async()=>{
 const h=screen(),data=view(),reported={coordinate:[38,9],radiusKm:5,label:'Bahir Dar, Ethiopia',source:'GPS',updatedAt:'2027-01-15T08:00:00Z'};
 data.tracking={...data.tracking,trackingMode:'LOCATION_AND_STATUS',location:reported};h.port.request=async()=>reply(data);
 let tree=await ready(h);
 assert.equal(find(tree,'TrackingMap').props.location.radius,5);
 const copy=()=>nodes(tree).filter(node=>node.type==='Text'||node.type==='Copy').map(node=>String(node.props.children));
 assert.ok(copy().includes('Around Bahir Dar, Ethiopia · Within 5 km of the map pin'));
 assert.ok(copy().some(text=>text.startsWith('Approximate location · GPS device · Location updated ')));
 data.tracking={...data.tracking,trackingMode:'STATUS_ONLY',location:null};
 find(tree,'Button','Refresh Tracking').props.onPress();await settle();tree=h.render();
 assert.equal(find(tree,'TrackingMap').props.location,null);
 assert.ok(!copy().some(text=>/Bahir Dar|5 km of the map pin|GPS device/.test(text)));
 h.unmount();
});
