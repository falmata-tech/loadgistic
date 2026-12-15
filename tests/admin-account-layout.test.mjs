import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as navigation from '../src/lib/admin-account-navigation.js';
import * as transporterKind from '../src/lib/transporter-kind.js';
import {supportConversationReturnPath} from '../src/lib/team-navigation.js';
const uid='10000000-0000-4000-8000-000000000001',providerId='20000000-0000-4000-8000-000000000002',childId='30000000-0000-4000-8000-000000000003';
const node=(type,props)=>({type,props:props||{}}),all=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(all):[value,...all(value.props?.children)];
function render(props){
 const code=ts.transpileModule(readFileSync('src/components/admin-account-overview.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const ports={'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'},'@/components/display-date':{DisplayDate:'Date'},'next/link':{default:'Link'},'lucide-react':new Proxy({},{get:(_o,key)=>key}),'@/lib/admin-account-navigation.js':navigation,'./localization':{Text:'Text',Localized:'Localized'},'./page-header':{PageHeader:'Header'},'./status-pill':{StatusPill:'Status'},'./workspace-task-dialog':{WorkspaceTaskDialog:'Editor'},'./pagination':{Pagination:'Pagination'},'./admin-account-overview.module.css':{default:new Proxy({},{get:(_o,key)=>key})}};
 ports['@/lib/transporter-kind.js']=transporterKind;
 const exports={};new Function('require','exports',code)(key=>{assert.ok(key in ports,key);return ports[key];},exports);return exports.AdminAccountOverviewView({data:fixture(),actions:node('SuspendAction',{}),usernames:{[uid]:'example-provider'},...props});
}
const section=(items=[],extra={})=>({permitted:true,items,total:items.length,page:1,pageCount:1,...extra});
function fixture(){return{account:{id:uid,name:'Provider owner',email:'private@example.test',phone:'Synthetic phone',role:'TRANSPORTER',active:true,created_at:'2026-12-01'},providers:[{id:providerId,key:'ORGANIZATION:'+providerId,kind:'ORGANIZATION',name:'Example fleet',city:'Adama',handle:'example-fleet',relationship:'OWNER',isTransportProvider:true,truckCount:12,trackingCount:14}],driver:null,actorIsAdmin:true,
 fleet:section([{id:childId,make:'FLEET_ROW',model:'Box',platform_number:'LG-VEH-1',active:true,publication_status:'LIVE'}],{total:12,page:2,pageCount:3}),tracking:section([{id:childId,cargo_summary:'TRACKING_ROW',code:'LGT-1',origin:'A',destination:'B',operational_status:'IN_TRANSIT'}],{page:3,total:14,pageCount:3}),documents:section([{id:childId,document_name:'DOCUMENT_ROW',subject_type:'DRIVER',submitted_at:'2026-12-01',status:'PENDING'}],{page:2,total:9,pageCount:2}),support:section([{id:childId,category:'ACCOUNT',status:'OPEN',updated_at:'2026-12-01'}],{page:2,total:8,pageCount:2}),devices:section([{id:childId,label:'DEVICE_ROW',protocol:'gt06',active:true}],{page:2,total:7,pageCount:2}),businessAccounts:section([{id:childId,name:'BUSINESS_ROW',handle:'business-example',kind:'BROKER',active:true,memberRole:'OWNER',memberActive:true}])};}
function fixtureData(){const data=fixture();data.selectedProvider=data.providers[0];return data;}
const text=tree=>JSON.stringify(tree);
const links=tree=>all(tree).filter(n=>n.type==='Link');
test('account overview offers work areas without expanding unrelated record collections',()=>{
 const tree=render({data:fixtureData()});assert.ok(all(tree).some(n=>n.type==='SuspendAction'));
 for(const sentinel of ['FLEET_ROW','DEVICE_ROW','TRACKING_ROW','DOCUMENT_ROW','BUSINESS_ROW'])assert.equal(text(tree).includes(sentinel),false);
 assert.equal(all(tree).some(n=>n.type==='Pagination'),false);
 for(const task of ['fleet','tracking','documents','support','businesses'])assert.ok(links(tree).some(n=>new URL(n.props.href,'https://local.invalid').searchParams.get('task')===task));
});
for(const [task,present,absent]of [['fleet',['FLEET_ROW','DEVICE_ROW'],['TRACKING_ROW','DOCUMENT_ROW','BUSINESS_ROW']],['tracking',['TRACKING_ROW'],['FLEET_ROW','DOCUMENT_ROW','BUSINESS_ROW']],['documents',['DOCUMENT_ROW'],['FLEET_ROW','TRACKING_ROW','BUSINESS_ROW']],['businesses',['BUSINESS_ROW'],['FLEET_ROW','TRACKING_ROW','DOCUMENT_ROW']]])test(task+' renders only its related collection and keeps every page scope',()=>{
 const tree=render({data:fixtureData(),task});for(const sentinel of present)assert.ok(text(tree).includes(sentinel));for(const sentinel of absent)assert.equal(text(tree).includes(sentinel),false);
 const pages=all(tree).filter(n=>n.type==='Pagination');assert.ok(pages.length);for(const p of pages){assert.equal(p.props.query.task,task);assert.equal(p.props.query.provider,'ORGANIZATION:'+providerId);assert.equal(p.props.query.truckPage,'2');assert.equal(p.props.query.trackingPage,'3');assert.equal(p.props.query.documentPage,'2');assert.equal(p.props.query.supportPage,'2');assert.equal(p.props.query.devicePage,'2');}
});
test('child vehicle, Tracking and Support returns retain focused task, canonical account and searched inventory',()=>{
 const backHref='/admin/operations?view=USERS&q=Owner&page=2';
 for(const task of ['fleet','tracking','support']){
  const tree=render({data:fixtureData(),task,backHref}),child=links(tree).find(n=>String(n.props.href).includes('returnTo=')&&!String(n.props.href).startsWith('/admin/operations/users/'));
  assert.ok(child);const path=new URL(child.props.href,'https://local.invalid'),context=path.searchParams.get('returnTo'),account=new URL(context,'https://local.invalid');
  assert.equal(account.pathname,'/admin/operations/users/@example-provider');assert.equal(account.searchParams.get('task'),task);assert.equal(account.searchParams.get('provider'),'ORGANIZATION:'+providerId);assert.equal(account.searchParams.get('returnTo'),backHref);
  assert.equal(navigation.adminAccountReturnPath(context),context);if(task==='support')assert.equal(supportConversationReturnPath(context,'ADMIN'),context);else assert.ok(navigation.adminOperationReturnPath(child.props.href));
 }
});
test('restricted staff cannot reveal records through a direct task URL or stale buffered counts',()=>{
 const data=fixtureData();data.actorIsAdmin=false;for(const key of ['fleet','tracking','documents','support','devices'])data[key].permitted=false;
 for(const task of ['fleet','tracking','documents','support']){const tree=render({data,task});for(const sentinel of ['FLEET_ROW','DEVICE_ROW','TRACKING_ROW','DOCUMENT_ROW'])assert.equal(text(tree).includes(sentinel),false);assert.equal(all(tree).some(n=>n.type==='Pagination'),false);assert.ok(all(tree).some(n=>n.type==='Text'&&n.props.message==='This selection is no longer available in this workspace.'));}
});
test('business membership identity is shown only in its job without inventing an admin personal username',()=>{
 const data=fixtureData();data.account.role='CUSTOMER';data.providers=[];data.selectedProvider=null;const tree=render({data,task:'businesses'});assert.ok(text(tree).includes('@'));assert.ok(text(tree).includes('business-example'));assert.equal(text(tree).includes('@example-provider'),false);assert.ok(all(tree).some(n=>n.type==='Pagination'&&n.props.path.endsWith(uid)));
});
test('account return parser accepts only exact task and one bounded Users inventory parent',()=>{
 const path='/admin/operations/users/@example-provider';for(const task of ['fleet','tracking','documents','support','businesses'])assert.equal(navigation.adminAccountReturnPath(path+'?task='+task),path+'?task='+task);
 for(const query of ['task=other','task=fleet&task=support','task=overview','task=FLEET','returnTo='+encodeURIComponent('/admin/operations?view=TRUCKS'),'returnTo='+encodeURIComponent('/admin/operations/users/'+uid),'returnTo='+encodeURIComponent('https://outside.invalid/admin/operations?view=USERS')])assert.equal(navigation.adminAccountReturnPath(path+'?'+query),null);
});

test('business-owner work is reachable without a misleading provider shipment count',()=>{
 const data=fixtureData();data.account.role='CUSTOMER';data.providers=[];data.selectedProvider=null;data.tracking=section([]);const work=node('BusinessWork',{});
 const overview=render({data,businessWork:work}),trackingLink=links(overview).find(n=>new URL(n.props.href,'https://local.invalid').searchParams.get('task')==='tracking');assert.ok(trackingLink);assert.equal(all(trackingLink).some(n=>n.type==='small'),false);
 const tracking=render({data,businessWork:work,task:'tracking'});assert.ok(all(tracking).some(n=>n.type==='BusinessWork'));assert.equal(text(tracking).includes('DOCUMENT_ROW'),false);
});
