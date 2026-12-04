import {trackingLocationCopy} from '../src/localization/location-copy.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {currentTrackingLocation} from '../src/api/tracking.ts';
import {TRACKING_JOURNEY,trackingNextStatuses,trackingProgress} from '../../../src/lib/tracking-progress.js';

// Exercise the screen's navigation/event contract without a map SDK or backend.
function workspace(status='CREATED',presentation,location=null,canViewLocation=true){
 const source=readFileSync(new URL('../src/components/tracking-workspace.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const states=[];let cursor=0,blur=()=>{},background=()=>{};
 const node=(type,props)=>({type,props:props||{}});
 const react={useState:initial=>{const index=cursor++;if(!(index in states))states[index]=initial;return[states[index],next=>{states[index]=typeof next==='function'?next(states[index]):next;}];},useRef:value=>({current:value}),useCallback:fn=>fn,useEffect:fn=>{fn();}};
 const native={AppState:{addEventListener:(_event,fn)=>{background=fn;return{remove(){}};}},StyleSheet:{create:value=>value,absoluteFill:{}},Image:'Image',Modal:'Modal',Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',View:'View'};
 const t=(text,values={})=>text.replace(/\{(\w+)\}/g,(_,key)=>String(values[key]));
 const dependencies={'../localization/location-copy':{trackingLocationCopy},react,'react/jsx-runtime':{jsx:node,jsxs:node},'react-native':native,'expo-router':{Link:'Link',useFocusEffect:fn=>{blur=fn();}},'../localization/provider':{useLanguage:()=>({t,locale:'en'})},'./tracking-map':{TrackingMap:'TrackingMap'},'./truck-authority':{TruckAuthorityBadges:'TruckAuthorityBadges'},'./app-icon':{AppIcon:'AppIcon'},'../api/tracking':{statusLabel:value=>value,currentTrackingLocation},'../../../../src/lib/tracking-progress.js':{TRACKING_JOURNEY,trackingNextStatuses,trackingProgress},'../../../../src/lib/vehicle-configurations':{vehicleConfigurationImage:()=>'/truck.svg'},'../api/http':{apiOrigin:'http://127.0.0.1'},'../session/chat-visibility':{blockChatReading(){}}};
 dependencies['./ui']={palette:{blue:'#155eef',border:'#d7dfeb',borderSoft:'#e5eaf1',canvas:'#f3f5f7',ink:'#0b1d3a',muted:'#526375'}};
 dependencies['../../../../src/lib/demo-tracking-identity.js']={isDemoTrackingShipment:()=>false};
 dependencies['./tracking-demo-label']={TrackingDemoLabel:'TrackingDemoLabel'};
 const exports={};new Function('require','exports',compiled)(name=>{assert.ok(name in dependencies,`unexpected dependency ${name}`);return dependencies[name];},exports);
 const props={code:'Synthetic',status,route:[],location,truck:{platformNumber:'LG-1',make:'Truck',model:'Test',configuration:'Pickup truck',providerName:'Synthetic provider',providerHandle:'synthetic',driverName:'First',driverPhone:'',contactPhone:''},presentation,canViewLocation,children:node('Card',{children:node('Title',{message:'Tracking update'})})};
 return{render(){cursor=0;return exports.TrackingWorkspace(props);},blur(){blur();},background(){background('background');}};
}
function find(tree,predicate){if(!tree||typeof tree!=='object')return null;if(predicate(tree))return tree;const children=tree.props?.children;for(const child of Array.isArray(children)?children:[children]){const result=find(child,predicate);if(result)return result;}return null;}
const button=(tree,label)=>find(tree,item=>item.type==='Pressable'&&item.props.accessibilityLabel===label);
const modal=tree=>find(tree,item=>item.type==='Modal');
test('truck profile navigation dismisses its overlay before leaving Tracking',()=>{
 const view=workspace();button(view.render(),'Vehicle details').props.onPress();
 let tree=view.render();assert.equal(modal(tree).props.visible,true);
 const profile=find(tree,item=>item.type==='Link'&&item.props.href?.pathname==='/transporter');assert.ok(profile);assert.equal(profile.props.href.params.origin,'tracking');
 profile.props.onPress();assert.equal(modal(view.render()).props.visible,false);
});
test('route blur and background close Tracking overlays before another screen is visible',()=>{
 const view=workspace();
 for(const leave of [()=>view.blur(),()=>view.background()]){
  let tree=view.render();button(tree,'Vehicle details').props.onPress();button(tree,'Open shipment progress').props.onPress();
  tree=view.render();assert.equal(modal(tree).props.visible,true);assert.ok(button(tree,'Close shipment progress'));
  leave();tree=view.render();assert.equal(modal(tree).props.visible,false);assert.ok(button(tree,'Open shipment progress'));
 }
});
test('Problem does not claim that one of several allowed resume states is mandatory next',()=>{
 const tree=workspace('ISSUE').render();
 const next=find(tree,item=>item.type==='Text'&&Array.isArray(item.props.children)&&item.props.children[0]==='Next');
 assert.ok(next);assert.equal(next.props.children.join(''),'Next · Waiting for a provider update.');
 const provider=workspace('ISSUE','provider').render();
 assert.ok(find(provider,item=>item.type==='Text'&&Array.isArray(item.props.children)&&item.props.children.join('')==='Next · Choose an available step.'));
});
test('provider detail keeps one current/next strip and its update below the map instead of a scrolling map overlay',()=>{
 const tree=workspace('LOADING','provider').render();
 assert.equal(button(tree,'Open shipment progress'),null);
 const scroll=find(tree,item=>item.type==='ScrollView'&&find(item,child=>child.type==='TrackingMap'));
 assert.ok(scroll);
 const items=scroll.props.children;
 const flattened=Array.isArray(items)?items:[items];
 const mapIndex=flattened.findIndex(item=>item?.type==='TrackingMap');
 const updateIndex=flattened.findIndex(item=>find(item,child=>child.type==='Title'&&child.props.message==='Tracking update'));
 assert.ok(mapIndex>=0&&updateIndex>mapIndex);
 assert.equal(flattened.filter(item=>find(item,child=>child.type==='Text'&&Array.isArray(child.props.children)&&child.props.children[0]==='Current')).length,1);
});

test('retired Tracking points do not appear as current radius/time or map locations',()=>{
 for(const source of ['MANUAL','MANUAL_ADMIN','INFERRED']){
  const tree=workspace('CREATED','provider',{latitude:9,longitude:38,radius:5,area:'Retired area',updatedAt:'2026-11-17T00:00:00Z',source}).render();
  assert.equal(find(tree,node=>node.type==='TrackingMap').props.location,null);
  assert.equal(find(tree,node=>node.type==='Text'&&String(node.props.children).includes('Within 5 km of the map pin')),null);
 }
});

test('provider and shipment maps name only the authorized area, with the shipment radius and report details',()=>{
 const location={latitude:9,longitude:38,radius:3,area:'Around Adama, Ethiopia',updatedAt:'2026-11-17T00:00:00Z',source:'MOBILE'};
 const text=(tree,pattern)=>find(tree,node=>node.type==='Text'&&pattern.test(String(node.props.children)));
 for(const presentation of ['provider','map']){
  const view=workspace('IN_TRANSIT',presentation,location),tree=view.render();
  assert.deepEqual(find(tree,node=>node.type==='TrackingMap').props.location,location);
  assert.ok(text(tree,/^Around Adama, Ethiopia · Within 3 km of the map pin$/));
  if(presentation==='map')button(tree,'Open shipment progress').props.onPress();
  assert.ok(text(view.render(),/^Approximate location · Driver’s phone · Location updated /));
 }
 const hidden=workspace('IN_TRANSIT','map',location,false).render();
 assert.equal(find(hidden,node=>node.type==='TrackingMap').props.location,null);
 assert.equal(text(hidden,/Adama|Within 3 km|Driver’s phone|Location updated/),null);
});
