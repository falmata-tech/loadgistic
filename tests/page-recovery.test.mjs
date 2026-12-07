import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
function load(path,ports){
 const input=ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(input,input.statements.filter(n=>!ts.isImportDeclaration(n))));
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const exports={},node=(type,props)=>({type,props});
 new Function('require',...Object.keys(ports),'exports',code)(()=>({jsx:node,jsxs:node}),...Object.values(ports),exports);
 return exports;
}
test('missing-page recovery offers the ordinary role-resolving entry and Support without retrying a missing record',()=>{
 const {PageRecovery}=load('src/components/page-recovery.tsx',{Link:'Link',Text:'Text',Logo:'Logo',LanguagePicker:'LanguagePicker',FileQuestion:'MissingIcon',TriangleAlert:'FailureIcon',Home:'Home',RefreshCw:'Refresh',Headphones:'Support',styles:{}});
 const tree=PageRecovery({missing:true});
 assert.deepEqual(nodes(tree).filter(n=>n.type==='Link').map(n=>n.props.href),['/login','/help']);
 assert.equal(nodes(tree).filter(n=>n.type==='button').length,0);
 assert.ok(nodes(tree).some(n=>n.type==='Text'&&n.props.message==='Page not found'));
});
test('page recovery retries only on request and never passes private error details to its view',()=>{
 let reset=0,refresh=0;
 const {default:PageError}=load('src/app/error.tsx',{React:{startTransition:fn=>fn()},useRouter:()=>({refresh:()=>refresh++}),PageRecovery:'Recovery'});
 const view=PageError({error:new Error('PRIVATE_PROVIDER_FAILURE_WITH_SECRET'),reset:()=>reset++});
 assert.equal(JSON.stringify(view).includes('PRIVATE_PROVIDER_FAILURE'),false);
 assert.equal(refresh,0);assert.equal(reset,0);
 view.props.onRetry();
 assert.equal(refresh,1);assert.equal(reset,1);
});

test('canonical Tracking turns scoped missing records into page recovery and lets transient failures retry',async()=>{
 const sessionId='3509695e-29ae-4824-8eb8-1cd367a7ebfb',missing=new Error('NOT_FOUND_PAGE');
 class TrackingSessionError extends Error{constructor(code){super(code);this.code=code;}}
 let failure=null,reads=0;
 const {default:page}=load('src/app/app/tracking/[sessionId]/page.tsx',{
  requireUser:async()=>({id:'current-owner',business_workspaces:[]}),
  trackingSessionId:{safeParse:input=>({success:input===sessionId})},
  trackingSessionService:()=>({detail:async(actor,id)=>{assert.equal(actor,'current-owner');assert.equal(id,sessionId);reads++;if(failure)throw failure;return {id};}}),
  TrackingSessionError,notFound:()=>{throw missing;},
  Text:'Text',Localized:'Localized',ArrowLeft:'ArrowLeft',styles:{},TrackingSessionManager:'TrackingSessionManager',Link:'Link',
 });
 await assert.rejects(page({params:Promise.resolve({sessionId:'invalid'})}),error=>error===missing);
 assert.equal(reads,0);
 for(const code of ['NOT_FOUND','FORBIDDEN','TRACKING_SESSION_NOT_FOUND','TRACKING_SESSION_FORBIDDEN','TRACKING_ACCESS_DENIED']){
  failure=new TrackingSessionError(code);
  await assert.rejects(page({params:Promise.resolve({sessionId})}),error=>error===missing);
 }
 failure=new TrackingSessionError('TRACKING_UNAVAILABLE');
 await assert.rejects(page({params:Promise.resolve({sessionId})}),error=>error===failure);
 failure=null;
 const valid=await page({params:Promise.resolve({sessionId})});
 assert.ok(nodes(valid).some(node=>node.type==='TrackingSessionManager'&&node.props.sessionId===sessionId));
 assert.ok(nodes(valid).some(node=>node.type==='Localized'&&node.props.as==='nav'&&node.props['aria-label']==='Tracking'));
 assert.ok(nodes(valid).some(node=>node.type==='Link'&&node.props.href==='/app/tracking'));
});
