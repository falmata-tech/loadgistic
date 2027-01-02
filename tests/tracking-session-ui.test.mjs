import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {trackingSessionAccessSchema,trackingSessionViewSchema} from '../src/lib/tracking-sessions/contracts.ts';
import {dispatchOperationLabels} from '../src/lib/business-workspaces/dispatch-groups.ts';
import {formatClockTime,formatWeekdayDate} from '../src/lib/date-calendar.js';
import {trackingLinkToken,trackingAccessCode,trackingBrowserGrantHeader,guestTrackingSession} from '../src/lib/tracking-sessions/client.ts';
const token='a'.repeat(43),id='16000000-0000-4000-8000-000000000001';
const browserGrant='b'.repeat(64);
const session=()=>({id,reference:'Local load',state:'PENDING_PROVIDER',revision:1,workspaceId:null,shipmentId:null,route:[{placeRef:'A',label:'A',coordinate:[38,9]},{placeRef:'B',label:'B',coordinate:[39,10]}],cargoSummary:'Local cargo',pickupDate:'',deliveryDate:'',capabilities:{canIssueLink:false,canRevokeLink:false,canAcceptProvider:false},links:[],tracking:null});
function harness(request,props={linkToken:token},component='TrackingUnlockForm',incoming=[],target=null){
 const slots=[],calls=[],effects=[],history=[];let cursor=0;
 const React={useEffect:effect=>{
  const index=cursor++;
  if(!(index in slots)){slots[index]=true;effects.push(effect);}
 },useId:()=>{const index=cursor++;return slots[index]||(slots[index]='tracking-control-'+index);},createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),useState:initial=>{const index=cursor++;if(!(index in slots))slots[index]=typeof initial==='function'?initial():initial;return[slots[index],value=>slots[index]=typeof value==='function'?value(slots[index]):value];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});}};
 const path=component==='TrackingRequests'?'src/components/connect-tracking.tsx':'src/components/tracking-unlock-form.tsx',parsed=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,exports={};
 const ports={React,Link:'Link',styles:{stage:'entry-stage',shell:'entry-shell',panel:'entry-panel'},window:{history:{replaceState:(_state,_title,url)=>history.push(url)}},KeyRound:'KeyRound',LoaderCircle:'LoaderCircle',TrackingEntryMap:'TrackingEntryMap',TrackingSessionGuest:'TrackingSessionGuest',Text:'Text',useTranslation:()=>({t:value=>value}),trackingSessionAccessSchema,trackingSessionViewSchema,trackingBrowserGrantHeader,trackingLinkToken,trackingAccessCode,guestTrackingSession,browserRequest:async(path,options)=>{calls.push({path,options});return request(path,options);}};
 Object.assign(ports,{Search:'Search',requestStatusMessages:{REQUESTED:'Waiting for this transporter to accept.'},dispatchOperationLabels,formatClockTime,formatWeekdayDate,RefreshCw:'RefreshCw',RouteStops:'RouteStops',PartialLoadWarning:'PartialLoadWarning',useTrackingRequests:()=>({incoming,target,query:''})});
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);return {calls,history,render(){
  cursor=0;
  const tree=exports[component](props);
  for(const effect of effects.splice(0))effect();
  return tree;
 }};
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,check=()=>true)=>nodes(tree).find(node=>node.type===type&&check(node));
const entered=h=>{let tree=h.render();find(tree,'input',node=>node.props.name==='trackingCode').props.onChange({target:{value:'ABCD-EF23'}});return h.render();};
const accepted=()=>({response:{ok:true,headers:new Headers({[trackingBrowserGrantHeader]:browserGrant})},data:{ok:true,data:{session:session(),grant:'private.grant',expiresAt:new Date(Date.now()+300000).toISOString()}}});
test('web entry keeps a neutral map and POST-only form without email or preauthorized load data',()=>{
 const h=harness(async()=>assert.fail('No request before explicit submit')),tree=h.render(),form=find(tree,'form');assert.ok(find(tree,'TrackingEntryMap'));assert.equal(find(tree,'TrackingSessionGuest'),undefined);assert.equal(form.props.method,'post');assert.equal(form.props.action,'/api/tracking/access');assert.equal(find(tree,'input',node=>node.props.type==='email'),undefined);assert.equal(h.calls.length,0);
});
test('both credentials open exactly one read-only load and clearing access removes the typed code',async()=>{
 const h=harness(async()=>accepted());let tree=entered(h);await find(tree,'form').props.onSubmit({preventDefault(){}});tree=h.render();assert.equal(h.calls.length,1);assert.equal(h.calls[0].path,'/api/tracking/access');{const body=JSON.parse(h.calls[0].options.body);assert.match(body.openId,/^[a-f0-9-]{36}$/);assert.deepEqual({...body,openId:undefined},{linkToken:token,code:'ABCDEF23',openId:undefined});}const guest=find(tree,'TrackingSessionGuest');assert.equal(guest.props.initial.session.id,id);assert.equal(find(tree,'form'),undefined);guest.props.onClosed();tree=h.render();assert.equal(find(tree,'input',node=>node.props.name==='trackingCode').props.value,'');
});
test('an absent link never falls back to manual lookup or sends a code',async()=>{
 const h=harness(()=>assert.fail('No request without a shared link'),{linkToken:''});
 const tree=entered(h);
 assert.equal(find(tree,'input',node=>node.props.name==='trackingId'),undefined);
 await find(tree,'form').props.onSubmit({preventDefault(){}});
 assert.equal(h.calls.length,0);assert.equal(h.history.length,0);
 assert.equal(find(h.render(),'TrackingSessionGuest'),undefined);
});
test('invalid or mismatched credentials retain retry without rendering private data or requesting email',async()=>{
 const h=harness(async()=>({response:{ok:false},data:{ok:false,error:{message:'PRIVATE_SENTINEL'}}}));let tree=entered(h);await find(tree,'form').props.onSubmit({preventDefault(){}});tree=h.render();assert.equal(find(tree,'TrackingSessionGuest'),undefined);assert.equal(find(tree,'button').props.disabled,false);assert.ok(find(tree,'p',node=>node.props.role==='alert'));assert.equal(JSON.stringify(tree).includes('PRIVATE_SENTINEL'),false);assert.equal(h.calls.filter(call=>call.path.includes('otp')).length,0);
});
test('double submit is single-flight and malformed manager data cannot become guest access',async()=>{
 let resolve;const h=harness(()=>new Promise(done=>resolve=done)),tree=entered(h),form=find(tree,'form');const first=form.props.onSubmit({preventDefault(){}}),second=form.props.onSubmit({preventDefault(){}});assert.equal(h.calls.length,1);const result=accepted();result.data.data.session.capabilities.canIssueLink=true;resolve(result);await Promise.all([first,second]);assert.equal(find(h.render(),'TrackingSessionGuest'),undefined);
});
test('signed-cookie resume uses only the bound session, expiry and opaque tab identity',()=>{
 const expiresAt=new Date(Date.now()+300000).toISOString(),h=harness(()=>assert.fail('No implicit unlock'),{linkToken:token,resumeSessionId:id,resumeExpiresAt:expiresAt,resumeBrowserGrant:browserGrant}),tree=h.render(),guest=find(tree,'TrackingSessionGuest');assert.equal(guest.props.sessionId,id);assert.equal(guest.props.expiresAt,expiresAt);assert.equal(guest.props.browserGrant,browserGrant);assert.equal(h.calls.length,0);assert.equal(find(tree,'input'),undefined);
});

test('provider inbox accepts a selected request without collecting guest viewing credentials',()=>{
 const ui=readFileSync('src/components/connect-tracking.tsx','utf8');
 assert.match(ui,/w\.accept\(row,/);
 assert.match(ui,/Accept tracking request/);
 assert.doesNotMatch(ui,/trackingLinkToken|trackingAccessCode|api\/tracking\/access/);
});

test('local pending work shows one city and date with distinct EAT pickup and delivery windows, without disclosing stops',()=>{
 const date='2027-01-21',city='Addis Ababa, Ethiopia';
 const row={id,broker:'Kora',reference:'R-7',vehicle:'VEH-01',cargo:'Coffee',dispatchOperation:'LOCAL',
  route:[{label:city,pin:{label:'PRIVATE GATE'}},{label:city,instructions:'PRIVATE PHONE'}],
  pickupDate:date,deliveryDate:date,pickupWindow:{start:'00:15',end:'00:45'},deliveryWindow:{start:'12:00',end:'14:30'}};
 const h=harness(()=>assert.fail('No action before acceptance'),{},'TrackingRequests',[row]);
 const tree=h.render(),html=JSON.stringify(tree);
 assert.deepEqual(find(tree,'RouteStops').props.labels,[city]);
 assert.equal(html.includes('PRIVATE'),false);
 assert.equal(html.split(formatWeekdayDate(date)).length,2);
 assert.match(html,/Local delivery/);
 assert.equal(find(tree,'PartialLoadWarning').props.reporter,true);
 const schedule=nodes(find(tree,'dl')).filter(node=>node.type==='div');
 assert.deepEqual(schedule.map(node=>[find(node,'Text').props.message,find(node,'span').props.children.join('')]),
  [['Pickup','12:15 AM – 12:45 AM EAT'],['Delivery','12:00 PM – 2:30 PM EAT']]);
 assert.equal(h.calls.length,0);
});

test('pending work preserves return cities, distinct dates and missing windows without inventing a schedule or dispatch type',()=>{
 const route=['A','B','A'].map(label=>({label}));
 const row={id,route,pickupDate:'2027-01-21',deliveryDate:'2027-01-22',deliveryWindow:{start:'09:00',end:'10:00'}};
 const tree=harness(()=>assert.fail(),{},'TrackingRequests',[row,{id:'old',route,deliveryDate:null,pickupDate:null}]).render();
 const [scheduled,older]=nodes(tree).filter(node=>node.type==='article');
 assert.deepEqual(find(scheduled,'RouteStops').props.labels,['A','B','A']);
 const schedule=nodes(find(scheduled,'dl')).filter(node=>node.type==='dd');
 assert.deepEqual(schedule.map(day=>nodes(day).filter(node=>node.type==='span').map(node=>node.props.children.join(''))),
  [[formatWeekdayDate(row.pickupDate)],[formatWeekdayDate(row.deliveryDate),'9:00 AM – 10:00 AM EAT']]);
 assert.equal(find(older,'dl'),undefined);
 assert.equal(find(tree,'b'),undefined);
});

test('retrying an uncertain guest unlock keeps one opening ID, while another completed entry gets a new one',async()=>{
 let attempts=0;const h=harness(async()=>{if(attempts++===0)throw Error('network response lost');return accepted();});let tree=entered(h);await find(tree,'form').props.onSubmit({preventDefault(){}});tree=h.render();await find(tree,'form').props.onSubmit({preventDefault(){}});
 const first=JSON.parse(h.calls[0].options.body),retry=JSON.parse(h.calls[1].options.body);assert.equal(first.openId,retry.openId);
 find(h.render(),'TrackingSessionGuest').props.onClosed();tree=entered(h);await find(tree,'form').props.onSubmit({preventDefault(){}});assert.notEqual(JSON.parse(h.calls[2].options.body).openId,first.openId);
});

test('a temporary assignment restriction preserves decline or withdrawal without suggesting the request can be accepted',()=>{
 const row={id,acceptancePaused:true,broker:'Freight office',vehicle:'VEH-02',reference:'R-8',cargo:'Tea',
  route:[{label:'Addis Ababa'},{label:'Adama'}]};
 for(const proposed of [undefined,{agreementText:'Consent',reportingWindowMinutes:30}]){
  const tree=harness(()=>assert.fail(),{},'TrackingRequests',[{...row,continuityTerms:{proposed}}]).render();
  const html=JSON.stringify(tree);
  assert.match(html,/Check the shipment with your partner/);
  assert.match(html,/Decline tracking request/);
  assert.doesNotMatch(html,/Accept tracking request|Agree and accept|Proposed GPS|Consent|checkbox/);
 }
 const target={status:'REQUESTED',selected:'VEH-02',items:[],acceptancePaused:true};
 const desk=JSON.stringify(harness(()=>assert.fail(),{sessionId:id},'TrackingRequests',[],target).render());
 assert.match(desk,/Check the shipment with your partner/);
 assert.match(desk,/Withdraw tracking request/);
 assert.doesNotMatch(desk,/Waiting for this transporter/);
});
