import {vehicleAuthorityUnverified} from '../../../src/lib/public-truck-authority.js';
import {formatWeekdayDate} from '../../../src/lib/date-calendar.js';
import {capacityCoverageLabel} from '../../../src/lib/capacity-coverage-label.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {parseCapacityPage} from '../src/api/public-capacity.ts';
import {externalDestination} from '../src/api/public-content.ts';
import {capacityDetailFrame} from '../src/map/capacity-detail-frame.ts';
import {capacityStatusPresentation} from '../src/theme/capacity-status-presentation.ts';
import {availableSpacePercent,emptyShipmentPreferenceLabel,routeReportTime} from '../../../src/lib/capacity-space-estimate.js';
import {capacitySharingLabel} from '../../../src/lib/capacity-sharing.js';
import {translateMessage} from '../../../src/lib/i18n/core.js';
import {capacityMatchMessages} from '../../../src/lib/capacity-offer-decision.js';
import {localizedUpdateLabel,localizedSavedUpdate} from '../../../src/lib/i18n/update-label.js';
import {nativeMessages} from '../src/localization/messages.ts';
import {gpsMessages} from '../../../src/lib/i18n/gps-messages.ts';
const React={createElement:(type,props,...children)=>({type,props:{...props,children},children:children.flat(Infinity)}),Fragment:'Fragment'};
const style=node=>Object.assign({},...[node.props.style].flat());
function nodes(root,ancestors=[]){
 if(root===null||root===undefined||root===false)return[];
 if(Array.isArray(root))return root.flatMap(item=>nodes(item,ancestors));
 if(typeof root!=='object')return[{text:String(root),ancestors}];
 if(typeof root.type==='function')return nodes(root.type(root.props),ancestors);
 return[{...root,ancestors},...root.children.flatMap(child=>nodes(child,[...ancestors,root]))];
}
const text=tree=>nodes(tree).filter(node=>'text'in node).map(node=>node.text).join(' ');
function fixture(extra={}){return parseCapacityPage({items:[{id:'public-signal',status:'PARTIAL',assigned_driver_first_name:'Public first name',assigned_driver_portrait_url:'/api/public/driver-portraits/00000000-0000-4000-8000-000000000001',provider_name:'Public provider',provider_handle:'public-provider',vehicle_make:'Public truck',cargo_configuration:'Pickup truck',assigned_driver_phone:'+251922809000',accepts_partial_load:true,...extra}],hasMore:false}).items[0];}
function components({expanded=null,locale='en'}={}){
 const messages=locale==='en'?{}:{...JSON.parse(readFileSync(new URL(`../../../src/lib/i18n/messages/${locale}.json`,import.meta.url),'utf8')),...nativeMessages[locale],...gpsMessages[locale]},calls=[],changes=[],translated=[];
 const t=(message,values={})=>{translated.push(message);return translateMessage(messages,message,values);};
 const dependencies={vehicleAuthorityUnverified,React,formatWeekdayDate,PartialLoadWarning:"PartialLoadWarning",capacityCoverageLabel,CapacityCoverageIndicators:'CoverageIndicators',useState:initial=>[initial===null?expanded:initial,value=>changes.push(value)],useLanguage:()=>({t,locale}),Image:'Image',Pressable:'Pressable',Text:'Text',View:'View',Link:'Link',Linking:{openURL:async url=>{calls.push(url);}},AppIcon:'AppIcon',PublicCardImage:'PublicCardImage',TruckAuthorityBadges:'TruckAuthorityBadges',ErrorText:'ErrorText',StyleSheet:{create:value=>value,flatten:values=>Object.assign({},...values.filter(Boolean))},palette:{blue:'#155eef',ink:'#0b1d3a',muted:'#526875'},apiOrigin:'http://127.0.0.1:3100',vehicleConfigurationImage:()=>'/truck.png',capacityStatusPresentation,availableSpacePercent,emptyShipmentPreferenceLabel,routeReportTime,capacitySharingLabel,externalDestination,localizedUpdateLabel,localizedSavedUpdate,capacityMatchMessages};
 function compile(path){
  const source=ts.createSourceFile(path,readFileSync(new URL(path,import.meta.url),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const stripped=ts.factory.updateSourceFile(source,source.statements.filter(node=>!ts.isImportDeclaration(node)));
  const compiled=ts.transpileModule(ts.createPrinter().printFile(stripped),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText,exports={};
  new Function(...Object.keys(dependencies),'exports',compiled)(...Object.values(dependencies),exports);
  return exports;
 }
 dependencies.ExampleBadge=compile('../src/components/example-badge.tsx').ExampleBadge;
 const exports=compile('../src/components/capacity-truck-details.tsx');
 return {...exports,calls,changes,translated,t};
}
test('Dispatch shows missing authority beside the selected vehicle on both layouts',()=>{
 const c=components();
 for(const compact of [false,true]){
  const render=authority=>text(c.CapacityTruckDetails({compact,truck:fixture({authority})}));
  assert.match(render({externallyShareable:true}),/Unverified vehicle/);
  assert.doesNotMatch(render({permission:{verified:true}}),/Unverified vehicle/);
 }
});
test('vehicle actions retain the profile and use only published callback phones',async()=>{
 const c=components();let dismissed=false;const tree=c.CapacityTruckContact({truck:fixture({contact_phone:'+251911111111'}),onOpenProfile:()=>{dismissed=true;}});
 const calls=nodes(tree).filter(node=>node.type==='Pressable'&&node.props.accessibilityRole==='button');assert.equal(calls.length,1);
 const call=calls[0];assert.equal(call.props.accessibilityLabel,'Call driver');assert.ok(style(call).minHeight>=44);await call.props.onPress();assert.deepEqual(c.calls,['tel:+251922809000']);
 assert.deepEqual(nodes(tree).find(node=>node.type==='Link').props.href,{pathname:'/transporter',params:{handle:'public-provider',origin:'capacity'}});
 nodes(tree).find(node=>node.type==='Pressable'&&node.props.accessibilityRole==='link').props.onPress();assert.equal(dismissed,true);
 const inlineLink=nodes(c.CapacityTruckContact({truck:fixture(),inline:true})).find(node=>node.type==='Pressable'&&node.props.accessibilityRole==='link');
 assert.equal(Array.isArray(inlineLink.props.style),false);assert.equal(inlineLink.props.style.minHeight,44);assert.equal(inlineLink.props.style.minWidth,142);
 const absent=fixture({assigned_driver_phone:'',contact_phone:'',phone:'+251911111111',driver_phone:'+251933333333'});
 assert.equal(nodes(c.CapacityTruckContact({truck:absent})).filter(node=>node.props?.accessibilityRole==='button').length,0);
 assert.ok(text(c.CapacityTruckContact({truck:absent})).includes('Transporter profile'));
 assert.equal(c.CapacityTruckContact({truck:{...absent,handle:''}}),null);
 const provider=fixture({assigned_driver_phone:null,contact_phone:'+251911111111'});
 for(const truck of [provider,{...provider,driverPhone:'invalid'}]){
  const fallback=c.CapacityTruckContact({truck}),action=nodes(fallback).find(node=>node.props?.accessibilityRole==='button');
  assert.equal(action.props.accessibilityLabel,'Call transporter');await action.props.onPress();assert.equal(c.calls.at(-1),'tel:+251911111111');
 }
});
test('Assign shipment and the single authorized callback lead the private vehicle actions',()=>{
 const c=components(),trackingHref='/business-tracking?workspace=authorized-workspace';
 const actions=nodes(c.CapacityTruckContact({truck:fixture({contact_phone:'+251911111111'}),profile:true,inline:true,trackingHref}));
 const call=actions.filter(node=>node.type==='Pressable'&&node.props.accessibilityRole==='button');
 assert.equal(call.length,1);
 assert.equal(call[0].props.accessibilityLabel,'Call driver');
 const links=actions.filter(node=>node.type==='Link');
 assert.equal(links[0].props.href,trackingHref);
 assert.equal(Array.isArray(links[0].children[0].props.style),false);
 assert.match(text(links[0]),/Assign shipment/);
 assert.match(text(links[1]),/Vehicle capacity profile/);
});
test('the capacity header keeps concise public identity and portrait without location or contact prose',()=>{
 const c=components(),truck=fixture({capacity_confirmation_needed:true}),tree=c.CapacityTruckDetails({truck,showAvailability:true}),all=nodes(tree);
 assert.equal(all.filter(node=>node.type==='Text'&&text(node)==='Public first name · @public-provider').length,1);
 const portrait=all.find(node=>node.type==='PublicCardImage');assert.equal(portrait.props.path,truck.portrait);assert.equal(portrait.props.identity,'person');assert.equal(portrait.props.compact,true);
 assert.ok(text(tree).includes('Confirm availability directly.'));
 const oldLocation=fixture({capacity_confirmation_needed:false,location_is_last_reported:true,location_source:'MOBILE',location_lat:9,location_lng:38});
 const oldLocationText=text(c.CapacityTruckDetails({truck:oldLocation}));
 assert.doesNotMatch(oldLocationText,/Last reported area|Confirm availability directly|Location unavailable|Phone not published|Available space/);
 assert.match(text(c.CapacityTruckDetails({truck:{...truck,handle:''}})),/Public first name · Public provider/);
 assert.doesNotMatch(text(c.CapacityTruckDetails({truck:{...truck,handle:'',provider:truck.driver}})),/Public first name · Public first name/);
});
test('vehicle details identify a trusted example and offer its profile instead of a callback',()=>{
 const c=components();
 const example=fixture({account_is_demo:true,location_is_demo:false,contact_phone:'+12025550100'});
 assert.equal(example.driverPhone,'');
 assert.equal(example.providerPhone,'');
 assert.match(text(c.CapacityTruckDetails({truck:example})),/Example vehicle/);
 assert.equal(nodes(c.CapacityTruckDetails({truck:example})).filter(node=>node.text==='Example vehicle').length,1);
 const contact=c.CapacityTruckContact({truck:{...example,driverPhone:'+12025550101'}});
 assert.equal(text(contact).trim(),'Transporter profile');
 assert.equal(nodes(contact).filter(node=>node.props?.accessibilityRole==='button').length,0);
 for(const account_is_demo of [false,undefined,'true',1]){
  assert.equal(text(c.CapacityTruckDetails({truck:fixture({account_is_demo,location_is_demo:true})})).includes('Example vehicle'),false);
 }
 for(const locale of ['am','om','so']){
  const translated=components({locale}),label=translated.t('Example vehicle');
  assert.notEqual(label,'Example vehicle');
  assert.ok(text(translated.CapacityTruckDetails({truck:fixture({account_is_demo:true})})).includes(label));
 }
});
test('partial space estimate appears only with report provenance and translates on the phone',()=>{
 const legacy=fixture({available_percent:50,available_percent_reported_at:null});
 assert.equal(legacy.availablePercent,null);
 assert.ok(!text(components().CapacityTruckDetails({truck:legacy,showAvailability:true})).includes('50%'));
 const reported=fixture({available_percent:40,available_percent_reported_at:'2026-10-26T10:00:00Z'});
 assert.equal(reported.availablePercent,40);
 assert.ok(text(components().CapacityTruckDetails({truck:reported,showAvailability:true})).includes('Available space: 40%'));
 for(const locale of ['am','om']){
  const c=components({locale}),translated=c.t('Available space: {percent}%',{percent:40});
  assert.notEqual(translated,'Available space: 40%');
  assert.ok(text(c.CapacityTruckDetails({truck:reported,showAvailability:true})).includes(translated));
 }
});
test('an Empty vehicle shows its saved shipment preference in every supported language',()=>{
 const preferences=[
  [false,true,'Partial shipments only'],
  [true,false,'Full vehicle shipments only'],
  [true,true,'Partial or full vehicle shipments'],
 ];
 for(const locale of ['en','am','om']){
  const c=components({locale});
  for(const [accepts_full_load,accepts_partial_load,label] of preferences){
   const truck=fixture({status:'EMPTY',accepts_full_load,accepts_partial_load});
   const details=text(c.CapacityTruckDetails({truck,showAvailability:true}));
   assert.ok(details.includes(c.t('Available space: {percent}%',{percent:100})));
   assert.ok(details.includes(c.t(label)));
  }
 }
});
test('document groups count only current reviews, expand public dates and disclose no source files',()=>{
 const c=components({expanded:'driver'}),truck=fixture({owner_verification_badges:[{type:'BUSINESS_LICENSE',verified:true}],driver_verification_badges:[{type:'DRIVER_IDENTITY',verified:true,reviewedAt:'2026-10-22',storage_path:'private-file'},{type:'DRIVER_IDENTITY',verified:true,expired:true,expiresOn:'2020-01-01'}]}),tree=c.CapacityDocumentGroups({truck}),all=nodes(tree),buttons=all.filter(node=>node.type==='Pressable');
 assert.deepEqual(buttons.map(button=>button.props.accessibilityLabel),['Driver documents','Vehicle documents']);for(const button of buttons)assert.ok(style(button).minHeight>=44);
 assert.doesNotMatch(text(tree),/business licen[sc]e/i);
 assert.equal(buttons[0].props['aria-expanded'],true);assert.ok(text(tree).includes('1 of 2 reviewed'));assert.ok(text(tree).includes('Expired'));assert.ok(text(tree).includes(formatWeekdayDate('2020-01-01','en')));assert.ok(text(tree).includes('Reviewed '+formatWeekdayDate('2026-10-22','en')+'.'));
 assert.ok(!JSON.stringify(tree).includes('private-file'));assert.equal(all.filter(node=>node.type==='Link').length,0);buttons[0].props.onPress();assert.deepEqual(c.changes,[null]);
 const empty=components({expanded:'driver'}).CapacityDocumentGroups({truck:fixture()});assert.ok(text(empty).includes('No current reviewed evidence.'));assert.ok(!text(empty).includes('Loadgistic reviewed'));
});
test('contact and evidence labels translate in Amharic and Afaan Oromo without translating public identities',()=>{
 for(const locale of ['am','om']){
  const c=components({expanded:'driver',locale}),truck=fixture({driver_verification_badges:[{type:'DRIVER_IDENTITY',verified:true,reviewedAt:'2026-10-22'}]}),details=c.CapacityTruckDetails({truck}),contact=c.CapacityTruckContact({truck}),value=text(details)+' '+text(contact)+' '+text(c.CapacityDocumentGroups({truck}));
  for(const message of ['Call driver','Driver documents','Vehicle documents','Loadgistic reviewed','Driving licence','{reviewed} of {total} reviewed']){const translated=c.t(message,{reviewed:1,total:1});assert.notEqual(translated,message,locale+': '+message);assert.ok(value.includes(translated),locale+': visible '+message);}
  const providerCall=c.t('Call transporter');assert.notEqual(providerCall,'Call transporter');
  assert.ok(text(c.CapacityTruckContact({truck:{...truck,driverPhone:'',providerPhone:'+251911111111'}})).includes(providerCall));
  assert.ok(value.includes(truck.driver+' · @'+truck.handle));assert.ok(!value.includes(truck.provider));
  assert.ok(text(c.CapacityTruckDetails({truck:{...truck,handle:''}})).includes(truck.driver+' · '+truck.provider));
  assert.ok(!c.translated.includes(truck.driver)&&!c.translated.includes(truck.provider)&&!c.translated.includes('@'+truck.handle),'record identities remain unaltered');
 }
});
test('truck-only modal sizing keeps its map center and leaves sixteen-pixel viewport edges for content',()=>{
 for(const [width,height,top,mapHeight] of [[320,640,252,320],[390,844,240,538],[1365,900,160,680]]){
  const host={left:0,top,width,height:mapHeight},frame=capacityDetailFrame(host,{width,height});assert.equal(frame.top+frame.height/2,top+mapHeight/2);assert.ok(frame.left>=0&&frame.left+frame.width<=width);assert.ok(frame.top>=0&&frame.top+frame.height<=height);assert.ok(frame.height>=mapHeight,'authorized details may use viewport room beyond the map');
  const content={top:frame.top+16,bottom:frame.top+frame.height-16};assert.ok(content.top>=16&&content.bottom<=height-16);
 }
});

test('sample vehicle identity uses its published number and configuration with only the public profile action',()=>{
 const truck=fixture({account_is_demo:true,vehicle_make:'Isuzu',vehicle_model:'NPR',platform_number:'LG-TRK-007',provider_handle:'north-freight'});
 const c=components(),details=c.CapacityTruckDetails({truck}),body=text(details);
 assert.ok(body.includes('LG-VEH-007 · '+c.t(truck.configuration)));assert.match(body,/@north-freight/);assert.match(body,/Example vehicle/);assert.doesNotMatch(body,/Example network/);
 const contact=c.CapacityTruckContact({truck,profile:false,onOpenProfile:()=>{}});
 const links=nodes(contact).filter(n=>n.type==='Link');
 assert.equal(links.length,1);
 const publicProfile=links.find(link=>link.props.href.params?.handle==='north-freight');
 assert.deepEqual(publicProfile.props.href.params,{handle:'north-freight',origin:'capacity'});
 const granted=c.CapacityTruckContact({truck,profile:true,onOpenProfile:()=>{}});
 assert.deepEqual(nodes(granted).find(n=>n.type==='Link').props.href.params,{handle:'north-freight',origin:'capacity',vehicle:'LG-VEH-007'});
 assert.deepEqual(c.calls,[]);
});

test('a vehicle map below the fold or partly scrolled away still opens a readable trip dialog',()=>{
 const viewport={width:320,height:650};
 for(const top of [-330,425,760]){
  const frame=capacityDetailFrame({left:12,top,width:296,height:430},viewport);
  assert.ok(frame.height>=440);assert.ok(frame.width>=296);assert.ok(frame.top>=0&&frame.top+frame.height<=viewport.height);
 }
});

test('guest Dispatch offers a local assignment preview and gates calls with no partner search or sample contact',()=>{
 const c=components(),truck=fixture({account_is_demo:true,contact_phone:'+251911111111'});
 const tree=c.CapacityTruckContact({truck,previewDispatch:true,compact:true,hideProfile:true});
 const links=nodes(tree).filter(node=>node.type==='Link');
 assert.deepEqual(links.map(link=>link.props.href),['/account?from=capacity']);
 assert.equal(links[0].children[0].props.accessibilityLabel,'Call driver');
 const start=nodes(tree).find(node=>node.type==='Pressable'&&node.props.accessibilityRole==='button');
 assert.match(text(start),/Assign shipment/);
 start.props.onPress();
 assert.deepEqual(c.changes,[true]);
 assert.doesNotMatch(text(tree),/Connect with Transporter|Add to Network/);
 assert.deepEqual(c.calls,[]);
 const readOnly=c.CapacityTruckContact({truck,profile:true,hideProfile:true,compact:true});
 assert.equal(readOnly,null);
});
