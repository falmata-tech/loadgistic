import * as usernameInput from '../src/lib/username-input.js';
import * as networkReturn from '../src/lib/network-return-intent.js';
import {browserRequest} from '../src/lib/browser-request.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {contentConsentForActor} from '../src/lib/privacy/content-policy-intent.js';
const actor='11111111-1111-4111-8111-111111111111';
const workspace={id:'33333333-3333-4333-8333-333333333333',name:'Review freight',handle:'review-freight',city:'Adama',kind:'BROKER',version:3,actorId:actor,actorRole:'CUSTOMER',membershipRole:'OWNER',membershipRevision:1,permissions:{capacity:true,tracking:true,team:true,owner:true}};
const directory={workspace,members:[{userId:actor,firstName:'Owner',role:'OWNER',active:true,revision:1,capacity:true,tracking:true,email:'owner@example.test'},{userId:'22222222-2222-4222-8222-222222222222',firstName:'Teammate',role:'STAFF',active:true,revision:1,capacity:true,tracking:false,email:'team@example.test'}],invitations:[]};
const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
const message=(node,label)=>nodes(node).some(value=>value.type==='Text'&&value.props.message===label);
function harness(file,name,props,{respond,respondCommand}={}){
 let cursor=0;const state=[],effects=[],requests=[],destinations=[];
 const element=(type,props,key)=>({type,key,props:props||{}});
 const react={useState(initial){const index=cursor++;if(!(index in state))state[index]=initial;return[state[index],value=>state[index]=typeof value==='function'?value(state[index]):value]},useRef(value){const index=cursor++;if(!(index in state))state[index]={current:value};return state[index]},useEffect(effect){effects.push(effect)}};
 const imports={'@/lib/username-input.js':usernameInput,'@/lib/browser-request':{browserRequest},'@/lib/network-return-intent.js':networkReturn,'react/jsx-runtime':{jsx:element,jsxs:element},react:{__esModule:true,default:react},'next/link':{__esModule:true,default:'a'},'next/navigation':{useRouter:()=>({push:path=>destinations.push(path),replace:path=>destinations.push(path),refresh:()=>destinations.push('REFRESH')})},'./localization':{Text:'Text',useTranslation:()=>({t:message=>message})},'./example-visibility-setting':{ExampleVisibilitySetting:'ExampleVisibilitySetting'},'./account-details-form':{AccountDetailsForm:'AccountDetailsForm'},'./business-documents':{BusinessDocuments:'BusinessDocuments'},'./record-task-dialog':{RecordTaskDialog:'RecordTaskDialog'},'./business-workspace.module.css':{__esModule:true,default:{}},'./business-workspace-choice':{businessRequest:async(path,body)=>{requests.push({path,body});return respondCommand?respondCommand(path,body):{workspaceId:workspace.id,action:body.action,version:workspace.version+1,delivery:'SENT'};}}};
 imports['@/components/example-badge']={ExampleBadge:'ExampleBadge'};
 imports['lucide-react']=new Proxy({},{get:(_,key)=>key});
 imports['@/lib/privacy/content-policy-intent.js']={contentConsentForActor};
 imports['./content-policy-consent.module.css']={__esModule:true,default:{dialog:'dialog'}};
 imports['./ethiopia-place-input']={EthiopiaPlaceInput:'EthiopiaPlaceInput'};
 imports['./loading-state']={SurfaceSkeleton:'SurfaceSkeleton'};
 imports['./business-public-profile']={BusinessPublicProfile:'BusinessPublicProfile'};
 imports['./dispatch-access']={DispatchAccess:'DispatchAccess'};
 function load(path){const compiled=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,exports={};new Function('require','exports',compiled)(name=>{assert.ok(name in imports,name);return imports[name]},exports);return exports;}
 const city=load('src/components/business-workspace-choice.tsx');
 Object.assign(imports['./business-workspace-choice'],{BusinessOfficeCityInput:city.BusinessOfficeCityInput,businessOfficeCity:city.businessOfficeCity});
 const exports=load(file);
 const priorFetch=globalThis.fetch,priorForm=globalThis.FormData;
 globalThis.fetch=async(path,options)=>{requests.push({path,options});return respond?respond(path,options):{ok:true,json:async()=>{
  if(options?.method!=='POST')return directory;
  const command=JSON.parse(options.body);
  return command.action==='SELECT'&&command.workspaceId===null?{selectedWorkspaceId:null}:command.action==='CREATE'?{...workspace,name:command.name,handle:command.handle,kind:'BROKER'}:{id:workspace.id};
 }};};
 globalThis.FormData=class{constructor(values){this.values=values}get(key){return this.values[key]??null}};
 return{requests,destinations,effects,render(){cursor=0;effects.length=0;return nodes(exports[name](props));},restore(){globalThis.fetch=priorFetch;globalThis.FormData=priorForm;}};
}

test('workspace actions wait for terms confirmation from the current account',async()=>{
 let deliver;
 const pending=new Promise(resolve=>{deliver=resolve;});
 const h=harness('src/components/content-policy-consent.tsx','ContentPolicyConsent',{actorId:actor,children:{type:'workspace-actions',props:{}}},{respond:()=>pending});
 const actions=tree=>tree.some(node=>node.type==='workspace-actions');
 try{
  assert.equal(actions(h.render()),false);
  h.effects[0]();
  assert.equal(actions(h.render()),false);
  deliver({ok:true,json:async()=>({actorId:actor,accepted:true})});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(actions(h.render()),true);
 }finally{h.restore();}
});

test('the fixed owner-name entry opens existing personal details and refreshes document scope only after safe Close',()=>{
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,accountId:actor,name:'Owner',email:'owner@example.test',initialPersonal:true});
 try{
  let tree=h.render();const before=tree.find(node=>node.type==='BusinessDocuments');assert.ok(before);
  const personal=tree.find(node=>node.type==='AccountDetailsForm');assert.equal(personal.props.accountId,actor);assert.equal(tree.filter(node=>node.type==='AccountDetailsForm').length,1);
  personal.props.onBusyChange(true);tree=h.render();let close=tree.find(node=>node.type==='button'&&node.props['aria-label']==='Close');assert.equal(close.props.disabled,true);close.props.onClick();assert.ok(h.render().some(node=>node.type==='dialog'));assert.equal(h.destinations.length,0);
  personal.props.onBusyChange(false);tree=h.render();close=tree.find(node=>node.type==='button'&&node.props['aria-label']==='Close');close.props.onClick();tree=h.render();assert.equal(tree.some(node=>node.type==='dialog'),false);assert.notEqual(tree.find(node=>node.type==='BusinessDocuments').key,before.key,'new owner name is read from the current document projection');assert.deepEqual(h.destinations,['/app/business/account#business-documents']);
 }finally{h.restore();}
});
test('business Account opens saved records before any edit form and cancel never writes',()=>{
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'});
 try{let tree=h.render();assert.equal(tree.filter(node=>node.type==='input').length,0);assert.equal(tree.filter(node=>node.type==='select').length,0);
  assert.deepEqual(tree.find(node=>node.type==='DispatchAccess')?.props.directory,directory);
  tree.find(node=>node.type==='button'&&message(node,'Edit workspace details')).props.onClick();tree=h.render();assert.ok(tree.some(node=>node.type==='input'&&node.props.name==='name'));
  tree.find(node=>node.type==='button'&&message(node,'Cancel')).props.onClick();tree=h.render();assert.equal(tree.filter(node=>node.type==='input').length,0);assert.equal(h.requests.length,0);
 }finally{h.restore();}
});
test('business invitation submits exact current business version and permitted fields then returns to saved list',async()=>{
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'});
 try{let tree=h.render();tree.find(node=>node.type==='button'&&message(node,'Invite teammate')).props.onClick();tree=h.render();
  await tree.find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{email:'next@example.test',role:'STAFF',capacity:'on'}});
  // onSubmit starts an async action deliberately; let its bounded promise settle.
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(h.requests[0],{path:`/api/business-workspaces/${workspace.id}`,body:{action:'INVITE',expectedVersion:3,email:'next@example.test',role:'STAFF',capacity:true,tracking:false}});
  assert.equal(h.requests[1].path,`/api/business-workspaces/${workspace.id}`);
  tree=h.render();assert.equal(tree.filter(node=>node.type==='input').length,0);assert.ok(tree.some(node=>node.props.role==='status'&&message(node,'Invitation sent.')));
 }finally{h.restore();}
});
test('staff business Account hides team mutations and private teammate emails',()=>{
 const readonly={...directory,workspace:{...workspace,membershipRole:'STAFF',permissions:{capacity:true,tracking:false,team:false,owner:false}},members:directory.members.map(({email,...member})=>member)};
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:readonly,name:'Team',email:'team@example.test'});
 try{const tree=h.render();for(const label of ['Edit workspace details','Invite teammate','Manage','Archive workspace'])assert.equal(tree.some(node=>node.type==='button'&&message(node,label)),false);
  assert.equal(tree.some(node=>node.type==='DispatchAccess'),false);
  assert.equal(tree.some(node=>node.type==='input'),false);
 }finally{h.restore();}
});
test('a denied workspace write requires fresh permissions and closes the read-only editor',async()=>{
 const readonly={...directory,workspace:{...workspace,version:4,membershipRole:'STAFF',permissions:{capacity:true,tracking:true,team:false,owner:false}}};
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'},{
  respondCommand:()=>{throw Object.assign(Error('You do not have access to this workspace.'),{code:'BUSINESS_FORBIDDEN',status:403});},
  respond:()=>({ok:true,json:async()=>readonly})
 });
 const button=(tree,label)=>tree.find(node=>node.type==='button'&&message(node,label));
 try{
  button(h.render(),'Edit workspace details').props.onClick();
  h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'Draft'}});
  await new Promise(resolve=>setTimeout(resolve,0));
  const editor=h.render();
  assert.equal(button(editor,'Save changes').props.disabled,true);
  button(editor,'Refresh').props.onClick();
  await new Promise(resolve=>setTimeout(resolve,0));
  const refreshed=h.render();
  assert.equal(refreshed.some(node=>node.type==='dialog'),false);
  assert.equal(button(refreshed,'Edit workspace details'),undefined);
  assert.equal(h.requests.filter(request=>request.body?.action==='UPDATE_DETAILS').length,1);
 }finally{h.restore();}
});
test('an empty workspace mutation acknowledgement asks to verify the saved result',async()=>{
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'},{respondCommand:()=>null});
 const button=(tree,label)=>tree.find(node=>node.type==='button'&&message(node,label));
 try{
  button(h.render(),'Edit workspace details').props.onClick();
  h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'Draft'}});
  await new Promise(resolve=>setTimeout(resolve,0));
  const editor=h.render();
  assert.equal(button(editor,'Save changes').props.disabled,true);
  assert.ok(button(editor,'Refresh'));
  assert.equal(editor.some(node=>node.props.role==='status'&&message(node,'Changes saved.')),false);
 }finally{h.restore();}
});
test('workspace details never overwrite a concurrent change after version recovery',async()=>{
 const changeNotice='Workspace details changed while you were editing. Review the latest details and reopen the form.';
 const button=(tree,label)=>tree.find(node=>node.type==='button'&&message(node,label));
 const base={...directory,workspace:{...workspace,cityPlaceRef:'builtin:adama'}};
 const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
 for(const concurrent of [{name:'Other editor’s name'},{city:'Moyale',cityPlaceRef:'builtin:moyale'},{cityPlaceRef:'builtin:another-adama'}]){
  const latest={...base,workspace:{...base.workspace,version:4,...concurrent}};
  const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:base,name:'Owner',email:'owner@example.test'},{
   respondCommand:()=>{throw Object.assign(Error('Version changed'),{status:409,code:'BUSINESS_REVISION_CONFLICT'});},
   respond:()=>({ok:true,json:async()=>latest}),
  });
  try{
   button(h.render(),'Edit workspace details').props.onClick();
   h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'My draft',cityQuery:'Adama',cityPlaceRef:'builtin:adama'}});
   await wait();
   button(h.render(),'Refresh').props.onClick();await wait();
   const refreshed=h.render();
   assert.equal(refreshed.some(node=>node.type==='dialog'),false);
   assert.ok(refreshed.some(node=>node.props.role==='status'&&message(node,changeNotice)));
   assert.equal(h.requests.filter(request=>request.body?.action==='UPDATE_DETAILS').length,1);
   button(refreshed,'Edit workspace details').props.onClick();
   assert.equal(h.render().find(node=>node.type==='input'&&node.props.name==='name').props.defaultValue,latest.workspace.name);
  }finally{h.restore();}
 }
});
test('a workspace revision that changed only unrelated data does not close the details draft',async()=>{
 const latest={...directory,workspace:{...workspace,version:4}};
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'},{
  respondCommand:(_path,command)=>{
   if(command.expectedVersion===3)throw Object.assign(Error('Version changed'),{status:409,code:'BUSINESS_REVISION_CONFLICT'});
   return {workspaceId:workspace.id,action:'UPDATE_DETAILS',version:5};
  },respond:()=>({ok:true,json:async()=>latest}),
 });
 const button=(tree,label)=>tree.find(node=>node.type==='button'&&message(node,label));
 const submit=()=>h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'My draft',cityQuery:'Adama'}});
 const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
 try{
  button(h.render(),'Edit workspace details').props.onClick();submit();await wait();
  button(h.render(),'Refresh').props.onClick();await wait();
  assert.equal(button(h.render(),'Save changes').props.disabled,false);
  submit();await wait();
  assert.deepEqual(h.requests.filter(request=>request.body?.action==='UPDATE_DETAILS').map(request=>request.body.expectedVersion),[3,4]);
  assert.equal(h.requests.find(request=>request.body?.expectedVersion===4).body.name,'My draft');
 }finally{h.restore();}
});
test('workspace chooser offers deliberate creation and uses server selection instead of forging an identity',async()=>{
 const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[workspace],invitations:[],providerAvailable:true,canCreateProvider:false});
 try{let tree=h.render();assert.equal(tree.filter(node=>node.type==='input').length,0);
  tree.find(node=>node.type==='button'&&message(node,'Open')).props.onClick();await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(JSON.parse(h.requests[0].options.body),{action:'SELECT',workspaceId:null});assert.equal(h.destinations[0],'/app/home');
 }finally{h.restore();}
});

test('workspace chooser stays on the current identity when a response does not match the requested workspace',async()=>{
 const invitation={id:'44444444-4444-4444-8444-444444444444',workspaceId:workspace.id,businessName:'Inviting business',handle:'inviting-business',role:'STAFF'};
 const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[workspace],invitations:[invitation],providerAvailable:true,canCreateProvider:false},{
  respond:()=>({ok:true,json:async()=>({id:'55555555-5555-4555-8555-555555555555'})})
 });
 try{
  for(const action of ['Open','Join']){
   h.render().find(node=>node.type==='button'&&message(node,action)).props.onClick();
   await new Promise(resolve=>setTimeout(resolve,0));
   assert.equal(h.destinations.length,0);
   assert.ok(h.render().some(node=>node.type==='p'&&node.props.role==='alert'));
  }
  assert.deepEqual(JSON.parse(h.requests[0].options.body),{action:'SELECT',workspaceId:null});
  assert.equal(h.requests[1].path,`/api/business-workspaces/invitations/${invitation.id}/accept`);
 }finally{h.restore();}
});

test('workspace creation replaces the memberships and invitations until Cancel returns to the chooser',()=>{
 const invitation={id:'44444444-4444-4444-8444-444444444444',businessName:'Inviting business',handle:'inviting-business',role:'STAFF'};
 const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[workspace],invitations:[invitation],providerAvailable:true,canCreateProvider:false});
 const action=tree=>tree.find(node=>node.type==='button'&&message(node,'Set up this workspace'));
 const focus=[];
 try{
  let tree=h.render();
  assert.ok(tree.some(node=>node.props.children==='Inviting business'));
  assert.ok(tree.some(node=>node.props.children===workspace.name));
  action(tree).props.onClick();tree=h.render();
  assert.equal(tree.some(node=>node.type==='article'),false);
  assert.equal(action(tree),undefined);
  const heading=tree.find(node=>node.type==='h2');
  heading.props.ref.current={focus:()=>focus.push('heading')};h.effects[0]();
  assert.ok(message(heading,'Create a logistics workspace'));
  tree.find(node=>node.type==='button'&&message(node,'Cancel')).props.onClick();tree=h.render();
  action(tree).props.ref.current={focus:()=>focus.push('create')};h.effects[0]();
  assert.deepEqual(focus,['heading','create']);
  assert.ok(tree.some(node=>node.props.children==='Inviting business'));
  assert.ok(tree.some(node=>node.props.children===workspace.name));
  assert.equal(h.requests.length,0);
 }finally{h.restore();}
});

test('business selection resolves its home on the server for teammates without Capacity access',async()=>{
 const trackingOnly={...workspace,permissions:{capacity:false,tracking:true,team:false,owner:false},membershipRole:'STAFF'};
 const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[trackingOnly],invitations:[],providerAvailable:false,canCreateProvider:false});
 try{const tree=h.render();tree.find(node=>node.type==='button'&&message(node,'Open')).props.onClick();await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(JSON.parse(h.requests[0].options.body),{action:'SELECT',workspaceId:workspace.id});assert.equal(h.destinations[0],'/app/home');
 }finally{h.restore();}
});

test('new broker opens Dispatch activation without opening partner discovery',async()=>{
 const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[],invitations:[],providerAvailable:false,canCreateProvider:false,startBusiness:true});
 try{
  h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'Trial broker',handle:'trial-broker',kind:'BROKER'}});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(JSON.parse(h.requests[0].options.body),{action:'CREATE',name:'Trial broker',handle:'trial-broker',kind:'LOGISTICS_PROVIDER',cityPlaceRef:null});
  assert.deepEqual(h.destinations,['/?view=private&workspace='+workspace.id]);
 }finally{h.restore();}
});

test('an uncertain workspace creation reads exact owned context instead of sending Create again',async()=>{
 const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
 for(const saved of [true,false]){
  const created={...workspace,name:'Trial broker',handle:'trial-broker'};
  const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[],invitations:[],providerAvailable:false,canCreateProvider:false,startBusiness:true},{
   respond:(_path,options)=>{
    if(options.method==='POST')throw Error('RESPONSE_LOST');
    return{ok:true,json:async()=>({actorId:actor,selectedWorkspaceId:saved?created.id:null,workspaces:saved?[created]:[],invitations:[]})};
   }
  });
  const button=(tree,label)=>tree.find(node=>node.type==='button'&&message(node,label));
  try{
   h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'Trial broker',handle:'trial-broker',kind:'BROKER'}});
   await wait();
   assert.equal(h.requests.filter(request=>request.options?.method==='POST').length,1);
   assert.equal(h.requests.filter(request=>request.options?.cache==='no-store').length,1);
   if(saved)assert.deepEqual(h.destinations,['/?view=private&workspace='+workspace.id]);
   else{
    assert.equal(h.destinations.length,0);const tree=h.render();assert.equal(button(tree,'Create workspace').props.disabled,true);assert.ok(button(tree,'Resume draft'));
    button(tree,'Resume draft').props.onClick();assert.equal(button(h.render(),'Create workspace').props.disabled,false);
   }
  }finally{h.restore();}
 }
});

test('failed or foreign creation readback keeps Create disabled and allows only another read',async()=>{
 const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
 for(const foreign of [false,true])for(const status of [0,409]){
  const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[],invitations:[],providerAvailable:false,canCreateProvider:false,startBusiness:true},{
   respond:(_path,options)=>{
    if(options.method==='POST'){if(status===409)return{ok:false,status:409,json:async()=>({error:{code:'BUSINESS_HANDLE_UNAVAILABLE'}})};throw Error('OFFLINE');}
    if(!foreign)throw Error('OFFLINE');
    return{ok:true,json:async()=>({actorId:'22222222-2222-4222-8222-222222222222',selectedWorkspaceId:workspace.id,workspaces:[{...workspace,name:'Trial broker',handle:'trial-broker'}],invitations:[]})};
   }
  });
  const button=(tree,label)=>tree.find(node=>node.type==='button'&&message(node,label));
  try{
   h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'Trial broker',handle:'trial-broker',kind:'BROKER'}});await wait();
   const tree=h.render();assert.equal(button(tree,'Create workspace').props.disabled,true);assert.equal(button(tree,'Resume draft'),undefined);assert.ok(button(tree,'Refresh'));
   await button(tree,'Refresh').props.onClick();await wait();
   assert.equal(h.requests.filter(request=>request.options?.method==='POST').length,1);assert.equal(h.destinations.length,0);
  }finally{h.restore();}
 }
});

test('office editing blocks unselected city text, saves a reference and preserves an untouched legacy city',async()=>{
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'});
 try{
  const open=()=>h.render().find(node=>node.type==='button'&&message(node,'Edit workspace details')).props.onClick();
  const submit=async fields=>{await h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'Reviewed freight',...fields}});await new Promise(resolve=>setTimeout(resolve,0));};
  open();await submit({cityQuery:'Invented city'});
  assert.equal(h.requests.length,0);
  assert.ok(h.render().some(node=>node.props.role==='alert'));
  await submit({cityQuery:'Adama'});
  assert.deepEqual(h.requests[0].body,{action:'UPDATE_DETAILS',expectedVersion:3,name:'Reviewed freight'});
  open();await submit({cityQuery:'Adama, Ethiopia',cityPlaceRef:'builtin:adama'});
  assert.deepEqual(h.requests[2].body,{action:'UPDATE_DETAILS',expectedVersion:3,name:'Reviewed freight',cityPlaceRef:'builtin:adama'});
 }finally{h.restore();}
});

test('workspace admin can manage staff but cannot promote or manage another admin',()=>{
 const adminDirectory={...directory,workspace:{...workspace,membershipRole:'ADMIN',permissions:{...workspace.permissions,owner:false}},members:[...directory.members,{userId:'44444444-4444-4444-8444-444444444444',firstName:'Other admin',role:'ADMIN',active:true,revision:1,capacity:true,tracking:true}]};
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:adminDirectory,name:'Admin',email:'admin@example.test'});
 try{let tree=h.render();assert.equal(tree.filter(node=>node.type==='button'&&message(node,'Edit access')).length,1);
  tree.find(node=>node.type==='button'&&message(node,'Invite teammate')).props.onClick();tree=h.render();
  assert.deepEqual(tree.filter(node=>node.type==='option').map(node=>node.props.value),['STAFF']);
 }finally{h.restore();}
});


test('erased teammates remain visible as former members without management actions',()=>{
 const erased={...directory,members:[directory.members[0],{...directory.members[1],firstName:'Former team member',email:undefined,active:false,capacity:false,tracking:false,erased:true}]};
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:erased,name:'Owner',email:'owner@example.test'});
 try{const tree=h.render();assert.ok(tree.some(node=>message(node,'Former team member')));assert.equal(tree.some(node=>node.type==='button'&&message(node,'Edit access')),false);assert.equal(tree.some(node=>message(node,'Suspended')),false);}
 finally{h.restore();}
});

test('shipper/broker document tasks preserve private review and expose history as a focused sibling',()=>{
 const web=readFileSync('src/components/business-documents.tsx','utf8'),native=readFileSync('apps/mobile/src/components/business-documents.tsx','utf8'),history=readFileSync('apps/mobile/src/components/submitted-documents.tsx','utf8');
 for(const [path,source] of [['web',web],['Expo',native]]){
  for(const label of ['Optional verification','Documents are private and reviewed by Loadgistic administrators.','Submit document','Open private document'])assert.ok(source.includes(label),`${path} must retain ${label}`);
  assert.ok(!source.includes('Fees are paid offline.'),`${path} must not restore the removed fee paragraph`);
 }
 assert.ok(web.includes('Submitted documents'));assert.ok(native.includes('SubmittedDocuments'));assert.ok(history.includes('Submitted documents'));
 assert.match(web,/data\?\.canManage/);assert.match(web,/\/api\/business-workspaces\/\$\{workspaceId\}\/documents/);
 assert.match(native,/canManage/);assert.match(native,/data\.subjects\[0\]\?\.allowedTypes/);assert.match(native,/<PrivateFile /);
});

test('business account labels use Logistics team for new accounts and retain distinct recipient records',()=>{
 const choice=readFileSync('src/components/business-workspace-choice.tsx','utf8');
 const navigation=readFileSync('src/components/site-navigation.ts','utf8');
 const account=readFileSync('src/components/business-account.tsx','utf8');
 const admin=readFileSync('src/app/admin/operations/page.tsx','utf8');
 const adminDetail=readFileSync('src/app/admin/operations/[view]/[id]/page.tsx','utf8');
 const documents=readFileSync('src/app/app/more/page.tsx','utf8');
 const vehicleDetails=readFileSync('src/components/map-truck-details.tsx','utf8');
 assert.match(choice,/kind:'LOGISTICS_PROVIDER'/);
 assert.doesNotMatch(choice,/value:'SHIPPER'/);
 assert.doesNotMatch(choice,/value:'RECEIVER'/);
 assert.match(navigation,/href:'\/app\/network',label:'Manage partners'/);
 assert.match(account,/message="Workspace details"/);
 assert.match(admin,/id:'WORKSPACES',label:'Organizations and transporter profiles'/);
 assert.match(admin,/type==='ENTERPRISE_SHIPPER'\)return 'Business workspace'/);
 assert.match(admin,/type==='ENTERPRISE_RECEIVER'\)return 'Receiver workspace'/);
 assert.match(adminDetail,/record\.type==='ENTERPRISE_SHIPPER'\?'Business workspace'/);
 assert.match(adminDetail,/record\.type==='ENTERPRISE_RECEIVER'\?'Receiver workspace'/);
 assert.match(documents,/message=\{user\.organization_id\?'Workspace documents'/);
 assert.match(vehicleDetails,/label="Driver documents"/);
 assert.match(vehicleDetails,/label="Vehicle documents"/);
 assert.doesNotMatch(vehicleDetails,/(Owner|Transport Provider) documents/);
 assert.doesNotMatch(documents,/Company documents/);
 assert.doesNotMatch(vehicleDetails,/Company documents/);
});

test('renaming the shipment owner link keeps the existing Accept and Express interest actions',()=>{
 const card=readFileSync('src/components/load-board-card.tsx','utf8');
 assert.match(card,/<Text message="Shipment owner"\/>/);
 assert.match(card,/canNegotiate&&pendingDirectRequest\?<form action=\{`\/api\/shipments\/\$\{load\.id\}\/accept`\}/);
 assert.match(card,/:canNegotiate&&!load\.interested\?<form action=\{`\/api\/shipments\/\$\{load\.id\}\/interest`\}/);
 assert.match(card,/<Text message="Accept"\/>/);
 assert.match(card,/<Text message="Express interest"\/>/);
});

test('business overview keeps required documents upfront while team and personal collections live in retained record tasks',()=>{
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'});
 try{const tree=h.render(),tasks=tree.filter(node=>node.type==='RecordTaskDialog');assert.deepEqual(tasks.map(node=>node.props.title),['Team','Account']);assert.ok(tasks[0].props.children);assert.ok(nodes(tasks[0]).some(node=>node.type==='button'&&message(node,'Invite teammate')));assert.ok(nodes(tasks[1]).some(node=>node.type==='ExampleVisibilitySetting'));const docs=tree.find(node=>node.type==='BusinessDocuments');assert.ok(docs);assert.equal(tasks.some(task=>nodes(task).includes(docs)),false);assert.equal(docs.props.verificationRequired,true);}finally{h.restore();}
});

test('workspace command HTTP 408 requires an explicit saved-state read while HTTP 400 keeps correction available',async()=>{
 const wait=()=>new Promise(resolve=>setTimeout(resolve,0)),button=(tree,label)=>tree.find(node=>node.type==='button'&&message(node,label));
 for(const status of [408,400]){
  const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'},{respondCommand:()=>{throw Object.assign(Error(status===408?'Request timed out.':'Correct the account name.'),{status,code:status===408?'REQUEST_TIMEOUT':'BUSINESS_INVALID_INPUT'});},respond:()=>({ok:true,json:async()=>directory})});
  try{
   button(h.render(),'Edit workspace details').props.onClick();const submit=()=>h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'Draft business',cityQuery:'Adama'}});submit();await wait();let tree=h.render();assert.equal(h.requests.filter(request=>request.body).length,1);
   if(status===400){assert.equal(button(tree,'Save changes').props.disabled,false);assert.equal(button(tree,'Refresh'),undefined);continue;}
   assert.equal(button(tree,'Save changes').props.disabled,true);assert.ok(button(tree,'Refresh'));submit();await wait();assert.equal(h.requests.filter(request=>request.body).length,1);
   button(h.render(),'Refresh').props.onClick();await wait();tree=h.render();assert.equal(h.requests.filter(request=>request.options?.cache==='no-store').length,1);assert.equal(h.requests.filter(request=>request.body).length,1);assert.equal(button(tree,'Save changes').props.disabled,false);assert.ok(tree.some(node=>node.type==='form'&&node.props.onSubmit));assert.equal(tree.some(node=>node.props.role==='status'&&message(node,'Changes saved.')),false);
  }finally{h.restore();}
 }
});

test('workspace CREATE HTTP 408 reconciles only owned saved context without automatically posting again; HTTP 400 stays correctable',async()=>{
 const wait=()=>new Promise(resolve=>setTimeout(resolve,0)),button=(tree,label)=>tree.find(node=>node.type==='button'&&message(node,label));
 for(const outcome of ['committed','absent','unavailable','foreign','correctable']){
  const created={...workspace,name:'Trial broker',handle:'trial-broker'};
  const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[],invitations:[],providerAvailable:false,canCreateProvider:false,startBusiness:true},{respond:(_path,options)=>{
   if(options.method==='POST')return{ok:false,status:outcome==='correctable'?400:408,json:async()=>({error:{code:outcome==='correctable'?'BUSINESS_INVALID_INPUT':'REQUEST_TIMEOUT',message:'Request rejected.'}})};
   if(outcome==='unavailable')return{ok:false,status:503,json:async()=>({error:{code:'BUSINESS_UNAVAILABLE'}})};
   return{ok:true,json:async()=>({actorId:outcome==='foreign'?'22222222-2222-4222-8222-222222222222':actor,selectedWorkspaceId:outcome==='committed'||outcome==='foreign'?workspace.id:null,workspaces:outcome==='committed'||outcome==='foreign'?[created]:[],invitations:[]})};
  }});
  try{
   const submit=()=>h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{name:'Trial broker',handle:'trial-broker',kind:'BROKER'}});submit();await wait();assert.equal(h.requests.filter(request=>request.options?.method==='POST').length,1);if(outcome==='correctable'){assert.equal(h.requests.filter(request=>request.options?.cache==='no-store').length,0);assert.equal(button(h.render(),'Create workspace').props.disabled,false);assert.equal(h.destinations.length,0);continue;}assert.equal(h.requests.filter(request=>request.options?.cache==='no-store').length,1);
   if(outcome==='committed'){assert.deepEqual(h.destinations,['/?view=private&workspace='+workspace.id]);continue;}
   const tree=h.render();assert.equal(button(tree,'Create workspace').props.disabled,true);submit();await wait();assert.equal(h.requests.filter(request=>request.options?.method==='POST').length,1);assert.equal(h.destinations.length,0);
   if(outcome==='absent'){assert.ok(button(tree,'Resume draft'));button(tree,'Resume draft').props.onClick();assert.equal(button(h.render(),'Create workspace').props.disabled,false);}
   else{assert.equal(button(tree,'Resume draft'),undefined);assert.ok(button(tree,'Refresh'));}
  }finally{h.restore();}
 }
});


test('business username input matches the canonical 3–60 limit without restricting business names',()=>{
 const h=harness('src/components/business-workspace-choice.tsx','BusinessWorkspaceChoice',{actorId:actor,workspaces:[],invitations:[],providerAvailable:false,canCreateProvider:false,startBusiness:true});
 try{
  const tree=h.render(),input=tree.find(node=>node.type==='input'&&node.props.name==='handle');
  assert.equal(input.props.minLength,3);assert.equal(input.props.maxLength,60);
  const allowed=new RegExp('^(?:'+input.props.pattern+')$');
  for(const length of [2,3,60,61])assert.equal(allowed.test('a'.repeat(length)),length===3||length===60);
  for(const value of ['abc','3ab','a_b','a-b'])assert.equal(allowed.test(value),true);
  for(const value of ['_ab','አበበ'])assert.equal(allowed.test(value),false);
  assert.ok(tree.some(node=>message(node,'Use 3–60 English letters, numbers, underscores or hyphens. Start with a letter or number.')));
  assert.equal(tree.find(node=>node.type==='input'&&node.props.name==='name').props.pattern,undefined);
 }finally{h.restore();}
});

test('removing staff needs an explicit confirmation and targets only the selected member',async()=>{
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial:directory,name:'Owner',email:'owner@example.test'});
 const button=label=>h.render().find(node=>node.type==='button'&&message(node,label));
 try{
  for (const cancel of [true,false]){
   button('Edit access').props.onClick();
   button('Remove from team').props.onClick();
   const form=h.render().find(node=>node.type==='form'&&node.props.onSubmit);
   assert.ok(message(form,'This member will lose access to this workspace.'));
   assert.ok(nodes(form).some(node=>node.type==='small'&&node.props.children===directory.members[1].email));
   assert.equal(h.requests.length,0);
   if(cancel)button('Cancel').props.onClick();
   else form.props.onSubmit({preventDefault(){},currentTarget:{}});
  }
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.deepEqual(h.requests[0],{path:`/api/business-workspaces/${workspace.id}`,body:{action:'REMOVE_MEMBER',expectedVersion:3,userId:directory.members[1].userId}});
  assert.equal(h.requests.filter(request=>request.body).length,1);
 }finally{h.restore();}
});

test('suspended team members can be reactivated but cannot be removed again or take ownership',()=>{
 const initial={...directory,members:[directory.members[0],{...directory.members[1],active:false}]};
 const h=harness('src/components/business-account.tsx','BusinessAccount',{initial,name:'Owner',email:'owner@example.test'});
 try{
  h.render().find(node=>node.type==='button'&&message(node,'Edit access')).props.onClick();
  const form=h.render().find(node=>node.type==='form'&&node.props.onSubmit);
  assert.equal(nodes(form).find(node=>node.props?.name==='active').props.defaultChecked,false);
  for(const label of ['Remove from team','Transfer ownership'])assert.equal(message(form,label),false);
 }finally{h.restore();}
});

test('a roster update while confirming removal cannot apply the stale decision to the newer member revision',()=>{
 const props={initial:directory,name:'Owner',email:'owner@example.test'};
 const h=harness('src/components/business-account.tsx','BusinessAccount',props);
 const button=label=>h.render().find(node=>node.type==='button'&&message(node,label));
 try{
  button('Edit access').props.onClick();
  button('Remove from team').props.onClick();
  props.initial={...directory,workspace:{...workspace,version:4},members:[directory.members[0],{...directory.members[1],revision:2,role:'ADMIN'}]};
  h.render();h.effects[0]();
  h.render().find(node=>node.type==='form'&&node.props.onSubmit).props.onSubmit({preventDefault(){},currentTarget:{}});
  assert.equal(h.requests.length,0);
  assert.ok(h.render().some(node=>node.props.role==='status'&&message(node,'This workspace changed. Refresh before saving.')));
 }finally{h.restore();}
});
