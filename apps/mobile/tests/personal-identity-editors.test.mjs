import {providerStory} from '../../../src/lib/provider-story.js';
import {isNumericEmailOtp,normalizeManagedAuthEmail} from '../../../src/lib/auth-flow.js';
import {normalizePersonalName} from '../../../src/lib/personal-identity.js';
import {privatePartnersHref} from '../../../src/lib/partner-workspace.js';
import {addTransporterToNetworkHref,nativeNetworkDestination,withNetworkReturn} from '../src/navigation/network-return.ts';
import {customerAppLinkDestination,customerAppLinkHref,customerAppLinkTask} from '../src/navigation/customer-app-link.ts';
import {networkReturnIntent} from '../../../src/lib/network-return-intent.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {TRANSPORTER_KINDS,transporterKindLabel} from '../../../src/lib/transporter-kind.js';
import {TRANSPORTER_SIGNUP_GUIDANCE} from '../../../src/lib/transporter-signup-choices.js';
import {hasProviderHome,providerMarketContext,workspaceCapabilities,workspaceHome,workspaceRoleLabel} from '../src/navigation/destinations.ts';
import {parseBusinessContext} from '../src/api/business-workspaces.ts';

// Execute the actual screens/handlers with native hosts and HTTP substituted.
// SQL privacy/Storage authorization and device pixels are separate evidence.
function renderer(){
 const stores=new Map();let slots=[],cursor=0;
 const React={createElement:(type,props,...children)=>({type,key:props?.key,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment'};
 const hooks={useState:initial=>{const state=slots,index=cursor++;if(!(index in state))state[index]=typeof initial==='function'?initial():initial;return[state[index],value=>{state[index]=typeof value==='function'?value(state[index]):value;}];},useRef:initial=>{const index=cursor++;return slots[index]||(slots[index]={current:initial});},useMemo:compute=>compute(),useCallback:value=>value,useEffect(){}};
 function compile(path,values){values={PracticeLink:'PracticeLink',nativeNetworkDestination,withNetworkReturn,networkReturnIntent,privatePartnersHref,customerAppLinkDestination,customerAppLinkHref,customerAppLinkTask,...values};const parsed=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node)))),code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};const args={React,...hooks,...values};new Function(...Object.keys(args),'exports',code)(...Object.values(args),exports);return exports;}
 function resolve(tree,path='root'){if(Array.isArray(tree))return tree.map((child,index)=>resolve(child,`${path}/${index}`));if(!tree||typeof tree!=='object')return tree;if(typeof tree.type==='function'){const id=`${path}:${tree.type.name}:${tree.key||''}`;slots=stores.get(id)||[];stores.set(id,slots);cursor=0;return resolve(tree.type(tree.props),`${id}/content`);}return{...tree,props:{...tree.props,children:resolve(tree.props.children,`${path}/children`)}};}
 return{compile,render:(component,props={})=>resolve(React.createElement(component,props))};
}
const nodes=tree=>!tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];
const find=(tree,type,match=()=>true)=>nodes(tree).find(node=>node.type===type&&match(node));
const settle=async()=>{for(let index=0;index<8;index++)await Promise.resolve();};
const nativeComponents=Object.fromEntries(['ProviderCorridors','ActivityIndicator','LoadingSpinner','LoadingSkeleton','Redirect','Page','Title','Copy','Card','Button','ErrorText','View','Text','Pressable','Image','Field','Security','Profile','WorkspaceSection','WorkspaceFact','WorkspaceTabs','WorkspaceTaskHeader','WorkspaceTaskPane','WorkspaceAction','AppIcon','PublicImage','PublicCardImage','FilePicker','Switch'].map(name=>[name,name]));
const native={...nativeComponents,ExampleVisibilitySetting:'ExampleVisibilitySetting',useLocalSearchParams:()=>({})};
class ApiError extends Error{constructor(status){super('Synthetic access response');this.status=status;}}
const common={...native,transporterKindLabel,workspaceRoleLabel,normalizePersonalName,useAccount:()=>({busy:false,session:null}),useLocalSearchParams:()=>({setup:'provider'}),ApiError,hasProviderHome,providerMarketContext,workspaceCapabilities,workspaceHome,ProviderTruckSummary:'ProviderTruckSummary',TruckAuthorityBadges:'TruckAuthorityBadges',PlacePicker:'PlacePicker',emptyPlace:()=>({placeRef:'',label:''}),useLanguage:()=>({t:message=>message}),StyleSheet:{create:value=>value},apiOrigin:'https://local.test',useMarketplaceImage:path=>path?'https://local.test'+path:'',palette:{ink:'#0b1d3a'}};

const signupPorts={...common,TRANSPORTER_KINDS,transporterKindLabel,TRANSPORTER_SIGNUP_GUIDANCE};
const chooseTransporter=(tree,label)=>find(tree,'Pressable',node=>node.props.accessibilityRole==='radio'&&node.props.accessibilityLabel===label).props.onPress();
test('native onboarding requires a transporter category and submits it with the structured private identity',async()=>{
 const view=renderer(),requests=[],account={session:{state:'ONBOARDING',user:{id:'new-provider',username:'abdi-deliveries',usernameChosen:true}},request:async(path,body)=>{requests.push({path,body});},reload:async()=>account.session};
 const screen=view.compile('../src/screens/account.tsx',{...signupPorts,useAccount:()=>account}).default;let tree=view.render(screen);
 assert.equal(find(tree,'Button',node=>node.props.message==='Create account').props.disabled,true);
 for(const label of ['Multi Fleet Operator','Solo Owner Operator','Self-Managed Driver'])assert.ok(find(tree,'Pressable',node=>node.props.accessibilityLabel===label));
 chooseTransporter(tree,'Solo Owner Operator');tree=view.render(screen);
 find(tree,'Field',node=>node.props.message==='Account name').props.onChangeText('Abdi Deliveries');assert.equal(find(tree,'Field',node=>node.props.message==='Transporter profile username'),undefined);find(tree,'Field',node=>node.props.message==='First name').props.onChangeText('Abdi Ali');find(tree,'Field',node=>node.props.message==='Last / father name').props.onChangeText('Private Father');find(tree,'Field',node=>node.props.message==='Phone number').props.onChangeText('0911000000');
 tree=view.render(screen);assert.equal(find(tree,'Switch'),undefined);find(tree,'Button',node=>node.props.message==='Create account').props.onPress();await settle();assert.deepEqual(requests[0],{path:'/api/mobile/onboarding',body:{firstName:'Abdi Ali',lastName:'Private Father',phone:'0911000000',accountName:'Abdi Deliveries',handle:'abdi-deliveries',drivesTruck:true,applicationType:'TRANSPORT_PROVIDER',transporterType:'OWNER_OPERATOR'}});
});
test('native fleet signup keeps the personal username separate from the fleet public username',async()=>{
 const view=renderer(),requests=[],account={session:{state:'ONBOARDING',user:{id:'new-provider',username:'abdi-deliveries',usernameChosen:true}},request:async(path,body)=>requests.push(body),reload:async()=>account.session};const screen=view.compile('../src/screens/account.tsx',{...signupPorts,useAccount:()=>account}).default;
 let tree=view.render(screen);find(tree,'Field',node=>node.props.message==='Account name').props.onChangeText('Company draft');chooseTransporter(tree,'Multi Fleet Operator');
 tree=view.render(screen);const handle=find(tree,'Field',node=>node.props.message==='Transporter profile username');handle.props.onChangeText('abdi-deliveries');
 assert.equal(find(view.render(screen),'Button',node=>node.props.message==='Create account').props.disabled,true);
 handle.props.onChangeText('@AbdiFleet');find(tree,'Switch').props.onValueChange(true);
 tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='Account name').props.value,'Company draft');
 find(tree,'Button',node=>node.props.message==='Create account').props.onPress();await settle();
 assert.equal(requests[0].accountName,'Company draft');assert.equal('businessName'in requests[0],false);assert.equal(requests[0].drivesTruck,true);assert.equal(requests[0].handle,'abdifleet');assert.equal(requests[0].transporterType,'FLEET_TRANSPORTER');
});
test('saved native signup survives busy and stale-session refresh; retries read without provisioning twice',async()=>{
 const view=renderer(),writes=[];let reads=0;const account={busy:false,error:'This service is temporarily unavailable. Please try again.',session:{state:'ONBOARDING',user:{id:'new-driver'}},request:async(path,body)=>writes.push({path,body}),reload:async()=>{reads++;return account.session;}};const screen=view.compile('../src/screens/account.tsx',{...signupPorts,useAccount:()=>account}).default;
 let tree=view.render(screen);chooseTransporter(tree,'Self-Managed Driver');tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Create account').props.onPress();await settle();account.busy=true;view.render(screen);account.busy=false;tree=view.render(screen);assert.equal(find(tree,'Field'),undefined);assert.equal(find(tree,'Button',node=>node.props.message==='Create account'),undefined);assert.ok(find(tree,'Copy',node=>node.props.message==='Your account is saved. Try again to open your workspace.'));find(tree,'Button',node=>node.props.message==='Try again').props.onPress();await settle();assert.equal(writes.length,1);assert.equal(reads,2);
 account.session={state:'ONBOARDING',user:{id:'different-driver'}};tree=view.render(screen);assert.ok(find(tree,'Field',node=>node.props.message==='First name'),'A previous actor checkpoint cannot block a new account setup');
});
test('saved native fleet join retries only the session read after a stale refresh',async()=>{
 const view=renderer(),writes=[];let reads=0;const account={busy:false,error:'Temporary failure',session:{state:'JOIN_FLEET',user:{id:'joining-driver'}},request:async(path,body)=>{if(body){writes.push({path,body});return{ok:true};}return{invitations:[{id:'invitation',organization_name:'Company',driver_name:'First',can_accept:true}]};},reload:async()=>{reads++;return account.session;}};
 const screen=view.compile('../src/screens/account.tsx',{...common,useAccount:()=>account,useEffect:callback=>callback()}).default;view.render(screen);await settle();let tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Join fleet').props.onPress();await settle();account.busy=true;view.render(screen);account.busy=false;tree=view.render(screen);assert.equal(find(tree,'Button',node=>node.props.message==='Join fleet'),undefined);assert.ok(find(tree,'Copy',node=>node.props.message==='Your fleet membership is saved. Try again to open your workspace.'));find(tree,'Button',node=>node.props.message==='Try again').props.onPress();await settle();assert.deepEqual(writes,[{path:'/api/mobile/invitations',body:{invitationId:'invitation'}}]);assert.equal(reads,2);
});
function details(role='DRIVER',data={name:'Retained Historical Full Name',firstName:'Retained',lastName:'',phone:'0911000000',email:'local@example.test',publicCallbackPhone:'0922000000'},userExtra={}){
 const view=renderer(),requests=[];let focused=false,reloaded=0;const account={session:{user:{id:'local-account',role,...userExtra}},request:async(path,body)=>{if(!body)return data;requests.push({path,body});data={...data,...body};return {ok:true};},reload:async()=>{reloaded++;}};
 const screen=view.compile('../src/screens/account-details.tsx',{...common,useAccount:()=>account,useFocusEffect:callback=>{if(!focused){focused=true;callback();}}}).default;
 return{render:()=>{const tree=view.render(screen),edit=find(tree,'Button',node=>node.props.message==='Edit account details');if(edit){edit.props.onPress();return view.render(screen);}return tree;},requests,reloaded:()=>reloaded};
}
test('native account keeps historical full name private, never infers surname, and edits public phone independently',async()=>{
 const view=details();view.render();await settle();let tree=view.render();assert.equal(find(tree,'Field',node=>node.props.message==='Last / father name').props.value,'');assert.ok(find(tree,'Copy',node=>node.props.message==='Private full name'));
 find(tree,'Field',node=>node.props.message==='First name').props.onChangeText('Retained Compound');find(tree,'Field',node=>node.props.message==='Contact phone').props.onChangeText('');tree=view.render();find(tree,'Button',node=>node.props.message==='Save changes').props.onPress();await settle();assert.deepEqual(view.requests[0].body,{firstName:'Retained Compound',lastName:'',phone:'0911000000',publicCallbackPhone:''});assert.equal(view.reloaded(),1);assert.equal(Object.hasOwn(view.requests[0].body,'name'),false);
});
test('native company account has no Driver public callback control or command key',async()=>{
 const view=details('TRANSPORTER');view.render();await settle();const tree=view.render();assert.equal(find(tree,'Field',node=>node.props.message==='Contact phone'),undefined);assert.equal(find(tree,'Copy',node=>node.props.message==='Your first name appears on your profile.'),undefined);find(tree,'Button',node=>node.props.message==='Save changes').props.onPress();await settle();assert.deepEqual(view.requests[0].body,{firstName:'Retained',lastName:'',phone:'0911000000'});
});
test('native account retries only an authoritative read after an acknowledged save and retains the draft during failure',async()=>{
 const view=renderer(),writes=[];
 let focused=false,failedRead=false;
 let saved={name:'Current Name',firstName:'Current',lastName:'Name',phone:'0911000000',email:'review@example.test'};
 const account={session:{user:{id:'review',role:'DRIVER'}},request:async(_path,body)=>{
  if(body){writes.push(body);saved={...saved,...body};failedRead=true;return {ok:true};}
  if(failedRead)throw new ApiError(503);
  return saved;
 },reload:async()=>{}};
 const screen=view.compile('../src/screens/account-details.tsx',{...common,useAccount:()=>account,useFocusEffect:callback=>{if(!focused){focused=true;callback();}}}).default;
 const render=()=>view.render(screen),button=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 render();await settle();
 button(render(),'Edit account details').props.onPress();
 find(render(),'Field',node=>node.props.message==='Phone number').props.onChangeText('0911222222');
 button(render(),'Save changes').props.onPress();await settle();
 let tree=render();
 assert.equal(button(tree,'Save changes'),undefined);
 assert.equal(button(tree,'Cancel').props.disabled,true);
 assert.equal(find(tree,'Field',node=>node.props.message==='Phone number').props.value,'0911222222');
 assert.equal(find(tree,'ErrorText').props.message,'Your change was saved. Reload to see the latest details.');
 failedRead=false;
 button(tree,'Check saved details').props.onPress();await settle();
 tree=render();
 assert.equal(writes.length,1);
 assert.equal(find(tree,'WorkspaceFact',node=>node.props.message==='Phone number').props.value,'0911222222');
 assert.ok(find(tree,'Copy',node=>node.props.message==='Account details saved.'));
});
test('native account checks matching saved details after response loss without claiming that submission succeeded',async()=>{
 const view=renderer(),writes=[];
 let focused=false;
 let saved={name:'Current Name',firstName:'Current',lastName:'Name',phone:'0911000000',email:'review@example.test'};
 const account={session:{user:{id:'review',role:'DRIVER'}},request:async(_path,body)=>{
  if(body){writes.push(body);saved={...saved,...body};throw new ApiError(0);}
  return saved;
 },reload:async()=>{}};
 const screen=view.compile('../src/screens/account-details.tsx',{...common,useAccount:()=>account,useFocusEffect:callback=>{if(!focused){focused=true;callback();}}}).default;
 const render=()=>view.render(screen),button=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
 render();await settle();
 button(render(),'Edit account details').props.onPress();
 find(render(),'Field',node=>node.props.message==='Phone number').props.onChangeText('0911222222');
 button(render(),'Save changes').props.onPress();await settle();
 assert.equal(button(render(),'Save changes'),undefined);
 button(render(),'Check saved details').props.onPress();await settle();
 assert.equal(writes.length,1);
 assert.ok(find(render(),'Copy',node=>node.props.message==='Your saved details match this draft.'));
 assert.equal(find(render(),'Copy',node=>node.props.message==='Account details saved.'),undefined);
});
test('native Driver name edits omit an untouched public callback instead of re-publishing a stale phone',async()=>{
 const view=details();view.render();await settle();let tree=view.render();find(tree,'Field',node=>node.props.message==='First name').props.onChangeText('Explicit Compound');tree=view.render();find(tree,'Button',node=>node.props.message==='Save changes').props.onPress();await settle();assert.deepEqual(view.requests[0].body,{firstName:'Explicit Compound',lastName:'',phone:'0911000000'});
});
test('native account initial read failure cannot submit blank defaults and retry restores authoritative private fields',async()=>{
 const view=renderer(),writes=[],data={name:'Private full name',firstName:'Explicit First',lastName:'PrivateFather',phone:'0911000000',email:'local@example.test',publicCallbackPhone:'0922000000'};let focused=false,reads=0;
 const screen=view.compile('../src/screens/account-details.tsx',{...common,useAccount:()=>({session:{user:{id:'same-account',role:'DRIVER'}},request:async(path,body)=>{if(body){writes.push(body);return{ok:true};}if(++reads===1)throw Error('This service is temporarily unavailable. Please try again.');return data;},reload:async()=>{}}),useFocusEffect:callback=>{if(!focused){focused=true;callback();}}}).default;
 view.render(screen);await settle();let tree=view.render(screen);assert.equal(find(tree,'Field'),undefined,'An unread account must never expose editable empty defaults');assert.equal(find(tree,'Button',node=>node.props.message==='Save changes'),undefined);assert.equal(writes.length,0);
 find(tree,'Button',node=>node.props.message==='Try again').props.onPress();await settle();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit account details')?.props.onPress();tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='Last / father name').props.value,'PrivateFather');assert.equal(find(tree,'Field',node=>node.props.message==='Phone number').props.value,'0911000000');assert.equal(find(tree,'Field',node=>node.props.message==='Contact phone').props.value,'0922000000');find(tree,'Button',node=>node.props.message==='Save changes').props.onPress();await settle();assert.deepEqual(writes,[{firstName:'Explicit First',lastName:'PrivateFather',phone:'0911000000'}]);
});
test('native account drafts and callback intent cannot cross an identity change on the same mounted route',async()=>{
 const view=renderer(),writes=[],first={name:'Private One',firstName:'One',lastName:'PrivateFatherOne',phone:'0911000000',email:'one@example.test',publicCallbackPhone:'0922000000'},second={name:'Private Two',firstName:'Two',lastName:'PrivateFatherTwo',phone:'0933000000',email:'two@example.test',publicCallbackPhone:'0944000000'};let actor='one';const focused=new Set();
 const screen=view.compile('../src/screens/account-details.tsx',{...common,useAccount:()=>({session:{user:{id:actor,role:'DRIVER'}},request:async(path,body)=>{if(body)writes.push({actor,body});return actor==='one'?first:second;},reload:async()=>{}}),useFocusEffect:callback=>{if(!focused.has(actor)){focused.add(actor);callback();}}}).default;
 view.render(screen);await settle();let tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit account details').props.onPress();tree=view.render(screen);find(tree,'Field',node=>node.props.message==='First name').props.onChangeText('Unsaved private first');find(tree,'Field',node=>node.props.message==='Contact phone').props.onChangeText('');actor='two';tree=view.render(screen);assert.equal(find(tree,'Field'),undefined,'Previous private fields must be hidden before the new account read');await settle();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit account details').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='First name').props.value,'Two');assert.equal(find(tree,'Field',node=>node.props.message==='Last / father name').props.value,'PrivateFatherTwo');assert.equal(find(tree,'Field',node=>node.props.message==='Phone number').props.value,'0933000000');find(tree,'Button',node=>node.props.message==='Save changes').props.onPress();await settle();assert.deepEqual(writes,[{actor:'two',body:{firstName:'Two',lastName:'PrivateFatherTwo',phone:'0933000000'}}]);
});
test('native account retains a loaded same-actor draft through a later read failure and successful retry',async()=>{
 const view=renderer(),writes=[],data={name:'Private full name',firstName:'Original First',lastName:'PrivateFather',phone:'0911000000',email:'local@example.test',publicCallbackPhone:'0922000000'};let focused=false,refocus,cleanup,fail=false;
 const screen=view.compile('../src/screens/account-details.tsx',{...common,useAccount:()=>({session:{user:{id:'same-account',role:'DRIVER'}},request:async(path,body)=>{if(body){writes.push(body);return{ok:true};}if(fail)throw Error('This service is temporarily unavailable. Please try again.');return data;},reload:async()=>{}}),useFocusEffect:callback=>{refocus=callback;if(!focused){focused=true;cleanup=callback();}}}).default;
 view.render(screen);await settle();let tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit account details').props.onPress();tree=view.render(screen);find(tree,'Field',node=>node.props.message==='First name').props.onChangeText('Unsaved Compound');fail=true;cleanup();cleanup=refocus();tree=view.render(screen);assert.equal(find(tree,'Button',node=>node.props.message==='Save changes').props.disabled,true);await settle();tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='First name').props.value,'Unsaved Compound');assert.equal(find(tree,'Field',node=>node.props.message==='Last / father name').props.value,'PrivateFather');fail=false;find(tree,'Button',node=>node.props.message==='Try again').props.onPress();await settle();tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='First name').props.value,'Unsaved Compound');find(tree,'Button',node=>node.props.message==='Save changes').props.onPress();await settle();assert.deepEqual(writes,[{firstName:'Unsaved Compound',lastName:'PrivateFather',phone:'0911000000'}]);
});
test('active Driver keeps own photo access without workspace entitlement while fleet documents remain gated',()=>{
 const view=renderer(),screen=view.compile('../src/screens/account-settings.tsx',{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:'local-driver',name:'Private name',role:'DRIVER'},access:{granted:false}}}),hasWorkspace:()=>true,accountSections:()=>['DETAILS'],AccountDetails:'AccountDetails',DriverPhoto:'DriverPhoto',Documents:'Documents'}).default;
 const tree=view.render(screen);assert.ok(find(tree,'DriverPhoto'));assert.equal(find(tree,'Documents'),undefined);
});
test('blank company and personal card artwork use distinct named icons without stock photos',()=>{
 const view=renderer(),image=view.compile('../src/components/public-card.tsx',common).PublicCardImage;
 let tree=view.render(image,{path:'',label:'Public company',portrait:true,identity:'company'});assert.equal(find(tree,'AppIcon').props.name,'profile');assert.equal(find(tree,'Image'),undefined);assert.equal(find(tree,'View',node=>node.props.accessibilityLabel==='Public company').props.accessibilityRole,'image');
 tree=view.render(image,{path:'',label:'Public first name',portrait:true,identity:'person'});assert.equal(find(tree,'AppIcon').props.name,'user');
});
test('failed identity artwork retains its named role icon and a different uploaded path renders normally',()=>{
 const view=renderer(),image=view.compile('../src/components/public-card.tsx',common).PublicCardImage;let tree=view.render(image,{path:'/company-logo.jpg',label:'Public company',portrait:true,identity:'company'});find(tree,'Image').props.onError();tree=view.render(image,{path:'/company-logo.jpg',label:'Public company',portrait:true,identity:'company'});assert.equal(find(tree,'Image'),undefined);assert.equal(find(tree,'AppIcon').props.name,'profile');assert.ok(find(tree,'View',node=>node.props.accessibilityLabel==='Public company'));tree=view.render(image,{path:'/replacement-company-logo.jpg',label:'Public company',portrait:true,identity:'company'});assert.equal(find(tree,'Image').props.source.uri,'https://local.test/replacement-company-logo.jpg');
});
test('public portrait fallback is an honest person or company icon rather than the old stock symbol',()=>{
 const view=renderer(),image=view.compile('../src/components/public-details.tsx',common).PublicImage;let tree=view.render(image,{path:'',label:'Public first name',portrait:true,identity:'person'});assert.equal(find(tree,'AppIcon').props.name,'user');assert.equal(find(tree,'Image'),undefined);tree=view.render(image,{path:'',label:'Public company',portrait:true,identity:'company'});assert.equal(find(tree,'AppIcon').props.name,'profile');assert.equal(find(tree,'View').props.accessibilityLabel,'Public company');
});
test('native provider profiles display company artwork and leave driver artwork to map details',()=>{
 const view=renderer(),provider={name:'Public company',exampleAccount:false,image:'/company-logo.jpg',isCompany:true,handle:'company',kind:'Fleet transporter',contacts:{},badges:[],reviews:[],fleet:{total:1,page:1,pages:1},trucks:[{number:'TRK1',name:'Public truck',configuration:'Cargo van',image:'/truck.jpg',driver:'Public first name',driverKind:'Company driver',portrait:'/driver-photo.jpg',phone:'',driverBadges:[],truckBadges:[]}]};
 const screen=view.compile('../src/screens/transporter.tsx',{...common,useAccount:()=>({busy:false,session:{state:'ACTIVE',user:{id:'signed-in-viewer',role:'TRANSPORTER'}}}),useFocusEffect(){},providerStory,addTransporterToNetworkHref,ActionLink:'ActionLink',PublicCard:'PublicCard',PublicCardAction:'PublicCardAction',PublicCardFact:'PublicCardFact',PublicCardHeading:'PublicCardHeading',PublicBadges:'PublicBadges',ExternalButton:'ExternalButton',ContentSafety:'ContentSafety',ProviderFleetMap:'ProviderFleetMap',useWindowDimensions:()=>({width:390,height:844}),useLocalSearchParams:()=>({handle:'company'}),usePublicQuery:()=>({data:provider,error:'',loading:false})}).default;
 const images=nodes(view.render(screen)).filter(node=>node.type==='PublicCardImage');assert.deepEqual(images.map(node=>({path:node.props.path,identity:node.props.identity})),[{path:'/company-logo.jpg',identity:'company'}]);
});
test('personal Profile keeps registration base, photo and publication without republishing legacy business extras',async()=>{
 const view=renderer(),requests=[],workspace={accountName:'Chosen public name',managerName:'Abdi',name:'Private legacy business text',handle:'existing-handle',imageUrl:'',customImage:false,regions:[],profile:{headline:'Legacy headline',about:'Legacy About',services:'Legacy services',basePlaceRef:'Adama',basePlaceLabel:'Adama',baseRegionCode:'OROMIA',contactPhone:'Private legacy contact',contactEmail:'legacy@example.test',contactWhatsapp:'123',contactWebsite:'https://example.test',showContactPhone:true,showContactEmail:true,showContactWhatsapp:true,showContactWebsite:true,published:true}};
 const screen=view.compile('../src/screens/profile.tsx',{...common,WorkspaceTaskPane:({active,children})=>active?children:null,useAccount:()=>({session:{user:{id:'driver',role:'DRIVER'}},reload:async()=>({}),request:async(path,body)=>{if(body)requests.push({path,body});return workspace;}}),useAccountQuery:()=>({data:workspace,error:'',loading:false}),useFileSelection:()=>({file:null,setFile(){}}),PrivateFile:'PrivateFile',PlacePicker:'PlacePicker',Choices:'Choices',Modal:'Modal',SafeAreaView:'SafeAreaView',Alert:{alert(){}}}).default;
 let tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='Headline'),undefined);assert.equal(find(tree,'Field',node=>node.props.message==='About your business'),undefined);assert.equal(find(tree,'Title',node=>node.props.message==='Contact details'),undefined);assert.equal(find(tree,'PlacePicker'),undefined);find(tree,'Button',node=>node.props.message==='Edit transporter profile').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='Account name').props.value,'Chosen public name');assert.equal(find(tree,'Field',node=>node.props.message==='Account manager'),undefined);find(tree,'Field',node=>node.props.message==='Account name').props.onChangeText('Unsaved identity');find(tree,'Field',node=>node.props.message==='Transporter profile username').props.onChangeText('@Another-Handle');tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='Transporter profile username').props.value,'@another-handle');find(tree,'Button',node=>node.props.message==='Cancel').props.onPress();tree=view.render(screen);assert.equal(requests.length,0);find(tree,'Button',node=>node.props.message==='Edit transporter profile').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='Account name').props.value,'Chosen public name');assert.equal(find(tree,'Field',node=>node.props.message==='Transporter profile username').props.value,'@existing-handle');assert.ok(find(tree,'PlacePicker',node=>node.props.label==='Base city or town'));assert.equal(find(tree,'PublicImage'),undefined);find(tree,'Button',node=>node.props.message==='Save transporter profile').props.onPress();await settle();assert.deepEqual(requests[0],{path:'/api/mobile/profile',body:{coverVideoUrl:'',accountName:'Chosen public name',handle:'existing-handle',basePlaceRef:'Adama',baseRegionCode:'OROMIA',published:true}});
});

test('Driver photo upload keeps explicit consent and removal requires Keep/Remove confirmation',async()=>{
 const view=renderer(),requests=[];let file=null,data={image:'',hasPortrait:false};const chosen={uri:'local-photo.jpg',name:'local-photo.jpg'};
 const screen=view.compile('../src/screens/driver-photo.tsx',{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:'driver',role:'DRIVER'}},request:async(path,body)=>{requests.push({path,body});data=body.action==='REMOVE'?{image:'',hasPortrait:false}:{image:'/api/public/driver-portraits/driver',hasPortrait:true};}}),useAccountQuery:()=>({data,error:'',loading:false,reload:async()=>{}}),useFileSelection:()=>({file,setFile:value=>{file=value;}}),uploadBody:(body,file)=>({...body,file}),Alert:{alert(){throw Error('The web preview cannot execute native Alert.alert');}}}).default;
 let tree=view.render(screen);
 const button=message=>find(tree,'Button',node=>node.props.message===message);
 assert.equal(find(tree,'PublicImage').props.path,'');
 assert.equal(find(tree,'FilePicker'),undefined);
 button('Change driver photo').props.onPress();
 tree=view.render(screen);find(tree,'FilePicker').props.onChange(chosen);
 tree=view.render(screen);assert.equal(button('Save photo').props.disabled,true);
 assert.equal(find(tree,'Switch').props.accessibilityLabel,'I agree to show this photo to signed-in members.');
 find(tree,'Switch').props.onValueChange(true);
 tree=view.render(screen);button('Save photo').props.onPress();
 await settle();
 assert.deepEqual(requests[0],{path:'/api/mobile/account/portrait',body:{action:'UPLOAD',consent:true,file:chosen}});
 tree=view.render(screen);button('Remove photo').props.onPress();
 tree=view.render(screen);assert.equal(requests.length,1);
 assert.ok(find(tree,'Copy',node=>node.props.message==='Remove your photo?'));
 button('Keep photo').props.onPress();
 tree=view.render(screen);
 assert.equal(button('Keep photo'),undefined);
 assert.equal(find(tree,'Copy',node=>node.props.message==='Remove your photo?'),undefined);
 assert.equal(button('Remove photo').props.secondary,true);
 assert.equal(requests.length,1);
 button('Remove photo').props.onPress();
 tree=view.render(screen);
 assert.ok(button('Keep photo'));
 assert.equal(requests.length,1);
 button('Remove photo').props.onPress();
 await settle();
 assert.deepEqual(requests[1],{path:'/api/mobile/account/portrait',body:{action:'REMOVE',confirm:true}});
 tree=view.render(screen);
 assert.equal(find(tree,'PublicImage').props.path,'');
 assert.equal(button('Remove photo'),undefined);
});
test('replacing an own Driver photo remounts the stable no-store preview URI after confirmation',async()=>{
 const view=renderer();let file={uri:'replacement.jpg'},data={image:'/api/public/driver-portraits/driver',hasPortrait:true};
 const screen=view.compile('../src/screens/driver-photo.tsx',{...common,useAccount:()=>({session:{state:'ACTIVE',user:{id:'driver',role:'DRIVER'}},request:async()=>{}}),useAccountQuery:()=>({data,error:'',loading:false,reload:async()=>{}}),useFileSelection:()=>({file,setFile:value=>{file=value;}}),uploadBody:(body,file)=>({...body,file})}).default;
 let tree=view.render(screen),before=find(tree,'PublicImage');find(tree,'Button',node=>node.props.message==='Change driver photo').props.onPress();tree=view.render(screen);find(tree,'Switch').props.onValueChange(true);tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Save photo').props.onPress();await settle();tree=view.render(screen);const after=find(tree,'PublicImage');assert.equal(after.props.path,before.props.path);assert.notEqual(after.key,before.key,'a stable URI must get a fresh native Image instance to load replacement bytes');
});
test('a saved Driver photo hides obsolete preview on failed read and Refresh never repeats the write',async()=>{
 const view=renderer(),writes=[];let file={uri:'replacement.jpg'},query={data:{image:'/old-portrait',hasPortrait:true},error:'',loading:false,reload:async()=>{query.error='This service is temporarily unavailable. Please try again.';}};
 const screen=view.compile('../src/screens/driver-photo.tsx',{...common,useAccount:()=>({session:{user:{id:'driver',role:'DRIVER'}},request:async(path,body)=>writes.push({path,body})}),useAccountQuery:()=>query,useFileSelection:()=>({file,setFile:value=>{file=value;}}),uploadBody:(body,file)=>({...body,file})}).default;
 let tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Change driver photo').props.onPress();tree=view.render(screen);find(tree,'Switch').props.onValueChange(true);tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Save photo').props.onPress();await settle();tree=view.render(screen);assert.equal(find(tree,'PublicImage'),undefined,'A known saved image must not show the old preview as current');assert.ok(find(tree,'Copy',node=>node.props.message==='Your photo was saved. Refresh to load the current preview.'));assert.equal(find(tree,'ErrorText').props.message,query.error);
 query.reload=async()=>{query.error='';query.data={image:'/confirmed-new-portrait',hasPortrait:true};};find(tree,'Button',node=>node.props.message==='Refresh photo').props.onPress();await settle();tree=view.render(screen);assert.equal(find(tree,'PublicImage').props.path,'/confirmed-new-portrait');assert.equal(writes.length,1);assert.equal(find(tree,'Copy',node=>node.props.message==='Your photo was saved. Refresh to load the current preview.'),undefined);
});
test('confirmed provider-image removal uses its separate port and retains the own Driver photo',async()=>{
 const view=renderer(),requests=[],ownDriverPhoto={image:'/api/public/driver-portraits/driver',hasPortrait:true},workspace={name:'Private owner',handle:'existing-handle',imageUrl:'/provider-profile-image.jpg',customImage:true,regions:[],profile:{basePlaceRef:'Adama',basePlaceLabel:'Adama',baseRegionCode:'OROMIA',published:true}};
 const screen=view.compile('../src/screens/profile.tsx',{...common,WorkspaceTaskPane:({active,children})=>active?children:null,useAccount:()=>({session:{user:{id:'driver',role:'DRIVER'}},request:async(path,body)=>{if(body){requests.push({path,body});if(path==='/api/mobile/profile/image'){workspace.customImage=false;workspace.imageUrl='';}else if(path==='/api/mobile/account/portrait'){ownDriverPhoto.image='';ownDriverPhoto.hasPortrait=false;}}return workspace;}}),useAccountQuery:()=>({data:workspace,error:'',loading:false}),useFileSelection:()=>({file:null,setFile(){}}),PrivateFile:'PrivateFile',PlacePicker:'PlacePicker',Choices:'Choices',Modal:'Modal',SafeAreaView:'SafeAreaView'}).default;
 let tree=view.render(screen);assert.equal(find(tree,'Button',node=>node.props.message==='Remove profile image'),undefined);find(tree,'WorkspaceTabs').props.onChange('IMAGE');tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Remove profile image').props.onPress();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Keep photo').props.onPress();assert.equal(requests.length,0);tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Remove profile image').props.onPress();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Remove photo').props.onPress();await settle();assert.deepEqual(requests,[{path:'/api/mobile/profile/image',body:{action:'REMOVE',confirm:true}}]);assert.deepEqual(ownDriverPhoto,{image:'/api/public/driver-portraits/driver',hasPortrait:true});tree=view.render(screen);assert.equal(find(tree,'PublicImage').props.identity,'person');assert.equal(find(tree,'PublicImage').props.path,'');
});

test('a driving business owner edits their own driver callback while their business contacts stay separate',async()=>{
 const view=details('TRANSPORTER',undefined,{drivesTruck:true,currentDriverId:'local-account'});view.render();await settle();let tree=view.render();find(tree,'Field',node=>node.props.message==='Contact phone').props.onChangeText('0933000000');tree=view.render();find(tree,'Button',node=>node.props.message==='Save changes').props.onPress();await settle();assert.equal(view.requests[0].body.publicCallbackPhone,'0933000000');assert.equal('contactPhone'in view.requests[0].body,false);
});
test('a driving business owner reaches the same authorized own-photo screen without changing account role',()=>{
 const view=renderer(),paths=[],screen=view.compile('../src/screens/driver-photo.tsx',{...common,useAccount:()=>({session:{user:{id:'organization-owner',role:'TRANSPORTER',drivesTruck:true}}}),useAccountQuery:path=>{paths.push(path);return{data:{image:'',hasPortrait:false},error:'',loading:false,reload:async()=>{}};},useFileSelection:()=>({file:null,setFile(){}})}).default;
 const tree=view.render(screen);assert.deepEqual(paths,['/api/mobile/account/portrait']);assert.equal(find(tree,'FilePicker'),undefined);assert.ok(find(tree,'Button',node=>node.props.message==='Change driver photo'));assert.equal(find(tree,'Copy',node=>node.props.message==='Only the driver can manage this photo.'),undefined);
});


test('native account is read-first and Cancel restores saved identity without a write',async()=>{
 const view=renderer(),writes=[],data={name:'Saved First PrivateFather',firstName:'Saved First',lastName:'PrivateFather',phone:'0911000000',email:'owner@example.test',publicCallbackPhone:'0922000000'};let focused=false;
 const screen=view.compile('../src/screens/account-details.tsx',{...common,useAccount:()=>({session:{user:{id:'local-read-first',role:'DRIVER'}},request:async(path,body)=>{if(body)writes.push(body);return data;},reload:async()=>{}}),useFocusEffect:callback=>{if(!focused){focused=true;callback();}}}).default;
 view.render(screen);await settle();let tree=view.render(screen);assert.equal(find(tree,'Field'),undefined);assert.equal(find(tree,'Button',node=>node.props.message==='Save changes'),undefined);find(tree,'Button',node=>node.props.message==='Edit account details').props.onPress();tree=view.render(screen);find(tree,'Field',node=>node.props.message==='First name').props.onChangeText('Discard this draft');tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Cancel').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Field'),undefined);assert.deepEqual(writes,[]);find(tree,'Button',node=>node.props.message==='Edit account details').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='First name').props.value,'Saved First');
});


test('an authoritative account read denial removes cached private identity and its draft',async()=>{
 const view=renderer(),data={name:'Saved First PrivateFather',firstName:'Saved First',lastName:'PrivateFather',phone:'0911000000',email:'owner@example.test',publicCallbackPhone:'0922000000'};let refocus,focused=false,denied=false;
 const screen=view.compile('../src/screens/account-details.tsx',{...common,useAccount:()=>({session:{user:{id:'same-account',role:'DRIVER'}},request:async()=>{if(denied)throw new ApiError(403);return data;},reload:async()=>{}}),useFocusEffect:callback=>{refocus=callback;if(!focused){focused=true;callback();}}}).default;
 view.render(screen);await settle();let tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit account details').props.onPress();tree=view.render(screen);find(tree,'Field',node=>node.props.message==='First name').props.onChangeText('Private draft');denied=true;refocus();await settle();tree=view.render(screen);assert.equal(find(tree,'Field'),undefined);assert.equal(find(tree,'WorkspaceFact'),undefined);assert.equal(find(tree,'Button',node=>node.props.message==='Save changes'),undefined);assert.equal(find(tree,'Copy',node=>node.props.children?.includes(data.email)),undefined);
 denied=false;find(tree,'Button',node=>node.props.message==='Try again').props.onPress();await settle();tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit account details').props.onPress();tree=view.render(screen);assert.equal(find(tree,'Field',node=>node.props.message==='First name').props.value,'Saved First');
});

test('provider discovery shows one account identity and first-name manager',()=>{
 const view=renderer(),selected=[],provider={key:'provider',kind:'OWNER_OPERATOR',accountName:'Blue Road',managerName:'Meron',title:'Legacy public name',handle:'blue-road',city:'Adama',description:'',matchingTrucks:1,capacityId:'',privateLastName:'DO-NOT-PUBLISH'};
 const screen=view.compile('../src/components/discovery-results.tsx',{...common,AppLink:'AppLink',LoadingBar:'LoadingBar'}).DiscoveryResults;
 const tree=view.render(screen,{result:{items:[provider],total:1,page:1,hasMore:false,configurations:[]},loading:false,error:'',onPage(){},onRetry(){},onMap:item=>selected.push(item)}),serialized=JSON.stringify(tree);
 assert.ok(serialized.includes('Blue Road'));assert.ok(serialized.includes('Meron'));assert.ok(serialized.includes('Account manager'));assert.ok(!serialized.includes('DO-NOT-PUBLISH'));assert.ok(serialized.includes('Solo Owner Operator'));assert.ok(!serialized.includes('Independent driver'));
 assert.ok(serialized.includes('{count} vehicle'));assert.ok(!serialized.includes('{count} vehicles'));assert.ok(!serialized.includes('{count} matching vehicles'));
 assert.ok(!serialized.includes('{count} results'),'a single result needs no pager');
 const buttons=nodes(tree).filter(node=>node.type==='Button'&&node.props.message==='Show vehicles on map');assert.equal(buttons.length,1);buttons[0].props.onPress();assert.equal(selected[0].key,'provider');
 assert.ok(nodes(tree).some(node=>node.type==='AppLink'&&node.props.message==='View profile'&&node.props.href.params.handle==='blue-road'));
});

test('a committed native public-identity save retries authoritative reading without submitting the claim twice',async()=>{
 const view=renderer(),writes=[];let fail=true;
 const initial={accountName:'Saved name',managerName:'Meron',name:'Saved name',handle:'saved-name',imageUrl:'',customImage:false,regions:[],profile:{basePlaceRef:'Adama',basePlaceLabel:'Adama',baseRegionCode:'OROMIA',published:true}};
 const account={session:{user:{id:'driver',role:'DRIVER'}},reload:async()=>({}),request:async(path,body)=>{if(body){writes.push(body);return{ok:true};}if(fail)throw Error('Temporary read failure');return {...initial,accountName:'New public name',name:'New public name',handle:'new-name',profile:{...initial.profile,accountName:'New public name',handle:'new-name'}};}};
 const screen=view.compile('../src/screens/profile.tsx',{...common,WorkspaceTaskPane:({active,children})=>active?children:null,useAccount:()=>account,useAccountQuery:()=>({data:initial,error:'',loading:false}),useFileSelection:()=>({file:null,setFile(){}}),PrivateFile:'PrivateFile',PlacePicker:'PlacePicker',Choices:'Choices',Modal:'Modal',SafeAreaView:'SafeAreaView'}).default;
 let tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Edit transporter profile').props.onPress();tree=view.render(screen);find(tree,'Field',node=>node.props.message==='Account name').props.onChangeText('New public name');find(tree,'Field',node=>node.props.message==='Transporter profile username').props.onChangeText('@New-name');tree=view.render(screen);find(tree,'Button',node=>node.props.message==='Save transporter profile').props.onPress();await settle();tree=view.render(screen);assert.equal(writes.length,1);assert.equal(find(tree,'Field',node=>node.props.message==='Account name').props.editable,false);assert.ok(find(tree,'Button',node=>node.props.message==='Refresh'));
 fail=false;find(tree,'Button',node=>node.props.message==='Refresh').props.onPress();await settle();tree=view.render(screen);assert.equal(writes.length,1);assert.equal(find(tree,'Field'),undefined);assert.ok(JSON.stringify(tree).includes('New public name'));assert.ok(nodes(tree).filter(node=>node.type==='Text').some(node=>node.props.children.flat(Infinity).join('')==='@new-name'));assert.equal(writes[0].accountName,'New public name');assert.equal(writes[0].handle,'new-name');assert.equal('managerName'in writes[0],false);
});


function authEntry({mode='LOGIN',params={},session={state:'ACTIVE',user:{role:'CUSTOMER',selectedBusinessWorkspace:{id:'broker'}}},accountFeedback={},requestError,requestGate}={}){
 const view=renderer(),destinations=[],requests=[],verifications=[];
 const account={error:'',...accountFeedback,requestCode:async email=>{requests.push(email);if(requestError)throw requestError;if(requestGate)await requestGate;return'synthetic-handoff';},verifyCode:async(token,code)=>{verifications.push({token,code});return session;}};
 const screen=view.compile('../src/screens/account.tsx',{...common,isNumericEmailOtp,normalizeManagedAuthEmail,AppLink:'AppLink',useAccount:()=>account,usePathname:()=>mode==='SIGNUP'?'/signup':'/account',useLocalSearchParams:()=>params,router:{replace:href=>destinations.push(href)},businessHome:()=>'/business',signupBenefits:{provider:[],business:[]}}).AuthEntry;
 return{render:()=>view.render(screen,{mode}),destinations,requests,verifications};
}
const signupRadio=(tree,audience)=>find(tree,'Pressable',node=>node.props.accessibilityRole==='radio'&&
 node.props.accessibilityLabel===(audience==='BUSINESS'?'Plan freight with your transporters':'Manage vehicles and share capacity'));
const signupSelection=(tree)=>signupRadio(tree,'BUSINESS').props.accessibilityState.checked?'BUSINESS':'PROVIDER';
const authField=(tree,message)=>find(tree,'Field',node=>node.props.message===message);
const authButton=(tree,label)=>find(tree,'Button',node=>node.props.label===label);

test('mobile account forms reject malformed email and incomplete codes before contacting the server',async()=>{
 for(const mode of ['LOGIN','SIGNUP']){
  const view=authEntry({mode});
  authField(view.render(),'Email').props.onChangeText('oops@');
  await authButton(view.render(),'Send code').props.onPress();
  assert.deepEqual(view.requests,[]);
  assert.equal(find(view.render(),'ErrorText').props.message,'Enter a valid email address.');
  authField(view.render(),'Email').props.onChangeText(' Team+Pilot@Example.test ');
  await authField(view.render(),'Email').props.onSubmitEditing();
  assert.deepEqual(view.requests,['team+pilot@example.test']);
  for(const value of ['1234','000x00']){
   authField(view.render(),'Sign-in code').props.onChangeText(value);
   await authField(view.render(),'Sign-in code').props.onSubmitEditing();
   assert.equal(find(view.render(),'ErrorText').props.message,'Enter the six-digit email code.');
   assert.deepEqual(view.verifications,[]);
  }
  authField(view.render(),'Sign-in code').props.onChangeText('001234');
  await authButton(view.render(),'Sign in').props.onPress();
  assert.deepEqual(view.verifications,[{token:'synthetic-handoff',code:'001234'}]);
 }
});

test('native signup follows a changed explicit warm audience while preserving the draft and manual choice',()=>{
 for(const [params,expected] of [[{},'PROVIDER'],[{setup:'business'},'BUSINESS'],[{setup:'provider'},'PROVIDER'],[{from:'workspaces'},'BUSINESS']]){
  const cold=authEntry({mode:'SIGNUP',params});
  assert.equal(signupSelection(cold.render()),expected);
  assert.deepEqual(cold.requests,[]);
 }
 const params={setup:'provider'},view=authEntry({mode:'SIGNUP',params});
 authField(view.render(),'Email').props.onChangeText('draft@example.test');
 params.setup='business';
 assert.equal(signupSelection(view.render()),'BUSINESS');
 assert.equal(authField(view.render(),'Email').props.value,'draft@example.test');
 signupRadio(view.render(),'PROVIDER').props.onPress();
 assert.equal(signupSelection(view.render()),'PROVIDER','Renders of the same route should respect manual choice');
 params.continue='/@second-fleet?vehicle=LG-VEH-F0201';
 assert.equal(signupSelection(view.render()),'BUSINESS','A new explicit signup destination may use its requested audience');
 delete params.setup;
 assert.equal(signupSelection(view.render()),'BUSINESS','A plain signup route should not replace the current choice');
 params.setup='provider';
 assert.equal(signupSelection(view.render()),'PROVIDER');
 assert.equal(authField(view.render(),'Email').props.value,'draft@example.test');
 assert.deepEqual(view.requests,[]);
 assert.deepEqual(view.verifications,[]);
});

test('native signup keeps the original role and continuation across a new link during an email code request or handoff',async()=>{
 const original='/@first-fleet?vehicle=LG-VEH-F0103',later='/@second-fleet?vehicle=LG-VEH-F0201';
 for(const initial of ['business','provider']){
  let completeSend;
  const requestGate=new Promise(resolve=>{completeSend=resolve;});
  const params={setup:initial,from:'capacity',continue:original};
  const session={state:'ACTIVE',user:{role:'CUSTOMER',selectedBusinessWorkspace:{id:'broker',permissions:{capacity:true}}}};
  const view=authEntry({mode:'SIGNUP',params,session,requestGate});
  authField(view.render(),'Email').props.onChangeText('draft@example.test');
  const sending=authButton(view.render(),'Send code').props.onPress();
  Object.assign(params,{setup:initial==='business'?'provider':'business',continue:later});
  assert.equal(signupRadio(view.render(),'PROVIDER').props.disabled,true);
  completeSend();await sending;
  const enteredCode=view.render();
  assert.equal(authField(enteredCode,'Email'),undefined);
  authField(enteredCode,'Sign-in code').props.onChangeText('123456');
  Object.assign(params,{continue:'/another-route',from:'workspaces'});
  assert.equal(authField(view.render(),'Sign-in code').props.value,'123456');
  assert.deepEqual(view.requests,['draft@example.test']);
  assert.deepEqual(view.verifications,[]);
  await authButton(view.render(),'Sign in').props.onPress();
  assert.deepEqual(view.verifications,[{token:'synthetic-handoff',code:'123456'}]);
  assert.deepEqual(view.destinations,initial==='business'?['/transporter?handle=first-fleet&vehicle=LG-VEH-F0103']:['/business']);
 }
});

test('native signup can explicitly restart after a warm link without automatically sending a code',async()=>{
 const params={setup:'provider'},view=authEntry({mode:'SIGNUP',params});
 authField(view.render(),'Email').props.onChangeText('draft@example.test');
 await authButton(view.render(),'Send code').props.onPress();
 params.setup='business';
 authField(view.render(),'Sign-in code').props.onChangeText('123456');
 find(view.render(),'Button',node=>node.props.message==='Use another email or resend').props.onPress();
 assert.equal(signupSelection(view.render()),'BUSINESS');
 assert.equal(authField(view.render(),'Email').props.value,'draft@example.test');
 assert.equal(authField(view.render(),'Sign-in code'),undefined);
 assert.deepEqual(view.requests,['draft@example.test']);
 assert.deepEqual(view.verifications,[]);
});

test('the email code resumes a protected shipment with the reloaded workspace, or asks the user to switch',async()=>{
 const id='16000000-0000-4000-8000-000000000001',w='16000000-0000-4000-8000-000000000002';
 const workspace={id:w,permissions:{tracking:true,capacity:false}},task=`/business-shipment?id=${id}&workspace=${w}`;
 for(const [selected,available,expected] of [[workspace,[workspace],task],[null,[workspace],customerAppLinkHref('/workspaces',task)],[null,[],'/link-unavailable']]){
  const session={state:'ACTIVE',user:{role:selected?'CUSTOMER':'TRANSPORTER',selectedBusinessWorkspace:selected,businessWorkspaces:available}};
  const view=authEntry({params:{from:'app-link',continue:task},session});let tree=view.render();
  find(tree,'Field',node=>node.props.message==='Email').props.onChangeText('member@example.test');tree=view.render();
  await find(tree,'Button',node=>node.props.label==='Send code').props.onPress();tree=view.render();
  find(tree,'Field',node=>node.props.message==='Sign-in code').props.onChangeText('123456');tree=view.render();
  await find(tree,'Button',node=>node.props.label==='Sign in').props.onPress();
  assert.deepEqual(view.destinations,[expected]);
 }
});
test('connection entry carries a real transporter or returns sample visitors to discovery after sign-in',async()=>{
 for(const demo of [true,false]){
  const href=addTransporterToNetworkHref(null,'selected-fleet',demo);
  const params=Object.fromEntries(new URL(href,'https://loadgistic.com').searchParams);
  const view=authEntry({params}),tree=view.render();
  assert.ok(find(tree,'Copy',node=>node.props.message==='Sign in to add transporters to your network.'));
  assert.equal(new URL(find(tree,'AppLink',node=>node.props.message==='Sign up').props.href,'https://loadgistic.com').searchParams.get('continue'),params.continue);
  authField(tree,'Email').props.onChangeText('member@example.test');
  await authButton(view.render(),'Send code').props.onPress();
  authField(view.render(),'Sign-in code').props.onChangeText('123456');
  await authButton(view.render(),'Sign in').props.onPress();
  assert.deepEqual(view.destinations,[demo?'/network?partners=find':'/network?partners=find&partnerQuery=%40selected-fleet']);
 }
});

test('private Capacity authentication explains the destination and keeps it through sign-up and sign-in links',()=>{
 let view=authEntry({params:{from:'capacity'}}),tree=view.render();
 assert.ok(find(tree,'Copy',node=>node.props.message==='Sign in to see vehicles your transport partners share with you.'));
 assert.equal(find(tree,'AppLink',node=>node.props.message==='Sign up').props.href,'/signup?from=capacity&setup=business');
 view=authEntry({mode:'SIGNUP',params:{from:'capacity',setup:'business'}});tree=view.render();
 assert.ok(find(tree,'Copy',node=>node.props.message==='Choose your account type, then verify your email.'));
 assert.equal(find(tree,'Copy',node=>node.props.message.startsWith('Sign in to see vehicles')),undefined);
 assert.equal(find(tree,'AppLink',node=>node.props.message==='Sign in').props.href,'/account?from=capacity');
 assert.equal(find(tree,'Pressable',node=>node.props.accessibilityRole==='radio'&&node.props.accessibilityState.checked).props.accessibilityLabel,'Plan freight with your transporters');
 const normal=authEntry().render();assert.ok(find(normal,'Copy',node=>node.props.message==='Enter your email to sign in securely.'));assert.equal(find(normal,'AppLink',node=>node.props.message==='Sign up').props.href,'/signup');
});
test('capacity signup leaves old sign-in feedback behind and still displays actual failures',async()=>{
 const params={from:'capacity',setup:'business'},stale={error:'Please sign in again.',restoreRequiresSignIn:true};
 const view=authEntry({mode:'SIGNUP',params,accountFeedback:stale,requestError:Error('Could not send a code.')});
 let tree=view.render();
 assert.equal(find(tree,'ErrorText').props.message,'');
 find(tree,'Field',node=>node.props.message==='Email').props.onChangeText('new@example.test');
 tree=view.render();find(tree,'Button',node=>node.props.label==='Send code').props.onPress();await settle();
 assert.equal(find(view.render(),'ErrorText').props.message,'Could not send a code.');
 assert.equal(find(authEntry({params,accountFeedback:stale}).render(),'ErrorText').props.message,stale.error);
 const cleanup=authEntry({mode:'SIGNUP',params,accountFeedback:{...stale,cleanupRequired:true}}).render();
 assert.equal(find(cleanup,'ErrorText').props.message,stale.error);
 assert.ok(find(cleanup,'Button',node=>node.props.message==='Retry sign-out'));
 const offline=authEntry({mode:'SIGNUP',params,accountFeedback:{error:'Could not reconnect.'}}).render();
 assert.equal(find(offline,'ErrorText').props.message,'Could not reconnect.');
});
test('private Capacity code verification returns brokers to their map and does not send providers to broker-only Capacity',async()=>{
 for(const [role,from,permissions,expected] of [
  ['CUSTOMER','capacity',{capacity:true},['/?view=private']],['CUSTOMER','capacity',{capacity:false,tracking:true},['/business']],
  ['CUSTOMER','tracking',{tracking:true},['/business-tracking']],['CUSTOMER','support',{capacity:false},['/support']],
  ['DRIVER','capacity',null,[]]
 ]){
  const view=authEntry({params:{from},session:{state:'ACTIVE',user:{role,selectedBusinessWorkspace:permissions?{permissions}:null}}});let tree=view.render();
  find(tree,'Field',node=>node.props.message==='Email').props.onChangeText('broker@example.test');tree=view.render();
  await find(tree,'Button',node=>node.props.label==='Send code').props.onPress();tree=view.render();
  find(tree,'Field',node=>node.props.message==='Sign-in code').props.onChangeText('123456');tree=view.render();
  await find(tree,'Button',node=>node.props.label==='Sign in').props.onPress();
  assert.deepEqual(view.requests,['broker@example.test']);assert.deepEqual(view.destinations,expected);
 }
});
test('business invitation sign-in and sign-up keep the workspace destination through code verification',async()=>{
 for(const mode of ['LOGIN','SIGNUP']){
  const view=authEntry({mode,params:{from:'workspaces',setup:'business'},session:{state:'ACTIVE',user:{role:'CUSTOMER'}}});let tree=view.render();
  assert.ok(find(tree,'Copy',node=>node.props.message===(mode==='LOGIN'?'Sign in to view your invitations.':'Verify your email to view your invitations.')));
  assert.equal(find(tree,'AppLink',node=>node.props.message==='Review access').props.href,'/review-access?from=workspaces');
  assert.equal(find(tree,'AppLink',node=>node.props.message===(mode==='LOGIN'?'Sign up':'Sign in')).props.href,mode==='LOGIN'?'/signup?from=workspaces&setup=business':'/account?from=workspaces');
  find(tree,'Field',node=>node.props.message==='Email').props.onChangeText('invited@example.test');tree=view.render();await find(tree,'Button',node=>node.props.label==='Send code').props.onPress();
  tree=view.render();find(tree,'Field',node=>node.props.message==='Sign-in code').props.onChangeText('123456');tree=view.render();await find(tree,'Button',node=>node.props.label==='Sign in').props.onPress();
  assert.deepEqual(view.destinations,['/workspaces']);
 }
 for(const mode of ['LOGIN','SIGNUP']){
  const view=authEntry({mode,params:{from:'workspaces',setup:'business'},session:{state:'ONBOARDING',user:{role:'CUSTOMER'}}});let tree=view.render();
  find(tree,'Field',node=>node.props.message==='Email').props.onChangeText('new-invitee@example.test');tree=view.render();await find(tree,'Button',node=>node.props.label==='Send code').props.onPress();
  tree=view.render();find(tree,'Field',node=>node.props.message==='Sign-in code').props.onChangeText('123456');tree=view.render();await find(tree,'Button',node=>node.props.label==='Sign in').props.onPress();
  assert.deepEqual(view.destinations,['/workspaces']);
 }
});
test('business invitation redirects a signed-out user into contextual sign-in and dedicated review sign-in returns to Join',async()=>{
 const view=renderer(),destinations=[];
 const screen=view.compile('../src/screens/business-workspaces.tsx',{...common,useAccount:()=>({busy:false,session:null})}).default;
 const tree=view.render(screen);assert.equal(find(tree,'Redirect').props.href,'/account?from=workspaces');
 let account={session:null,signInReview:async()=>{account.session={state:'ACTIVE',user:{role:'CUSTOMER'}};}};
 const review=view.compile('../src/screens/review-access.tsx',{...common,useAccount:()=>account,useLocalSearchParams:()=>({from:'workspaces'}),useFocusEffect:callback=>callback(),router:{replace:href=>destinations.push(href)},workspaceHome:()=>'/business-capacity'}).default;
 let reviewTree=view.render(review);find(reviewTree,'Field',node=>node.props.message==='Review account email').props.onChangeText('reviewer@example.test');reviewTree=view.render(review);find(reviewTree,'Field',node=>node.props.message==='Review account password').props.onChangeText('synthetic-password');reviewTree=view.render(review);
 await find(reviewTree,'Button',node=>node.props.message==='Sign in').props.onPress();await settle();view.render(review);
 assert.deepEqual(destinations,['/workspaces']);
 const normalView=renderer(),normalDestinations=[];
 const normal=normalView.compile('../src/screens/review-access.tsx',{...common,useAccount:()=>({session:{state:'ACTIVE',user:{role:'CUSTOMER'}}}),useLocalSearchParams:()=>({}),useFocusEffect:callback=>callback(),router:{replace:href=>normalDestinations.push(href)},workspaceHome:()=>'/business-capacity'}).default;
 normalView.render(normal);assert.deepEqual(normalDestinations,['/business-capacity']);
});
test('business invitation Join uses only the authenticated account pending row',async()=>{
 const actor='16000000-0000-4000-8000-000000000001',invite='16000000-0000-4000-8000-000000000002';
 const pending={id:invite,workspaceId:'16000000-0000-4000-8000-000000000003',businessName:'Synthetic broker',handle:'synthetic-broker',expiresAt:'2026-10-30T00:00:00Z',role:'STAFF',capacity:true,tracking:true};
 const data={actorId:actor,selectedWorkspaceId:null,workspaces:[],invitations:[pending]};
 const view=renderer(),requests=[],destinations=[];
 const account={busy:false,session:{state:'ACTIVE',user:{id:actor,role:'CUSTOMER',providerWorkspaceAvailable:false}},request:async(path,body)=>{requests.push({path,body});},reload:async()=>({state:'ACTIVE',user:{id:actor,role:'CUSTOMER',selectedBusinessWorkspace:{permissions:{capacity:true,tracking:true}}}})};
 let response=data;
 const screen=view.compile('../src/screens/business-workspaces.tsx',{...common,useAccount:()=>account,useAccountQuery:path=>path==='/api/business-workspaces'?{data:response,loading:false,error:'',reload:async()=>{}}:{data:{canCreateProvider:false},loading:false,error:'',reload:async()=>{}},parseBusinessContext,router:{replace:href=>destinations.push(href)}}).default;
 let tree=view.render(screen);assert.equal(find(tree,'Button',node=>node.props.message==='Join')?.props.message,'Join');
 find(tree,'Button',node=>node.props.message==='Join').props.onPress();await settle();
 assert.deepEqual(requests,[{path:`/api/business-workspaces/invitations/${invite}/accept`,body:{}}]);assert.deepEqual(destinations,['/business-capacity']);
 const foreignView=renderer();response={...data,actorId:'16000000-0000-4000-8000-000000000004'};
 const foreign=foreignView.compile('../src/screens/business-workspaces.tsx',{...common,useAccount:()=>account,useAccountQuery:path=>path==='/api/business-workspaces'?{data:response,loading:false,error:'',reload:async()=>{}}:{data:{canCreateProvider:false},loading:false,error:'',reload:async()=>{}},parseBusinessContext,router:{replace:href=>destinations.push(href)}}).default;
 tree=foreignView.render(foreign);assert.equal(find(tree,'Button',node=>node.props.message==='Join'),undefined);
});

test('explicit business signup with unclaimed personal identity opens one business handle form',async()=>{
 for(const [state,invitations,expected] of [['ONBOARDING',[],'/workspaces?start=business'],['JOIN_FLEET',[],'/workspaces?start=business'],['ONBOARDING',[{id:'invited'}],'/workspaces']]){
  const view=authEntry({mode:'SIGNUP',params:{setup:'business'},session:{state,user:{id:'actor',role:'DRIVER',usernameChosen:false,businessWorkspaceEligible:true,businessInvitations:invitations}}});
  let tree=view.render();
  find(tree,'Field',item=>item.props.message==='Email').props.onChangeText('new-broker@example.test');tree=view.render();
  await find(tree,'Button',item=>item.props.label==='Send code').props.onPress();tree=view.render();
  find(tree,'Field',item=>item.props.message==='Sign-in code').props.onChangeText('123456');tree=view.render();
  await find(tree,'Button',item=>item.props.label==='Sign in').props.onPress();
  assert.deepEqual(view.destinations,[expected]);
 }
});

test('native code verification returns the signed-in broker to the exact vehicle link, retaining it if signup or workspace selection is needed',async()=>{
 const target='/@test-fleet?vehicle=LG-VEH-F0103';
 for(const [state,role,expected] of [['ACTIVE','CUSTOMER','/transporter?handle=test-fleet&vehicle=LG-VEH-F0103'],['ONBOARDING','DRIVER',withNetworkReturn('/workspaces?start=business',target)]]){
  const result=authEntry({params:{from:'capacity',continue:target},session:{state,user:{id:'owner',role,usernameChosen:false,selectedBusinessWorkspace:state==='ACTIVE'?{id:'granted',permissions:{capacity:true}}:null}}});
  let tree=result.render();const signup=find(tree,'AppLink',node=>node.props.message==='Sign up'),review=find(tree,'AppLink',node=>node.props.message==='Review access');
  for(const link of [signup,review])assert.equal(new URL(link.props.href,'https://loadgistic.com').searchParams.get('continue'),target);
  find(tree,'Field',n=>n.props.message==='Email').props.onChangeText('load-owner@example.test');tree=result.render();
  await find(tree,'Button',n=>n.props.label==='Send code').props.onPress();tree=result.render();
  find(tree,'Field',n=>n.props.message==='Sign-in code').props.onChangeText('123456');tree=result.render();await find(tree,'Button',n=>n.props.label==='Sign in').props.onPress();
  assert.deepEqual(result.destinations,[expected]);
 }
});

test('workspace selection resumes a carried private vehicle only for the same actor and the workspace confirmed by refresh',async()=>{
 const id='16000000-0000-4000-8000-000000000001',w='16000000-0000-4000-8000-000000000002',target='/@test-fleet?vehicle=LG-VEH-F0103';
 const workspace={id:w,actorId:id,actorRole:'CUSTOMER',membershipRole:'STAFF',name:'Selected business',handle:'selected-business',city:null,kind:'SHIPPER',version:1,membershipRevision:3,permissions:{owner:false,team:false,capacity:true,tracking:false}};
 const data={actorId:id,selectedWorkspaceId:null,workspaces:[workspace],invitations:[]};
 for(const [actorAfter,workspaceAfter,success] of [[id,w,true],[id,'other',false],['different-user',w,false]]){
  const view=renderer(),requests=[],destinations=[];
  const account={busy:false,session:{state:'ACTIVE',user:{id,role:'SHIPPER'}},request:async(path,body)=>{requests.push(body);return workspace;},reload:async()=>({state:'ACTIVE',user:{id:actorAfter,role:'CUSTOMER',selectedBusinessWorkspace:{...workspace,id:workspaceAfter}}})};
  const screen=view.compile('../src/screens/business-workspaces.tsx',{...common,useAccount:()=>account,useAccountQuery:path=>path==='/api/business-workspaces'?{data,loading:false,error:'',reload:async()=>{}}:{data:{canCreateProvider:false},loading:false,error:''},parseBusinessContext,router:{replace:href=>destinations.push(href)}}).default;
  const tree=view.render(screen,{continuation:target});
  const choice=find(tree,'Pressable',node=>nodes(node.props.children).some(n=>n.type==='Text'&&String(n.props.children)==='Selected business'));
  assert.ok(choice);await choice.props.onPress();await settle();
  assert.deepEqual(requests,[{action:'SELECT',workspaceId:w}]);
  assert.deepEqual(destinations,success?['/transporter?handle=test-fleet&vehicle=LG-VEH-F0103']:[]);
  if(!success)assert.ok(find(view.render(screen,{continuation:target}),'ErrorText',n=>Boolean(n.props.message)));
 }
});

test('a linked business shipment resumes after workspace selection only with current membership permission',async()=>{
 const actor='16000000-0000-4000-8000-000000000001',workspaceId='16000000-0000-4000-8000-000000000002',shipmentId='16000000-0000-4000-8000-000000000003';
 const task=`/business-shipment?id=${shipmentId}&workspace=${workspaceId}`;
 const workspace={id:workspaceId,actorId:actor,actorRole:'CUSTOMER',membershipRole:'STAFF',name:'Selected business',handle:'selected-business',city:null,kind:'SHIPPER',version:1,membershipRevision:3,permissions:{owner:false,team:false,capacity:false,tracking:true}};
 for(const hasTracking of [true,false]){
  const view=renderer(),requests=[],destinations=[],data={actorId:actor,selectedWorkspaceId:null,workspaces:[workspace],invitations:[]};
  const account={busy:false,session:{state:'ACTIVE',user:{id:actor,role:'TRANSPORTER',businessWorkspaces:[workspace]}},
   request:async(path,body)=>{requests.push({path,body});return workspace;},
   reload:async()=>({state:'ACTIVE',user:{id:actor,role:'CUSTOMER',selectedBusinessWorkspace:{...workspace,permissions:{...workspace.permissions,tracking:hasTracking}}}})};
  const screen=view.compile('../src/screens/business-workspaces.tsx',{...common,useAccount:()=>account,
   useAccountQuery:path=>({data:path==='/api/business-workspaces'?data:undefined}),parseBusinessContext,router:{replace:href=>destinations.push(href)}}).default;
  const tree=view.render(screen,{customerContinuation:task});
  const choice=find(tree,'Pressable',node=>nodes(node.props.children).some(n=>n.type==='Text'&&String(n.props.children)==='Selected business'));
  await choice.props.onPress();await settle();
  assert.deepEqual(requests,[{path:'/api/business-workspaces',body:{action:'SELECT',workspaceId}}]);
  assert.deepEqual(destinations,[hasTracking?task:'/link-unavailable']);
 }
});

test('a saved workspace selection shows progress during reload and retries a real failure without writing twice',async()=>{
 const id='16000000-0000-4000-8000-000000000001';
 const provider={state:'ACTIVE',user:{id,role:'TRANSPORTER',providerWorkspaceAvailable:true}};
 const savedCopy='Your account is saved. Try again to open your workspace.';
 const failure='Test session refresh failed';
 for(const fail of [false,true]){
  const view=renderer(),requests=[],destinations=[];
  let resolveRefresh,rejectRefresh,reads=0;
  const refresh=new Promise((resolve,reject)=>{resolveRefresh=resolve;rejectRefresh=reject;});
  const account={busy:false,session:{state:'ACTIVE',user:{id,role:'CUSTOMER',providerWorkspaceAvailable:true}},
   request:async(path,body)=>{requests.push({path,body});},reload:async()=>++reads===1?refresh:provider};
  const screen=view.compile('../src/screens/business-workspaces.tsx',{...common,useAccount:()=>account,
   useAccountQuery:()=>({data:null,loading:false,error:''}),parseBusinessContext,router:{replace:href=>destinations.push(href)}}).default;
  let tree=view.render(screen);
  const choice=find(tree,'Pressable',node=>nodes(node.props.children).some(child=>child.type==='Text'&&String(child.props.children)==='Transporter'));
  choice.props.onPress();await settle();tree=view.render(screen);
  assert.ok(find(tree,'LoadingSpinner'));
  assert.equal(find(tree,'Copy',node=>node.props.message===savedCopy),undefined);
  assert.equal(find(tree,'Button',node=>node.props.message==='Try again'),undefined);
  assert.deepEqual(destinations,[]);
  if(fail){
   rejectRefresh(Error(failure));await settle();tree=view.render(screen);
   assert.equal(find(tree,'LoadingSpinner'),undefined);
   assert.ok(find(tree,'ErrorText',node=>node.props.message===failure));
   assert.ok(find(tree,'Copy',node=>node.props.message===savedCopy));
   find(tree,'Button',node=>node.props.message==='Try again').props.onPress();
  }else resolveRefresh(provider);
  await settle();
  assert.deepEqual(requests,[{path:'/api/business-workspaces',body:{action:'SELECT',workspaceId:null}}]);
  assert.equal(reads,fail?2:1);
  assert.deepEqual(destinations,['/account']);
 }
});

test('creating a brokerage opens Add partners in the selected new workspace unless a more specific private vehicle was requested',async()=>{
 const id='16000000-0000-4000-8000-000000000001',w='16000000-0000-4000-8000-000000000002',vehicle='/@test-fleet?vehicle=LG-VEH-F0103';
 for(const [continuation,expected] of [['','/?view=private&workspace='+w],[vehicle,'/transporter?handle=test-fleet&vehicle=LG-VEH-F0103']]){
  const view=renderer(),writes=[],destinations=[];
  const account={busy:false,session:{state:'ONBOARDING',user:{id,role:'DRIVER',usernameChosen:false}},request:async(path,body)=>{writes.push({path,body});return {id:w};},reload:async()=>({state:'ACTIVE',user:{id,role:'CUSTOMER',usernameChosen:false,selectedBusinessWorkspace:{id:w,permissions:{capacity:true}}}})};
  const screen=view.compile('../src/screens/business-workspaces.tsx',{...common,Choices:'Choices',useAccount:()=>account,useAccountQuery:path=>({data:path==='/api/business-workspaces'?{actorId:id,selectedWorkspaceId:null,workspaces:[],invitations:[]}:null,loading:false,error:''}),parseBusinessContext,router:{replace:href=>destinations.push(href)}}).default;
  let tree=view.render(screen,{startBusiness:true,continuation});
  find(tree,'Field',n=>n.props.message==='Business name').props.onChangeText('Example broker');
  find(tree,'Field',n=>n.props.message==='Business username').props.onChangeText('@Example-Broker');
  const city=find(tree,'PlacePicker',n=>n.props.label==='Office city');assert.equal(city.props.scope,'city');
  city.props.onChange({placeRef:'builtin:adama',label:'Adama, Ethiopia'});
  tree=view.render(screen,{startBusiness:true,continuation});
  const create=find(tree,'Button',n=>n.props.message==='Create workspace');assert.equal(create.props.disabled,false);
  create.props.onPress();await settle();
  assert.equal(writes.length,1);assert.equal(writes[0].path,'/api/business-workspaces');assert.equal(writes[0].body.handle,'example-broker');
  assert.equal(writes[0].body.cityPlaceRef,'builtin:adama');assert.equal('city' in writes[0].body,false);
  assert.deepEqual(destinations,[expected]);
 }
});

test('a lost workspace creation response reconciles the owned handle before retry or navigation',async()=>{
 const actor='16000000-0000-4000-8000-000000000001',workspace='16000000-0000-4000-8000-000000000002',other='16000000-0000-4000-8000-000000000003';
 for(const outcome of ['MATCH','ABSENT','FOREIGN','OTHER_SELECTION','NOT_OWNER']){
  const view=renderer(),destinations=[],calls=[];let reads=0;
  const summary={id:workspace,actorId:actor,actorRole:'CUSTOMER',name:'Created broker',handle:'created-broker',kind:'BROKER',city:null,version:1,membershipRevision:1,membershipRole:'OWNER',permissions:{capacity:true,tracking:true,team:true,owner:true}};
  const context={actorId:outcome==='FOREIGN'?other:actor,selectedWorkspaceId:outcome==='ABSENT'?null:workspace,workspaces:outcome==='ABSENT'?[]:[outcome==='NOT_OWNER'?{...summary,membershipRole:'STAFF',permissions:{capacity:true,tracking:true,team:false,owner:false}}:summary],invitations:[]};
  const session={state:'ONBOARDING',user:{id:actor,role:'DRIVER',usernameChosen:false}};
  const account={busy:false,session,request:async(path,body)=>{
   calls.push({path,body});if(body)throw new ApiError(503);
   reads++;if(reads===1)throw new ApiError(503);return context;
  },reload:async()=>({state:'ACTIVE',user:{id:actor,role:'CUSTOMER',selectedBusinessWorkspace:{id:outcome==='OTHER_SELECTION'?other:workspace,permissions:{capacity:true}}}})};
  const screen=view.compile('../src/screens/business-workspaces.tsx',{...common,Choices:'Choices',useAccount:()=>account,parseBusinessContext,router:{replace:href=>destinations.push(href)},useAccountQuery:()=>({data:null,loading:false,error:'',reload:async()=>{}})}).default;
  const render=()=>view.render(screen,{startBusiness:true});
  const button=(tree,message)=>find(tree,'Button',node=>node.props.message===message);
  find(render(),'Field',node=>node.props.message==='Business name').props.onChangeText('Created broker');
  find(render(),'Field',node=>node.props.message==='Business username').props.onChangeText('@created-broker');
  button(render(),'Create workspace').props.onPress();await settle();
  assert.equal(button(render(),'Create workspace'),undefined);
  button(render(),'Refresh').props.onPress();await settle();
  assert.equal(button(render(),'Create workspace'),undefined,'An unavailable read must keep creation held.');
  button(render(),'Refresh').props.onPress();await settle();
  const recovered=render();assert.equal(calls.filter(call=>call.body).length,1);
  if(outcome==='MATCH')assert.deepEqual(destinations,['/?view=private&workspace='+workspace]);
  else{
   assert.deepEqual(destinations,[]);
   if(['ABSENT','NOT_OWNER'].includes(outcome)){
    assert.equal(find(recovered,'Field',node=>node.props.message==='Business name').props.value,'Created broker');
    assert.equal(find(recovered,'Field',node=>node.props.message==='Business username').props.value,'@created-broker');
    assert.ok(button(recovered,'Create workspace'));
   }else if(outcome==='FOREIGN')assert.ok(button(recovered,'Refresh'));
   else assert.equal(button(recovered,'Create workspace'),undefined,'A different selected workspace returns to the workspace list.');
  }
 }
});


test('native business username keeps the displayed @ prefix within the canonical 3–60 limit',()=>{
 const view=renderer(),id='16000000-0000-4000-8000-000000000001';
 const account={busy:false,session:{state:'ONBOARDING',user:{id,role:'DRIVER',usernameChosen:false}},request:async()=>{throw Error('NO_WRITE_EXPECTED');}};
 const screen=view.compile('../src/screens/business-workspaces.tsx',{...common,Choices:'Choices',useAccount:()=>account,useAccountQuery:()=>({data:null,loading:false,error:''}),parseBusinessContext,router:{replace(){}}}).default;
 const render=()=>view.render(screen,{startBusiness:true});
 find(render(),'Field',node=>node.props.message==='Business name').props.onChangeText('የአካባቢ ድርጅት');
 for(const length of [2,3,60,61]){
  find(render(),'Field',node=>node.props.message==='Business username').props.onChangeText('@'+'A'.repeat(length));
  const tree=render(),field=find(tree,'Field',node=>node.props.message==='Business username');
  assert.equal(field.props.maxLength,61);assert.equal(field.props.value,'@'+'a'.repeat(length));
  assert.equal(find(tree,'Button',node=>node.props.message==='Create workspace').props.disabled,!(length===3||length===60));
  assert.ok(find(tree,'Copy',node=>node.props.message==='Use 3–60 English letters, numbers, underscores or hyphens. Start with a letter or number.'));
 }
});

test('account listing switch shows the inverse of hideExamples and confirms changes for the same user',async()=>{
 const view=renderer(),writes=[];
 const account={
  session:{user:{id:'member',hideExamples:false}},
  async request(path,body){writes.push({path,body});return body;},
  async reload(){account.session.user.hideExamples=writes.at(-1).body.hideExamples;return account.session;},
 };
 const {ExampleVisibilitySetting}=view.compile('../src/components/example-visibility-setting.tsx',{...nativeComponents,useAccount:()=>account});
 const toggle=()=>find(view.render(ExampleVisibilitySetting),'Switch',node=>node.props.accessibilityLabel==='Show example listings').props;
 assert.equal(toggle().value,true);
 toggle().onValueChange(false);
 assert.equal(toggle().disabled,true);
 toggle().onValueChange(true);
 await settle();
 assert.deepEqual(writes,[{path:'/api/account/example-visibility',body:{hideExamples:true}}]);
 assert.equal(toggle().value,false);
 account.reload=async()=>({user:{id:'different-user',hideExamples:false}});
 toggle().onValueChange(true);
 await settle();
 assert.deepEqual(writes.at(-1).body,{hideExamples:false});
 assert.equal(toggle().value,false);
 assert.ok(find(view.render(ExampleVisibilitySetting),'ErrorText',node=>node.props.message==='Could not save this preference. Try again.'));
});
