import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as contract from '../src/lib/business-directory/client-contract.js';
import {todayDate,formatWeekdayDate} from '../src/lib/date-calendar.js';
import {browserRequest} from '../src/lib/browser-request.ts';
import {ApiError} from '../apps/mobile/src/api/response.ts';

const workspaceId='10000000-0000-4000-8000-000000000001',requestId='20000000-0000-4000-8000-000000000001';
const badges=()=>contract.businessDocumentTypes.map(type=>({type,verified:false,expired:false,reviewedAt:null,expiresOn:null}));
const identity=()=>({id:workspaceId,name:'Highland Freight Desk',handle:'highland-desk',managerName:'Meron',documents:badges()});
const page=()=>({items:[{...identity(),kind:'BROKER',city:'Adama'}],total:1,page:1,pageSize:12,pageCount:1});
const documents=(canManage=true)=>({...identity(),workspaceId,canManage,subjects:canManage?[{id:workspaceId,kind:'BUSINESS_WORKSPACE',name:'Highland Freight Desk',allowedTypes:[...contract.businessDocumentTypes],pending:0,badges:badges(),vehicles:[]}]:[],requests:[]});
const request=()=>({id:requestId,subjectId:workspaceId,subjectKind:'BUSINESS_WORKSPACE',name:'Business license',type:'BUSINESS_LICENSE',status:'PENDING',submittedAt:'2026-10-18T12:00:00+00:00',reviewedAt:null,expiresOn:null,note:'',stale:false,hasFile:true});
const clone=value=>structuredClone(value);

test('directory client accepts only the bounded safe business projection and all three review states',()=>{
 const value=page();value.items[0].documents[0]={...value.items[0].documents[0],verified:true,reviewedAt:'2026-10-18T12:00:00Z'};
 assert.deepEqual(contract.parseBusinessDirectoryPage(value),value);
 for(const [key,privateValue] of [['email','private@example.test'],['subjectId',workspaceId],['filePath','private/document.pdf'],['latitude',9.1]]){const bad=page();bad.items[0][key]=privateValue;assert.throws(()=>contract.parseBusinessDirectoryPage(bad));}
 for(const mutate of [v=>{v.pageSize=100;},v=>{v.items.push(clone(v.items[0]));},v=>{v.items[0].documents.pop();},v=>{v.items[0].documents[0].verified=true;v.items[0].documents[0].expired=true;},v=>{v.items[0].managerName=42;},v=>{v.page=0;}]){const bad=page();mutate(bad);assert.throws(()=>contract.parseBusinessDirectoryPage(bad));}
});
test('directory accepts a scoped boolean example marker while rejecting extra or malformed data',()=>{
 for(const example of [true,false]){
  const data=page();
  data.items[0].example=example;
  assert.equal(contract.parseBusinessDirectoryPage(data).items[0].example,example);
  data.items[0].email='private@example.test';
  assert.throws(()=>contract.parseBusinessDirectoryPage(data));
 }
 for(const example of ['true',1,null,undefined]){
  const data=page();
  data.items[0].example=example;
  assert.throws(()=>contract.parseBusinessDirectoryPage(data));
 }
});
test('document client binds private request history to the selected owner workspace and excludes it from team views',()=>{
 const owner=documents();owner.requests.push(request());assert.deepEqual(contract.parseBusinessDocuments(owner,workspaceId,true),owner);
 assert.deepEqual(contract.parseBusinessDocuments(documents(false),workspaceId,false),documents(false));
 assert.throws(()=>contract.parseBusinessDocuments(owner,workspaceId,false));
 for(const mutate of [v=>{v.requests[0].subjectId='10000000-0000-4000-8000-000000000002';},v=>{v.requests[0].filePath='secret';},v=>{v.subjects[0].id='10000000-0000-4000-8000-000000000002';},v=>{v.managerEmail='secret@example.test';},v=>{v.requests.push(clone(v.requests[0]));}]){const bad=clone(owner);mutate(bad);assert.throws(()=>contract.parseBusinessDocuments(bad,workspaceId,true));}
 for(const key of ['subjects','requests']){const bad=documents(false);bad[key]=owner[key];assert.throws(()=>contract.parseBusinessDocuments(bad,workspaceId,false));}
});

test('broker licence state distinguishes missing, current, expired and latest review across Account and Dispatch',()=>{
 const data=documents(),licence=data.documents.find(badge=>badge.type==='BUSINESS_LICENSE');
 const checked=()=>contract.businessLicenceReview(data);
 assert.equal(checked().label,'Required');
 data.requests=[{...request(),type:'IDENTITY'}];assert.equal(checked().label,'Required');
 const pending=request();data.requests.push(pending);
 assert.deepEqual(checked(),{label:'Awaiting review',request:pending});
 const followup={...request(),status:'MORE_INFO',submittedAt:'2026-10-20T12:00:00Z',note:'Upload both sides'};
 data.requests.unshift(followup);assert.equal(checked().label,'Awaiting review');
 pending.status='REJECTED';assert.deepEqual(checked(),{label:'More information requested',request:followup});
 followup.status='REJECTED';assert.equal(checked().label,'Not approved');
 followup.stale=true;pending.stale=true;assert.equal(checked().label,'Account details changed');
 licence.expired=true;assert.equal(checked().label,'Expired');
 licence.verified=true;licence.expired=false;assert.equal(checked().label,'Approved');
});
test('a pending licence expires after its stated day and no longer blocks the activation upload',async()=>{
 const data=documents(),licence={...request(),expiresOn:'1970-01-02'};
 data.requests=[licence];
 assert.deepEqual(contract.businessLicenceReview(data,'1970-01-02'),{label:'Awaiting review',request:licence});
 assert.deepEqual(contract.businessLicenceReview(data,'1970-01-03'),{label:'Expired',request:null});
 assert.equal(contract.businessDocumentRequestState(licence),'Expired');
 const previous=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>data});
 const props={workspaceId,canManage:true,verificationRequired:true,activation:true};
 try{
  const web=runtime('src/components/business-documents.tsx');
  web.render('BusinessDocuments',props);web.flush();await settle();
  const webTree=web.render('BusinessDocuments',props);
  assert.ok(find(webTree,'span',node=>node.props.children==='Expired'));
  assert.ok(find(webTree,'button',node=>find(node,'Text',text=>text.props.message==='Submit document')));
  const native=runtime('apps/mobile/src/components/business-documents.tsx',nativePorts(data,{request:async()=>{throw Error('no write expected');}},{file:null,setFile(){}},async()=>true));
  const nativeTree=native.render('BusinessDocuments',props);
  assert.ok(find(nativeTree,'Text',node=>node.props.children==='Expired'));
  const submission=nodes(nativeTree).find(node=>typeof node.type==='function'&&node.type.name==='Submit');
  assert.ok(find(native.renderComponent(submission.type,submission.props),'Button',node=>node.props.message==='Submit document'));
 }finally{globalThis.fetch=previous;}
});

const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
const find=(tree,type,condition=()=>true)=>nodes(tree).find(node=>node.type===type&&condition(node));
const settle=async()=>{for(let n=0;n<12;n++)await Promise.resolve();};
function runtime(path,ports={}){
 const states=[],refs=[],effects=[],effectSlots=[];let si=0,ri=0,ei=0;
 const react={useId:()=> 'test-dialog',useState(initial){const index=si++;if(!(index in states))states[index]=typeof initial==='function'?initial():initial;return[states[index],value=>{states[index]=typeof value==='function'?value(states[index]):value;}];},useRef(initial){const index=ri++;return refs[index]||(refs[index]={current:initial});},useEffect(callback,deps){const index=ei++,old=effectSlots[index];if(!old||!deps||deps.some((item,n)=>item!==old.deps?.[n])){effects.push(()=>{old?.cleanup?.();effectSlots[index]={deps,cleanup:callback()};});}}};
 const element=(type,props)=>({type,props:props||{}}),known={react:{__esModule:true,default:react,...react},'react/jsx-runtime':{jsx:element,jsxs:element},'lucide-react':new Proxy({},{get:(_target,key)=>key}),'@/lib/business-directory/client-contract.js':contract,'../../../../src/lib/business-directory/client-contract.js':contract,'@/lib/browser-request':{browserRequest},'./business-directory':{BusinessDocumentBadges:'BusinessDocumentBadges'},'./date-picker':{DatePicker:'DatePicker'},'@/lib/date-calendar':{todayDate,formatWeekdayDate},'../../../../src/lib/date-calendar.js':{formatWeekdayDate},'./localization':{Text:'Text',Localized:'Localized',useTranslation:()=>({t:key=>key})},'next/navigation':{useRouter:()=>({refresh(){}})},'./business-directory.module.css':{default:{}},...ports};
 known['./loading-state']={SurfaceSkeleton:'SurfaceSkeleton'};
 const source=readFileSync(path,'utf8'),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,exports={};
 new Function('require','exports',code)(name=>{assert.ok(name in known,'Unexpected import '+name);return known[name];},exports);
 // A child has its own hook slots. Keep them separate from the owner checklist.
 const children=new Map();
 return{render(name,props={}){si=ri=ei=0;return exports[name](props);},renderComponent(component,props={}){
  if(!children.has(component))children.set(component,children.size+1);
  si=ri=ei=children.get(component)*100;
  return component(props);
 },flush(){while(effects.length)effects.shift()();}};
}
test('business document expiry rolls over with review eligibility at UTC midnight',async()=>{
 const previous=globalThis.fetch;
 globalThis.fetch=async()=>({ok:true,json:async()=>documents()});
 try{
  const props={workspaceId,canManage:true,verificationRequired:true,activation:true};
  let instant=new Date('2026-12-26T21:30:00Z');
  assert.equal(todayDate(instant,'Africa/Addis_Ababa'),'2026-12-27');
  const view=runtime('src/components/business-documents.tsx',{
   '@/lib/date-calendar':{formatWeekdayDate,todayDate:(_now,zone)=>todayDate(instant,zone)},
  });
  const render=()=>view.render('BusinessDocuments',props);
  render();view.flush();await settle();
  find(render(),'button',node=>find(node,'Text',text=>text.props.message==='Submit document')).props.onClick();
  const picker=()=>find(render(),'DatePicker',node=>node.props.name==='expiresOn').props;
  assert.equal(picker().timeZone,'UTC');
  assert.equal(picker().min,'2026-12-26');
  instant=new Date('2026-12-27T00:00:00Z');
  assert.equal(picker().min,'2026-12-27');
 }finally{globalThis.fetch=previous;}
});

test('web documents are read-first; Cancel writes nothing and a committed upload retries only its read',async()=>{
 const previousFetch=globalThis.fetch,previousData=globalThis.FormData,calls=[];let failRead=false;
 class TestFormData{constructor(values){this.values=new Map(values instanceof Map?values:[]);}get(key){return this.values.get(key)||null;}set(key,value){this.values.set(key,value);}}
 globalThis.FormData=TestFormData;globalThis.fetch=async(path,options={})=>{calls.push({path,...options});if(options.method==='POST'){failRead=true;return{ok:true,json:async()=>({ok:true,id:requestId})};}if(failRead)throw Error('temporary read failure');return{ok:true,json:async()=>documents()};};
 try{
  const view=runtime('src/components/business-documents.tsx');let tree=view.render('BusinessDocuments',{workspaceId,canManage:true});view.flush();await settle();tree=view.render('BusinessDocuments',{workspaceId,canManage:true});
  assert.equal(find(tree,'form'),undefined);find(tree,'button',node=>find(node,'Text',n=>n.props.message==='Manage documents')).props.onClick();tree=view.render('BusinessDocuments',{workspaceId,canManage:true});
  find(tree,'button',node=>find(node,'Text',n=>n.props.message==='Submit document')).props.onClick();tree=view.render('BusinessDocuments',{workspaceId,canManage:true});
  find(tree,'button',node=>find(node,'Text',n=>n.props.message==='Cancel')).props.onClick();assert.equal(calls.filter(call=>call.method==='POST').length,0);
  tree=view.render('BusinessDocuments',{workspaceId,canManage:true});find(tree,'button',node=>find(node,'Text',n=>n.props.message==='Submit document')).props.onClick();tree=view.render('BusinessDocuments',{workspaceId,canManage:true});
  find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:new Map([['verificationType','BUSINESS_LICENSE'],['documentName','Current license'],['file',new File(['proof'],'license.pdf',{type:'application/pdf'})]])});await settle();
  const post=calls.find(call=>call.method==='POST');assert.ok(post);assert.deepEqual(JSON.parse(post.body.get('command')),{verificationType:'BUSINESS_LICENSE',documentName:'Current license',expiresOn:''});assert.equal(post.body.get('command').includes('subject'),false);
  assert.deepEqual(Object.fromEntries(new URL(calls.at(-1).path,'http://localhost').searchParams),{view:'summary',receipt:requestId});
  tree=view.render('BusinessDocuments',{workspaceId,canManage:true});assert.equal(find(tree,'form'),undefined);assert.ok(find(tree,'button',node=>find(node,'Text',n=>n.props.message==='Reload saved change')));
  failRead=false;find(tree,'button',node=>find(node,'Text',n=>n.props.message==='Reload saved change')).props.onClick();await settle();assert.equal(calls.filter(call=>call.method==='POST').length,1);
 }finally{globalThis.fetch=previousFetch;globalThis.FormData=previousData;}
});
test('web document categories own their staged fields and unknown uploads require authoritative readback',async()=>{
 const originalFetch=globalThis.fetch,originalData=globalThis.FormData;
 class TestFormData{constructor(values){this.values=new Map(values instanceof Map?values:[]);}get(key){return this.values.get(key)||null;}set(key,value){this.values.set(key,value);}}
 globalThis.FormData=TestFormData;
 const props={workspaceId,canManage:true},button=(tree,label)=>find(tree,'button',node=>find(node,'Text',text=>text.props.message===label));
 const fields=()=>new Map([['verificationType','BUSINESS_LICENSE'],['documentName','Current license'],['file',new File(['proof'],'license.pdf',{type:'application/pdf'})]]);
 try{
  for(const committedBeforeFailure of [false,true]){
   const data=documents(),calls=[];
   globalThis.fetch=async(_path,options={})=>{
    calls.push(options.method||'GET');
    if(options.method==='POST'){
     if(committedBeforeFailure){data.requests.push({...request(),name:'Current license'});data.subjects[0].allowedTypes=data.subjects[0].allowedTypes.filter(type=>type!=='BUSINESS_LICENSE');}
     return{ok:false,status:503,json:async()=>({error:{message:'Temporary failure'}})};
    }
    return{ok:true,json:async()=>data};
   };
   const view=runtime('src/components/business-documents.tsx');view.render('BusinessDocuments',props);view.flush();await settle();
   button(view.render('BusinessDocuments',props),'Manage documents').props.onClick();button(view.render('BusinessDocuments',props),'Submit document').props.onClick();
   let tree=view.render('BusinessDocuments',props);
   find(tree,'select').props.onChange({target:{value:'BUSINESS_LICENSE'}});
   tree=view.render('BusinessDocuments',props);
   assert.equal(find(tree,'select').props.value,'BUSINESS_LICENSE');
   // Real file clearing is verified by the browser workflow, not this element harness.
   find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:fields()});await settle();
   tree=view.render('BusinessDocuments',props);
   assert.equal(button(tree,'Send for review').props.disabled,true);
   assert.equal(find(tree,'input',node=>node.props.name==='file').props.disabled,true);
   assert.equal(button(tree,'Resume draft'),undefined);
   find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:fields()});await settle();
   assert.equal(calls.filter(call=>call==='POST').length,1);
   button(tree,'Refresh documents').props.onClick();await settle();
   tree=view.render('BusinessDocuments',props);
   assert.equal(calls.filter(call=>call==='POST').length,1);
   if(committedBeforeFailure){assert.equal(find(tree,'form'),undefined);assert.equal(find(tree,'Text',node=>node.props.message==='Document submitted for review.'),undefined);assert.ok(find(tree,'Text',node=>node.props.message==='Submitted documents'));}
   else{
    assert.equal(button(tree,'Send for review').props.disabled,true);assert.ok(button(tree,'Resume draft'));
    button(tree,'Resume draft').props.onClick();tree=view.render('BusinessDocuments',props);assert.equal(button(tree,'Send for review').props.disabled,false);
   }
  }
 }finally{globalThis.fetch=originalFetch;globalThis.FormData=originalData;}
});

test('Dispatch submits each selected required type and Account keeps all three pending states',async()=>{
 const oldFetch=globalThis.fetch,oldData=globalThis.FormData,calls=[],data=documents();
 class TestFormData{constructor(values){this.values=new Map(values instanceof Map?values:[]);}get(key){return this.values.get(key)||null;}set(key,value){this.values.set(key,value);}}
 globalThis.FormData=TestFormData;
 globalThis.fetch=async(_path,options={})=>{if(options.method==='POST'){const command=JSON.parse(options.body.get('command'));calls.push(command);data.requests.push({...request(),id:requestId.slice(0,-1)+calls.length,type:command.verificationType});data.subjects[0].allowedTypes=data.subjects[0].allowedTypes.filter(type=>type!==command.verificationType);return{ok:true,json:async()=>({ok:true,id:requestId.slice(0,-1)+calls.length})};}return{ok:true,json:async()=>data};};
 const button=(tree,label)=>find(tree,'button',node=>find(node,'Text',text=>text.props.message===label)),props={workspaceId,canManage:true,verificationRequired:true,activation:true};
 try{
  const view=runtime('src/components/business-documents.tsx');view.render('BusinessDocuments',props);view.flush();await settle();
  for(const type of contract.businessDocumentTypes){
   let tree=view.render('BusinessDocuments',props);button(tree,'Submit document').props.onClick();tree=view.render('BusinessDocuments',props);
   const dialog=find(tree,'dialog');assert.ok(find(dialog,'strong',node=>node.props.children===data.name));assert.ok(find(dialog,'span',node=>Array.isArray(node.props.children)&&node.props.children.join('')===`@${data.handle}`));
   find(tree,'select').props.onChange({target:{value:type}});tree=view.render('BusinessDocuments',props);
   find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:new Map([['verificationType',type],['documentName','Current '+type],['file',new File(['proof'],'proof.pdf',{type:'application/pdf'})]])});await settle();
   assert.equal(calls.at(-1).verificationType,type,'activation does not force the licence category');
  }
  const tree=view.render('BusinessDocuments',{...props,activation:false});assert.equal(nodes(tree).filter(node=>node.type==='span'&&node.props.children==='Awaiting review').length,3);assert.equal(find(tree,'Text',node=>node.props.message==='Optional verification'),undefined);assert.equal(find(tree,'dialog').props['aria-hidden'],true);assert.equal(find(tree,'form'),undefined);assert.equal(calls.length,3);
 }finally{globalThis.fetch=oldFetch;globalThis.FormData=oldData;}
});
test('missing owner name directs identity to the existing private Account task and leaves other documents submit-ready',async()=>{
 const old=globalThis.fetch,data=documents();data.managerName='';const posts=[];globalThis.fetch=async(_path,options={})=>{if(options.method==='POST')posts.push(options);return{ok:true,json:async()=>data};};
 const props={workspaceId,canManage:true,verificationRequired:true,activation:true},button=(tree,label)=>find(tree,'button',node=>find(node,'Text',text=>text.props.message===label));
 try{
  const view=runtime('src/components/business-documents.tsx');view.render('BusinessDocuments',props);view.flush();await settle();button(view.render('BusinessDocuments',props),'Submit document').props.onClick();let tree=view.render('BusinessDocuments',props);
  assert.equal(find(tree,'input',node=>node.props.name==='file').props.disabled,true);assert.equal(button(tree,'Send for review').props.disabled,true);
  assert.equal(find(tree,'a',node=>node.props.href==='/app/business/account?edit=personal#business-documents').props.href,'/app/business/account?edit=personal#business-documents');
  find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:new Map()});await settle();assert.equal(posts.length,0);
  find(tree,'select').props.onChange({target:{value:'BUSINESS_LICENSE'}});tree=view.render('BusinessDocuments',props);assert.equal(find(tree,'input',node=>node.props.name==='file').props.disabled,false);assert.equal(button(tree,'Send for review').props.disabled,false);
 }finally{globalThis.fetch=old;}
});
test('web team document summary has no management, file or request history controls',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>documents(false)});
 try{const view=runtime('src/components/business-documents.tsx');view.render('BusinessDocuments',{workspaceId,canManage:false});view.flush();await settle();const tree=view.render('BusinessDocuments',{workspaceId,canManage:false});assert.ok(find(tree,'BusinessDocumentBadges'));assert.equal(find(tree,'dialog'),undefined);assert.equal(find(tree,'a'),undefined);assert.equal(find(tree,'form'),undefined);assert.equal(nodes(tree).filter(n=>n.type==='button').length,1);assert.ok(find(tree,'button',n=>find(n,'Text',t=>t.props.message==='Refresh documents')));}finally{globalThis.fetch=old;}
});
function nativePorts(value,account,selection,reload){return{
 'expo-router':{router:{push(){}}},
 './date-picker':{DatePicker:'DatePicker'},'./app-icon':{AppIcon:'AppIcon'},
 '../api/response':{ApiError},
 'react-native':{ActivityIndicator:'ActivityIndicator',Text:'Text',View:'View',StyleSheet:{create:value=>value}},
 '../session/provider':{useAccount:()=>account},'../hooks/account-query':{useAccountQuery:()=>({data:value,error:'',loading:false,reloadConfirmed:reload,reload:async()=>{}})},
 '../localization/provider':{useLanguage:()=>({t:key=>key})},'./ui':{Button:'Button',Copy:'Copy',ErrorText:'ErrorText',Field:'Field',palette:{}},'./choices':{Choices:'Choices'},
 './submitted-documents':{SubmittedDocuments:'SubmittedDocuments'},'./document-upload-view':{DocumentUploadView:'DocumentUploadView'},
 './private-file':{FilePicker:'FilePicker',PrivateFile:'PrivateFile',uploadBody:(command,file)=>({command,file}),useFileSelection:()=>selection}
 };}
test('native owner document submission sends only the workspace-scoped command and retries the saved read once',async()=>{
 const value=documents(),calls=[],selection={file:null,setFile(file){this.file=file;}};let reads=0,fail=true;
 const view=runtime('apps/mobile/src/components/business-documents.tsx',nativePorts(value,{request:async(path,body)=>{calls.push({path,body});return{ok:true};}},selection,async()=>{reads++;return!fail;}));
 let tree=view.render('BusinessDocuments',{workspaceId,canManage:true});
 const task=nodes(tree).find(node=>typeof node.type==='function'&&node.type.name==='Submit');assert.ok(task);
 tree=view.renderComponent(task.type,task.props);assert.equal(find(tree,'Field'),undefined);find(tree,'Button',n=>n.props.message==='Submit document').props.onPress();tree=view.renderComponent(task.type,task.props);
 assert.ok(find(tree,'DocumentUploadView'));find(tree,'Choices').props.onChange('BUSINESS_LICENSE');find(tree,'Field').props.onChangeText('Reviewed license');selection.file={name:'license.pdf',type:'application/pdf',size:100};tree=view.renderComponent(task.type,task.props);await find(tree,'Button',n=>n.props.message==='Send for review').props.onPress();await settle();
 assert.equal(calls.length,1);assert.deepEqual(calls[0],{path:`/api/business-workspaces/${workspaceId}/documents`,body:{command:{verificationType:'BUSINESS_LICENSE',documentName:'Reviewed license',expiresOn:''},file:{name:'license.pdf',type:'application/pdf',size:100}}});
 tree=view.renderComponent(task.type,task.props);assert.equal(find(tree,'Field'),undefined);fail=false;await find(tree,'Button',n=>n.props.message==='Reload saved change').props.onPress();await settle();assert.equal(calls.length,1);assert.equal(reads,2);
});
test('native team receives only safe badges, and foreign or owner-only metadata cannot render',()=>{
 const account={request:async()=>{throw Error('no request expected');}},selection={file:null,setFile(){}};
 let view=runtime('apps/mobile/src/components/business-documents.tsx',nativePorts(documents(false),account,selection,async()=>true)),tree=view.render('BusinessDocuments',{workspaceId,canManage:false,summary:true});assert.ok(find(tree,'BusinessDocumentBadges'));assert.equal(find(tree,'PrivateFile'),undefined);assert.equal(nodes(tree).some(n=>typeof n.type==='function'&&n.type.name==='Submit'),false);
 const malformed=documents(false);malformed.requests.push(request());view=runtime('apps/mobile/src/components/business-documents.tsx',nativePorts(malformed,account,selection,async()=>true));tree=view.render('BusinessDocuments',{workspaceId,canManage:false,summary:true});assert.equal(find(tree,'BusinessDocumentBadges'),undefined);assert.ok(find(tree,'ErrorText',n=>n.props.message==='Could not load workspace details. Please try again.'));assert.equal(JSON.stringify(tree).includes('license.pdf'),false);
});
test('native business verification reads the overview before opening its bounded history',()=>{
 const account={request:async()=>{throw Error('no file expected');}},paths=[];
 const ports=nativePorts(documents(),account,{file:null,setFile(){}},async()=>true);
 const first=Array.from({length:10},(_,index)=>({...request(),id:requestId.slice(0,-2)+String(index).padStart(2,'0'),name:`Proof ${index}`}));
 ports['../hooks/account-query']={useAccountQuery:path=>{
  const query=new URL(path,'http://localhost').searchParams,page=Number(query.get('page'));
  paths.push(query.toString());
  const data=page?{workspaceId,page,hasNext:page===1,requests:page===1?first:[{...request(),name:'Older proof'}]}:documents();
  return {data,error:'',loading:false};
 }};
 const view=runtime('apps/mobile/src/components/business-documents.tsx',ports);
 const overview=view.render('BusinessDocuments',{workspaceId,canManage:true});
 assert.deepEqual(paths,['view=summary']);
 const task=find(overview,'SubmittedDocuments').props.children;
 const current=view.renderComponent(task.type,task.props);
 assert.ok(find(current,'Text',node=>node.props.children==='Proof 0'));
 find(current,'Button',node=>node.props.message==='Next').props.onPress();
 const older=view.renderComponent(task.type,task.props);
 assert.equal(find(older,'Text',node=>node.props.children==='Proof 0'),undefined);
 assert.ok(find(older,'Text',node=>node.props.children==='Older proof'));
 assert.deepEqual(paths,['view=summary','view=history&page=1','view=history&page=2']);
});
test('native business activation displays all requirements and keeps every allowed upload category',()=>{
 const value=documents(),selection={file:null,setFile(file){this.file=file;}},view=runtime('apps/mobile/src/components/business-documents.tsx',nativePorts(value,{},selection,async()=>true)),props={workspaceId,canManage:true,verificationRequired:true,activation:true};
 let tree=view.render('BusinessDocuments',props);for(const type of contract.businessDocumentTypes)assert.ok(find(tree,'Text',node=>node.props.children===contract.businessDocumentLabel(type)));
 const task=nodes(tree).find(node=>typeof node.type==='function'&&node.type.name==='Submit');assert.ok(task);assert.equal(task.props.licenceOnly,undefined);
 let form=view.renderComponent(task.type,task.props);find(form,'Button',node=>node.props.message==='Submit document').props.onPress();form=view.renderComponent(task.type,task.props);assert.deepEqual(find(form,'Choices').props.options.map(option=>option.id),contract.businessDocumentTypes);
 value.requests.push(request());value.subjects[0].allowedTypes=value.subjects[0].allowedTypes.filter(type=>type!=='BUSINESS_LICENSE');tree=view.render('BusinessDocuments',props);assert.ok(find(tree,'Text',node=>node.props.children==='Awaiting review'));assert.equal(find(tree,'Copy',node=>node.props.message==='Optional verification'),undefined);assert.ok(nodes(tree).some(node=>typeof node.type==='function'&&node.type.name==='Submit'),'other missing documents remain submit-ready');
});
test('shipper/broker directory and optional document task labels have native-language copy',()=>{
 const keys=['Shared with','Business partners','Find businesses','Name, manager or @username','Business owner National ID','Shipper / broker documents','Shipper / broker account','Search businesses','No businesses match this search.','Review is optional. Transport Providers can find and share Capacity with your account without documents. Approved documents add trust badges. Fees are paid offline.','Could not load workspace details. Please try again.','Account details changed','More information requested','Expires on (optional)','That username is already in use. Choose another.','Use 2–64 lowercase letters, numbers, underscores or hyphens for your username.','Enter a public account name of up to 140 characters.','Enter a public name and username.'];
 for(const locale of ['am','om']){const messages=JSON.parse(readFileSync(`src/lib/i18n/messages/${locale}.json`,'utf8'));for(const key of keys)assert.ok(typeof messages[key]==='string'&&messages[key].trim()&&messages[key]!==key,locale+':'+key);}
});
test('business document subject and review type labels use role language without exposing storage enums',()=>{
 const source=readFileSync('src/app/admin/reviews/page.tsx','utf8');assert.ok(source.includes("BUSINESS_WORKSPACE:'Business workspace'"));assert.ok(source.includes("?businessDocumentLabel(request.verification_type)"));assert.equal(source.includes("request.subject_type.replaceAll"),false);assert.equal(source.includes("request.verification_type.replaceAll"),false);
 assert.equal(contract.businessDocumentLabel('IDENTITY'),'Business owner National ID');assert.equal(contract.businessDocumentLabel('UNRECOGNIZED'),'Document');
});

test('web document history is a focused sibling and Close keeps the current file form mounted until explicit Cancel',async()=>{
 const previous=globalThis.fetch;globalThis.fetch=async()=>({ok:true,json:async()=>documents()});
 const props={workspaceId,canManage:true},button=(tree,label)=>find(tree,'button',node=>find(node,'Text',text=>text.props.message===label));
 try{
  const view=runtime('src/components/business-documents.tsx');view.render('BusinessDocuments',props);view.flush();await settle();let tree=view.render('BusinessDocuments',props);
  button(tree,'Manage documents').props.onClick();tree=view.render('BusinessDocuments',props);assert.equal(find(tree,'h3',node=>find(node,'Text',text=>text.props.message==='Submitted documents')),undefined);
  button(tree,'Submit document').props.onClick();tree=view.render('BusinessDocuments',props);const form=find(tree,'form');assert.equal(form.props.hidden,false);
  find(tree,'Localized',node=>node.props['aria-label']==='Close').props.onClick();tree=view.render('BusinessDocuments',props);assert.equal(find(tree,'dialog').props['aria-hidden'],true);assert.ok(find(tree,'form'));
  button(tree,'Manage documents').props.onClick();tree=view.render('BusinessDocuments',props);assert.equal(find(tree,'form').props.hidden,false);
  button(tree,'Business documents').props.onClick();tree=view.render('BusinessDocuments',props);assert.equal(find(tree,'form').props.hidden,true);assert.ok(button(tree,'Resume draft'));
  button(tree,'Submitted documents').props.onClick();tree=view.render('BusinessDocuments',props);assert.ok(find(tree,'h3',node=>find(node,'Text',text=>text.props.message==='Submitted documents')));assert.equal(find(tree,'form').props.hidden,true);
  button(tree,'Business documents').props.onClick();tree=view.render('BusinessDocuments',props);button(tree,'Resume draft').props.onClick();tree=view.render('BusinessDocuments',props);assert.equal(find(tree,'form').props.hidden,false);
  button(tree,'Cancel').props.onClick();tree=view.render('BusinessDocuments',props);assert.equal(find(tree,'form'),undefined);
 }finally{globalThis.fetch=previous;}
});

test('business document history fetches a page only when opened and returns to the first page on reopen',async()=>{
 const previous=globalThis.fetch,calls=[];
 const first=Array.from({length:10},(_,index)=>({...request(),id:requestId.slice(0,-2)+String(index).padStart(2,'0'),name:`Proof ${index}`}));
 const older={...request(),id:requestId.slice(0,-2)+'10',name:'Older proof'};
 globalThis.fetch=async path=>{
  const query=new URL(path,'http://localhost').searchParams;
  const page=Number(query.get('page'));
  calls.push(query.toString());
  return {ok:true,json:async()=>page?{workspaceId,page,hasNext:page===1,requests:page===1?first:[older]}:documents()};
 };
 const props={workspaceId,canManage:true},button=(tree,label)=>find(tree,'button',node=>find(node,'Text',copy=>copy.props.message===label));
 const view=runtime('src/components/business-documents.tsx'),render=()=>view.render('BusinessDocuments',props);
 const load=async()=>{render();view.flush();await settle();return render();};
 try{
  const account=await load();
  assert.deepEqual(calls,['view=summary']);
  button(account,'Manage documents').props.onClick();
  button(render(),'Submitted documents').props.onClick();
  assert.equal(nodes(await load()).filter(node=>node.type==='article').length,10);
  button(render(),'Next').props.onClick();
  const second=await load();
  assert.ok(find(second,'h4',node=>node.props.children==='Older proof'));
  assert.equal(button(second,'Next').props.disabled,true);
  button(second,'Previous').props.onClick();
  const again=await load();
  assert.ok(find(again,'h4',node=>node.props.children==='Proof 0'));
  button(again,'Next').props.onClick();
  find(await load(),'Localized',node=>node.props['aria-label']==='Close').props.onClick();
  await load();
  button(render(),'Manage documents').props.onClick();
  button(render(),'Submitted documents').props.onClick();
  assert.ok(find(await load(),'h4',node=>node.props.children==='Proof 0'));
  assert.deepEqual(calls,['view=summary','view=history&page=1','view=history&page=2','view=history&page=1','view=history&page=2','view=history&page=1']);
  assert.throws(()=>contract.parseBusinessDocumentHistory({workspaceId,page:2,hasNext:true,requests:[older]},workspaceId,2));
  assert.throws(()=>contract.parseBusinessDocumentHistory({workspaceId,page:2,hasNext:false,requests:[{...older,subjectId:older.id}]},workspaceId,2));
 }finally{globalThis.fetch=previous;}
});

test('a document acknowledgement cannot claim submission success until the exact request appears in authorized history',async()=>{
 const previousFetch=globalThis.fetch,previousData=globalThis.FormData,data=documents();let posts=0;
 class TestFormData{constructor(values){this.values=new Map(values instanceof Map?values:[]);}get(key){return this.values.get(key)||null;}set(key,value){this.values.set(key,value);}}
 globalThis.FormData=TestFormData;globalThis.fetch=async(_path,options={})=>options.method==='POST'?(posts++,{ok:true,json:async()=>({ok:true,id:requestId})}):{ok:true,json:async()=>data};
 const props={workspaceId,canManage:true},button=(tree,label)=>find(tree,'button',node=>find(node,'Text',text=>text.props.message===label));
 try{const view=runtime('src/components/business-documents.tsx');view.render('BusinessDocuments',props);view.flush();await settle();let tree=view.render('BusinessDocuments',props);button(tree,'Manage documents').props.onClick();tree=view.render('BusinessDocuments',props);button(tree,'Submit document').props.onClick();tree=view.render('BusinessDocuments',props);find(tree,'select').props.onChange({target:{value:'BUSINESS_LICENSE'}});tree=view.render('BusinessDocuments',props);
  find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:new Map([['verificationType','BUSINESS_LICENSE'],['documentName','Current license'],['file',new File(['proof'],'proof.pdf',{type:'application/pdf'})]])});await settle();tree=view.render('BusinessDocuments',props);assert.ok(button(tree,'Reload saved change'));assert.equal(find(tree,'form'),undefined);assert.equal(find(tree,'Text',node=>node.props.message==='Document submitted for review.'),undefined);assert.equal(posts,1);
  button(tree,'Reload saved change').props.onClick();await settle();tree=view.render('BusinessDocuments',props);assert.ok(button(tree,'Reload saved change'));assert.equal(posts,1);
  data.requests.push(request());data.subjects[0].allowedTypes=data.subjects[0].allowedTypes.filter(type=>type!=='BUSINESS_LICENSE');button(tree,'Reload saved change').props.onClick();await settle();tree=view.render('BusinessDocuments',props);assert.equal(button(tree,'Reload saved change'),undefined);assert.ok(find(tree,'Text',node=>node.props.message==='Document submitted for review.'));assert.equal(posts,1);
 }finally{globalThis.fetch=previousFetch;globalThis.FormData=previousData;}
});

test('web document HTTP 408 holds one upload until explicit scoped readback; HTTP 400 remains correctable',async()=>{
 const previousFetch=globalThis.fetch,previousData=globalThis.FormData;
 class TestFormData{constructor(values){this.values=new Map(values instanceof Map?values:[]);}get(key){return this.values.get(key)||null;}set(key,value){this.values.set(key,value);}}
 globalThis.FormData=TestFormData;
 const props={workspaceId,canManage:true},button=(tree,label)=>find(tree,'button',node=>find(node,'Text',copy=>copy.props.message===label));
 const fields=()=>new Map([['verificationType','BUSINESS_LICENSE'],['documentName','Timeout review'],['file',new File(['proof'],'timeout.pdf',{type:'application/pdf'})]]);
 try{
  for(const scenario of [{status:408,committed:false},{status:408,committed:true},{status:400,committed:false}]){
   const data=documents(),calls=[];let failedRead=false;
   globalThis.fetch=async(_path,options={})=>{
    calls.push(options.method||'GET');
    if(options.method==='POST'){
     if(scenario.committed&&!data.requests.length){data.requests.push({...request(),name:'Timeout review'});data.subjects[0].allowedTypes=data.subjects[0].allowedTypes.filter(type=>type!=='BUSINESS_LICENSE');}
     return{ok:false,status:scenario.status,json:async()=>({error:{message:scenario.status===400?'Correct the document name.':'Request timed out.'}})};
    }
    if(failedRead)return{ok:false,status:503,json:async()=>({error:{message:'Unavailable'}})};
    return{ok:true,json:async()=>data};
   };
   const view=runtime('src/components/business-documents.tsx');view.render('BusinessDocuments',props);view.flush();await settle();button(view.render('BusinessDocuments',props),'Manage documents').props.onClick();button(view.render('BusinessDocuments',props),'Submit document').props.onClick();let tree=view.render('BusinessDocuments',props);find(tree,'select').props.onChange({target:{value:'BUSINESS_LICENSE'}});tree=view.render('BusinessDocuments',props);
   find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:fields()});await settle();tree=view.render('BusinessDocuments',props);
   assert.equal(calls.filter(method=>method==='POST').length,1);
   if(scenario.status===400){assert.equal(button(tree,'Send for review').props.disabled,false);assert.equal(button(tree,'Resume draft'),undefined);continue;}
   assert.equal(button(tree,'Send for review').props.disabled,true);assert.equal(find(tree,'input',node=>node.props.name==='file').props.disabled,true);
   find(tree,'form').props.onSubmit({preventDefault(){},currentTarget:fields()});await settle();assert.equal(calls.filter(method=>method==='POST').length,1);
   failedRead=true;button(tree,'Refresh documents').props.onClick();await settle();tree=view.render('BusinessDocuments',props);assert.equal(button(tree,'Send for review').props.disabled,true);assert.equal(button(tree,'Resume draft'),undefined);
   failedRead=false;button(tree,'Refresh documents').props.onClick();await settle();tree=view.render('BusinessDocuments',props);assert.equal(calls.filter(method=>method==='POST').length,1);assert.equal(find(tree,'Text',node=>node.props.message==='Document submitted for review.'),undefined);
   if(scenario.committed){assert.equal(find(tree,'form'),undefined);assert.ok(find(tree,'Text',node=>node.props.message==='Submitted documents'));}
   else{assert.equal(button(tree,'Send for review').props.disabled,true);button(tree,'Resume draft').props.onClick();assert.equal(button(view.render('BusinessDocuments',props),'Send for review').props.disabled,false);}
  }
 }finally{globalThis.fetch=previousFetch;globalThis.FormData=previousData;}
});

test('web and mobile keep the original approval visible and send only the selected renewal',async()=>{
 const data=documents(),props={workspaceId,canManage:true,verificationRequired:true},expiry='2096-02-28',later='2096-02-29';
 for(const document of data.documents){document.verified=true;if(document.type==='BUSINESS_LICENSE')document.expiresOn=expiry;}
 data.subjects[0].badges=data.documents;data.subjects[0].allowedTypes=[];
 const posts=[],originalFetch=globalThis.fetch,originalData=globalThis.FormData;
 const expected={verificationType:'BUSINESS_LICENSE',documentName:'Business license',expiresOn:later,renewingExpiresOn:expiry};
 class TestFormData{constructor(values){this.values=new Map(values instanceof Map?values:[]);}get(key){return this.values.get(key)||null;}set(key,value){this.values.set(key,value);}}
 globalThis.FormData=TestFormData;
 globalThis.fetch=async(path,options={})=>{
  if(options.method==='POST'){
   posts.push(JSON.parse(options.body.get('command')));
   data.requests=[{...request(),expiresOn:later}];
   return {ok:true,json:async()=>({ok:true,id:requestId})};
  }
  return {ok:true,json:async()=>data};
 };
 try{
  const web=runtime('src/components/business-documents.tsx'),render=()=>web.render('BusinessDocuments',props);
  render();web.flush();await settle();
  const renew=tree=>find(tree,'button',node=>find(node,'Text',n=>n.props.message==='Renew'));
  renew(render()).props.onClick();
  const upload=render();
  assert.equal(find(upload,'select'),undefined);
  assert.equal(find(upload,'DatePicker').props.min,later);
  assert.equal(find(upload,'DatePicker').props.required,true);
  const file=new File(['proof'],'renewal.pdf',{type:'application/pdf'});
  find(upload,'form').props.onSubmit({preventDefault(){},currentTarget:new Map([['file',file],['expiresOn',later]])});
  await settle();
  assert.deepEqual(posts,[expected]);
  assert.equal(renew(render()),undefined);
  assert.equal(contract.businessVerificationReview(data).approved,true);
  data.requests=[];
  const selection={file:{name:'renewal.pdf',type:'application/pdf',size:120},setFile(file){this.file=file;}};
  const account={request:async(_path,body)=>{posts.push(body.command);return{ok:true,id:requestId};}};
  const app=runtime('apps/mobile/src/components/business-documents.tsx',nativePorts(data,account,selection,async()=>true));
  find(app.render('BusinessDocuments',props),'Button',button=>button.props.message==='Renew').props.onPress();
  const submit=nodes(app.render('BusinessDocuments',props)).find(node=>typeof node.type==='function'&&node.type.name==='Submit');
  const nativeForm=()=>app.renderComponent(submit.type,submit.props);
  assert.equal(find(nativeForm(),'Choices'),undefined);
  const picker=find(nativeForm(),'DatePicker');assert.equal(picker.props.min,later);picker.props.onChange(later);
  find(nativeForm(),'Button',button=>button.props.message==='Send for review').props.onPress();await settle();
  assert.deepEqual(posts,[expected,expected]);
 }finally{globalThis.fetch=originalFetch;globalThis.FormData=originalData;}
});
