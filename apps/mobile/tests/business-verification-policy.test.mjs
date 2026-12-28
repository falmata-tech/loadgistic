import {formatWeekdayDate} from '../../../src/lib/date-calendar.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as contract from '../../../src/lib/business-directory/client-contract.js';

const workspace='6141bbf0-57c9-4b85-9f3e-d69a88e60f11';
const documentTypes=['IDENTITY','BUSINESS_LICENSE','BUSINESS_ADDRESS'];
function center(approved=[],canManage=true){
 const documents=documentTypes.map(type=>({type,verified:approved.includes(type),expired:false,reviewedAt:null,expiresOn:null}));
 return {id:workspace,workspaceId:workspace,name:'Pilot business workspace',handle:'pilot-business-workspace',managerName:'Owner',canManage,documents,
  subjects:canManage?[{id:workspace,kind:'BUSINESS_WORKSPACE',name:'Pilot business workspace',allowedTypes:documentTypes.filter(type=>!approved.includes(type)),pending:0,badges:documents,vehicles:[]}]:[],requests:[]};
}
function fixture(data,{error='',refreshing=false}={}){
 const effects=[],calls=[];let query={data,error,refreshing,loading:false,reload(){},reloadConfirmed:async()=>true};
 const element=(type,props,key)=>({type,key,props:props||{}});
 const imports={
  react:{useState:initial=>[initial,()=>{}],useEffect:callback=>effects.push(callback)},'../../../../src/lib/date-calendar.js':{formatWeekdayDate},'react/jsx-runtime':{jsx:element,jsxs:element},
  'react-native':{Text:'Text',View:'View',StyleSheet:{create:value=>value}},'expo-router':{router:{}},
  '../session/provider':{useAccount:()=>({session:{user:{id:'owner'}}})},'../hooks/account-query':{useAccountQuery:()=>query},
  '../localization/provider':{useLanguage:()=>({t:message=>message})},'./ui':{Button:'Button',Copy:'Copy',ErrorText:'ErrorText',LoadingSpinner:'LoadingSpinner',LoadingSkeleton:'LoadingSkeleton',palette:{}},
  './app-icon':{AppIcon:'AppIcon'},'./choices':{},'./document-upload-view':{},'./date-picker':{},'./private-file':{},
  './submitted-documents':{SubmittedDocuments:'SubmittedDocuments'},'./business-directory':{BusinessDocumentBadges:'BusinessDocumentBadges'},'../../../../src/lib/business-directory/client-contract.js':contract,'../api/response':{}
 };
 const source=readFileSync(new URL('../src/components/business-documents.tsx',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,exports={};
 new Function('require','exports',code)(name=>{assert.ok(name in imports,name);return imports[name];},exports);
 return {calls,query,render(props={}){effects.length=0;return exports.BusinessDocuments({workspaceId:workspace,canManage:data.canManage,verificationRequired:true,activation:true,onApproved:()=>calls.push('approved'),...props});},flush(){for(const callback of effects.splice(0))callback();}};
}
const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
const text=value=>nodes(value).flatMap(node=>{const children=[node.props?.children].flat(Infinity);return children.every(value=>typeof value==='string'||typeof value==='number')?[children.join('')]:[];});

for(const approved of [[],['BUSINESS_LICENSE'],['IDENTITY','BUSINESS_LICENSE']])test(`native activation requires all three documents with ${approved.length} currently approved`,()=>{
 const f=fixture(center(approved)),tree=f.render();f.flush();
 assert.deepEqual(f.calls,[]);
 const rows=nodes(tree).filter(node=>node.props?.testID?.startsWith('business-document-'));
 assert.deepEqual(rows.map(row=>row.props.testID),documentTypes.map(type=>'business-document-'+type));
 assert.equal(text(tree).filter(value=>value==='Approved').length,approved.length);
 assert.ok(text(tree).includes('Business owner National ID'));
 assert.ok(text(tree).includes('Business location proof'));
 assert.ok(text(tree).includes('@pilot-business-workspace'));
 assert.equal(nodes(tree).some(node=>node.props.message==='Optional verification'),false);
 const submit=nodes(tree).find(node=>typeof node.type==='function'&&node.type.name==='Submit');
 assert.ok(submit);assert.equal('licenceOnly' in submit.props,false);
});

test('only a fresh all-approved review can reload native dispatch authority',()=>{
 const all=center(documentTypes),ready=fixture(all);ready.render();ready.flush();assert.deepEqual(ready.calls,['approved']);
 for(const state of [{error:'Review unavailable.'},{refreshing:true}]){
  const held=fixture(all,state);held.render();held.flush();assert.deepEqual(held.calls,[]);
 }
});

test('business document summary and readonly membership retain requirements without upload or private history',()=>{
 const readonly=fixture(center(['BUSINESS_LICENSE'],false));
 const tree=readonly.render({activation:false,summary:true});readonly.flush();
 assert.equal(nodes(tree).filter(node=>node.props?.testID?.startsWith('business-document-')).length,3);
 assert.equal(nodes(tree).some(node=>typeof node.type==='function'&&node.type.name==='Submit'),false);
 assert.equal(nodes(tree).some(node=>node.props.message==='Optional verification'),false);
 assert.deepEqual(readonly.calls,[]);
});

test('non-dispatch receiver document workflow keeps optional review separate',()=>{
 const f=fixture(center()),tree=f.render({activation:false,verificationRequired:false});f.flush();
 assert.ok(nodes(tree).some(node=>node.type==='BusinessDocumentBadges'));
 assert.ok(nodes(tree).some(node=>node.props.message==='Optional verification'));
 assert.equal(nodes(tree).some(node=>node.props?.testID?.startsWith('business-document-')),false);
 assert.deepEqual(f.calls,[]);
});
