import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import ts from 'typescript';
import {contentConsentForActor} from '../../../src/lib/privacy/content-policy-intent.js';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',version='2026-10-09';
const all=v=>!v||typeof v!=='object'?[]:Array.isArray(v)?v.flatMap(all):[v,...all(v.props?.children)];
const settle=async()=>{for(let n=0;n<10;n++)await Promise.resolve();};
function harness(initialActor=A){
 let cursor=0,effectCursor=0,actor=initialActor;const hooks=[],effects=[],requests=[];
 const react={useState(initial){const at=cursor++;if(!(at in hooks))hooks[at]=initial;return[hooks[at],v=>hooks[at]=typeof v==='function'?v(hooks[at]):v];},useCallback(fn,deps){const at=cursor++,old=hooks[at];if(!old||deps.some((v,n)=>!Object.is(v,old.deps[n])))hooks[at]={fn,deps};return hooks[at].fn;},useRef(initial){const at=cursor++;if(!(at in hooks))hooks[at]={current:initial};return hooks[at];},useEffect(create,deps){const at=effectCursor++,old=effects[at];if(!old||deps.some((item,n)=>!Object.is(item,old.deps[n])))effects[at]={deps,create,cleanup:old?.cleanup,pending:true};}};
 const account={get session(){return actor?{user:{id:actor}}:null;},request(path,body){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});requests.push({actor,path,body,resolve,reject});return promise;},async signOut(){actor=null;}};
 const node=(type,props)=>({type,props:props||{}}),ports={react,'react/jsx-runtime':{jsx:node,jsxs:node},'react-native':{Modal:'Modal',Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',View:'View',StyleSheet:{create:v=>v}},'../session/provider':{useAccount:()=>account},'../localization/provider':{useLanguage:()=>({t:m=>m})},'./ui':{Button:'Button',ErrorText:'ErrorText',LoadingSpinner:'LoadingSpinner',palette:{}},'./public-details':{ExternalButton:'ExternalButton'},'../../../../src/lib/privacy/content-policy-intent.js':{contentConsentForActor}};
 const compiled=ts.transpileModule(readFileSync(new URL('../src/components/content-policy-consent.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,exports={};new Function('require','exports',compiled)(key=>{assert.ok(key in ports,key);return ports[key];},exports);
 const render=()=>{cursor=effectCursor=0;exports.ContentPolicyConsent();for(const e of effects)if(e.pending){e.pending=false;e.cleanup?.();e.cleanup=e.create();}cursor=effectCursor=0;return all(exports.ContentPolicyConsent());};
 return{requests,render,setActor(v){actor=v;},unmount(){for(const e of effects)e.cleanup?.();}};
}
const find=(tree,type,p=()=>true)=>tree.find(n=>n.type===type&&p(n)),button=(tree,m)=>find(tree,'Button',n=>n.props.message===m),check=tree=>find(tree,'Pressable',n=>n.props.accessibilityRole==='checkbox'),reply=(actorId,accepted=false)=>({actorId,version,accepted});
test('first-use read failure offers guarded retry; save failure preserves the checked agreement',async()=>{
 const h=harness();let tree=h.render();await settle();tree=h.render();assert.equal(find(tree,'Modal').props.visible,true);assert.ok(find(tree,'LoadingSpinner'));assert.equal(check(tree),undefined);assert.equal(button(tree,'Accept and continue'),undefined);assert.equal(button(tree,'Sign out'),undefined);assert.equal(h.requests.length,1);
 h.requests[0].reject(Error('Network details'));await settle();tree=h.render();assert.ok(find(tree,'ErrorText',n=>n.props.message==='The terms could not be loaded. Try again.'));assert.ok(button(tree,'Try again'));assert.equal(check(tree).props.disabled,true);
 button(tree,'Accept and continue').props.onPress();check(tree).props.onPress();assert.equal(h.requests.length,1);
 const retry=button(tree,'Try again');retry.props.onPress();retry.props.onPress();tree=h.render();assert.equal(h.requests.length,2);assert.equal(button(tree,'Try again'),undefined);assert.ok(find(tree,'LoadingSpinner'));
 h.requests[1].resolve(reply(A));await settle();tree=h.render();assert.equal(check(tree).props.disabled,false);check(tree).props.onPress();tree=h.render();const save=button(tree,'Accept and continue');save.props.onPress();save.props.onPress();tree=h.render();assert.equal(h.requests.length,3);assert.deepEqual(h.requests[2].body,{version,accepted:true,actorId:A});assert.equal(button(tree,'Accept and continue').props.busy,true);
 h.requests[2].reject(Error('Uncertain response'));await settle();tree=h.render();assert.equal(check(tree).props['aria-checked'],true);assert.equal(button(tree,'Accept and continue').props.disabled,false);assert.equal(find(tree,'Modal').props.visible,true);assert.ok(find(tree,'ErrorText',n=>n.props.message==='The terms could not be accepted. Try again.'));
 button(tree,'Accept and continue').props.onPress();h.requests[3].resolve(reply(A,true));await settle();tree=h.render();assert.equal(find(tree,'Modal').props.visible,false);
});
test('malformed, foreign-actor and different-version reads never unlock consent',async()=>{
 for(const value of [null,{}, {accepted:true},reply(B,true),{...reply(A,true),version:'future-version'},{...reply(A),accepted:'true'}]){const h=harness();h.render();await settle();h.requests[0].resolve(value);await settle();const tree=h.render();assert.equal(find(tree,'Modal').props.visible,true);assert.equal(check(tree).props.disabled,true);assert.equal(button(tree,'Accept and continue').props.disabled,true);assert.ok(button(tree,'Try again'));}
});
test('old load or save completions cannot close another actor’s gate or clear its pending read',async()=>{
 const h=harness();h.render();await settle();h.setActor(B);let tree=h.render();await settle();tree=h.render();assert.equal(h.requests.length,2);h.requests[0].resolve(reply(A,true));await settle();tree=h.render();assert.equal(find(tree,'Modal').props.visible,true);assert.ok(find(tree,'LoadingSpinner'));assert.equal(check(tree),undefined);
 h.requests[1].resolve(reply(B));await settle();tree=h.render();check(tree).props.onPress();tree=h.render();button(tree,'Accept and continue').props.onPress();assert.equal(h.requests.length,3);
 h.setActor(A);tree=h.render();await settle();tree=h.render();assert.equal(h.requests.length,4);h.requests[2].resolve(reply(B,true));await settle();tree=h.render();assert.ok(find(tree,'LoadingSpinner'));assert.equal(find(tree,'Modal').props.visible,true);assert.equal(check(tree),undefined);
 h.requests[3].resolve(reply(A));await settle();tree=h.render();assert.equal(check(tree).props.disabled,false);assert.equal(check(tree).props['aria-checked'],false);assert.equal(button(tree,'Accept and continue').props.disabled,true);
});
test('accepted reads require no write; mismatched save replies retain the checked review',async()=>{
 const yes=harness();yes.render();await settle();yes.requests[0].resolve(reply(A,true));await settle();assert.equal(find(yes.render(),'Modal').props.visible,false);assert.equal(yes.requests.length,1);
 for(const value of [reply(B,true),{...reply(A,true),version:'other'},reply(A,false)]){const h=harness();h.render();await settle();h.requests[0].resolve(reply(A));await settle();let tree=h.render();check(tree).props.onPress();tree=h.render();button(tree,'Accept and continue').props.onPress();h.requests[1].resolve(value);await settle();tree=h.render();assert.equal(find(tree,'Modal').props.visible,true);assert.equal(check(tree).props['aria-checked'],true);assert.equal(button(tree,'Accept and continue').props.busy,false);}
});

test('signed-out startup and identity removal never read a null policy or open the gate',async()=>{const guest=harness(null);let tree=guest.render();await settle();assert.equal(find(tree,'Modal').props.visible,false);assert.equal(guest.requests.length,0);const active=harness();active.render();await settle();active.setActor(null);tree=active.render();await settle();assert.equal(find(tree,'Modal').props.visible,false);active.requests[0].resolve(reply(A,true));await settle();assert.equal(find(active.render(),'Modal').props.visible,false);});

test('a slow read keeps sign-out reachable while only a confirmed requirement presents terms',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const h=harness();h.render();await settle();h.render();
 t.mock.timers.tick(4100);
 const pending=h.render();
 assert.ok(button(pending,'Sign out'));
 assert.equal(check(pending),undefined);
 assert.equal(find(pending,'Text',node=>node.props.children==='Before you share'),undefined);
 h.requests[0].resolve(reply(A));await settle();
 const required=h.render();
 assert.equal(check(required).props['aria-checked'],false);
 assert.equal(button(required,'Accept and continue').props.disabled,true);
 h.unmount();
});

test('policy links leave a required consent modal and pending choice in place',async()=>{
 const h=harness();h.render();await settle();h.requests[0].resolve(reply(A));await settle();
 check(h.render()).props.onPress();const tree=h.render();
 assert.deepEqual(tree.filter(n=>n.type==='ExternalButton').map(n=>n.props.url),[
  'https://loadgistic.com/terms','https://loadgistic.com/legal/privacy','https://loadgistic.com/legal/delete-account'
 ]);
 assert.equal(check(tree).props['aria-checked'],true);
 assert.equal(find(tree,'Modal').props.visible,true);
 assert.equal(h.requests.length,1);
});
