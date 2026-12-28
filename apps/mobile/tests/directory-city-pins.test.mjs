import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {directoryGroups,directoryGroupLabel,emptyDirectoryFilters} from '../../../src/lib/transporter-directory.ts';
import {directoryClusterTap,nativeDirectoryPinLayout} from '../src/map/directory-pins.ts';

const city=[39,9];
function marker(company,index){return {company,key:(company?'fleet':'independent')+'-'+index,point:city};}
for(const [fleets,drivers] of [[1,1],[2,1],[1,2],[2,2]]){
 test(`a city with ${fleets} fleet operators and ${drivers} other transporters has separate native pins and choosers`,()=>{
  const groups=directoryGroups([...Array.from({length:fleets},(_,i)=>marker(true,i)),...Array.from({length:drivers},(_,i)=>marker(false,i))]);
  const result=nativeDirectoryPinLayout(groups,groups.map(()=>[156,146]),[320,400],[]);
  assert.equal(result.overflow.length,0);assert.equal(result.slots.length,2);
  const kinds=new Map(result.slots.map(({members})=>[directoryGroupLabel(members,false),members]));
  assert.equal(kinds.get('Multi Fleet Operators').length,fleets);assert.ok(kinds.get('Multi Fleet Operators').every(m=>m.company));
  assert.equal(kinds.get('Transporters').length,drivers);assert.ok(kinds.get('Transporters').every(m=>!m.company));
  assert.notDeepEqual(result.slots[0].offset,result.slots[1].offset);
  assert.deepEqual(groups.map(g=>g[0].point),[city,city]);
 });
}
test('when controls occupy the viewport, both populations remain reachable and independently countable',()=>{
 const groups=directoryGroups([marker(true,0),marker(true,1),marker(false,0)]);
 const {slots,overflow}=nativeDirectoryPinLayout(groups,groups.map(()=>[40,40]),[80,80],[{left:0,top:0,right:80,bottom:80}]);
 assert.equal(slots.length,0);assert.equal(overflow.filter(m=>m.company).length,2);assert.equal(overflow.filter(m=>!m.company).length,1);
});

test('the selected fleet garage gets an available tap target before its nearby vehicle cluster',()=>{
 const garage=marker(true,0),vehicles=[marker(false,0),marker(false,1),marker(false,2)];
 const points=[[44,68],[48,48]],viewport=[123,128];
 const outside=nativeDirectoryPinLayout([vehicles,[garage]],points,viewport,[]);
 const inside=nativeDirectoryPinLayout([vehicles,[garage]],points,viewport,[],garage.key,garage.key);
 assert.ok(outside.overflow.includes(garage));
 assert.deepEqual(inside.slots[0].members,[garage]);
 assert.equal(inside.overflow.includes(garage),false);
});

test('a selected independent provider and its revealed vehicle at one city keep separate tap targets',()=>{
 const driver=marker(false,0),vehicle={...marker(false,1),truck:{id:'van'}};
 const groups=directoryGroups([driver,vehicle]);
 const layout=nativeDirectoryPinLayout(groups,[[156,91],[156,91]],[320,188],[],driver.key,driver.key);
 assert.equal(layout.overflow.length,0);assert.equal(layout.slots.length,2);
 assert.deepEqual(layout.slots.map(slot=>slot.members),[[driver],[vehicle]]);
 assert.notDeepEqual(layout.slots[0].offset,layout.slots[1].offset);
});

test('separable clusters zoom in bounded stages and ignore repeated input in flight',()=>{
 const members=[marker(true,1),{...marker(true,2),point:[city[0]+.005,city[1]]}],camera={zoom:5,target:null,settleBy:0};
 for(const expected of [7,9,11,13]){
  const step=directoryClusterTap(members,camera,100,20);
  assert.equal(step.kind,'zoom');assert.equal(step.zoom,expected);assert.ok(Math.abs(step.center[0]-39.0025)<1e-8);
  assert.equal(directoryClusterTap(members,{...camera,target:expected,settleBy:700},101,20).kind,'wait');
  camera.zoom=expected;
 }
 const chooser=directoryClusterTap(members,camera,500,20);
 assert.equal(chooser.kind,'choose');assert.deepEqual(chooser.keys,members.map(m=>m.key));assert.ok(Math.abs(chooser.center[0]-39.0025)<1e-8);
 assert.deepEqual(directoryClusterTap([members[1]],{zoom:2,target:3,settleBy:500},100,20),{kind:'select',member:members[1]});
 assert.equal(directoryClusterTap(members,{zoom:10,target:null,settleBy:0},100,10).kind,'choose');
});
test('a merged public group zooms around its published coordinates and can separate into direct selections',()=>{
 const east={...marker(false,1),point:[179,8]},west={...marker(false,2),point:[-179,10]};
 const group=directoryClusterTap([east,west],{zoom:7,target:null,settleBy:0},100,20);
 assert.equal(group.kind,'zoom');assert.deepEqual(group.center,[-180,9]);
 assert.equal(directoryClusterTap([west],{zoom:group.zoom,target:null,settleBy:0},800,20).kind,'select');
});


test('a spread group leaves room for map controls while an identical city opens directly',()=>{
 const first=marker(false,1),second=marker(false,2),members=[first,{...second,point:[39.1,9.1]}],camera={zoom:5,target:null,settleBy:0},viewport=[320,360];
 assert.equal(directoryClusterTap(members,camera,0,20,{points:[[20,100],[100,160]],viewport}).zoom,6);
 assert.deepEqual(directoryClusterTap([first,second],camera,0,20,{points:[[120,140],[120,140]],viewport}),{kind:'choose',keys:[first.key,second.key],center:city});
});

test('a shared-city chooser can reveal independently tappable markers without moving their published points',()=>{
 const fleet=marker(true,0),first=marker(false,1),second=marker(false,2);
 const groups=directoryGroups([fleet,first,second]),points=[[160,180],[160,180]],keys=[first.key,second.key];
 const roomy=nativeDirectoryPinLayout(groups,points,[320,400],[],undefined,undefined,keys);
 assert.equal(roomy.slots.length,3);
 assert.equal(roomy.slots[0].members[0],fleet);
 assert.deepEqual(roomy.slots.slice(1).map(slot=>slot.members),[[first],[second]]);
 assert.deepEqual(roomy.slots.map(slot=>slot.separated),[undefined,true,true]);
 assert.notDeepEqual(roomy.slots[1].offset,roomy.slots[2].offset);
 assert.deepEqual(roomy.slots.slice(1).map(slot=>slot.points[0]),[points[0],points[0]]);
 assert.deepEqual(first.point,city);
 const compact=nativeDirectoryPinLayout(groups,[[56,80],[56,80]],[112,160],[],undefined,undefined,keys);
 assert.ok(compact.slots.some(slot=>slot.members.length===2&&slot.members.includes(first)));
});

function directoryNavigationRuntime(window){
 const source=readFileSync(new URL('../../../src/lib/use-directory-navigation.ts',import.meta.url),'utf8');
 const {outputText}=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}});
 const slots=[];let index=0,cleanup;
 const react={
  useState(initial){const slot=index++;if(!(slot in slots))slots[slot]=typeof initial==='function'?initial():initial;return [slots[slot],value=>{slots[slot]=value;}];},
  useCallback(fn){return fn;},
  useEffect(effect){if(!cleanup)cleanup=effect()??(()=>{});},
 };
 const hooks={};
 new Function('require','exports','window',outputText)(id=>id==='react'?react:{emptyDirectoryFilters},hooks,window);
 return {
  render(scope='member-workspace',keepCheckpoint=false){index=0;return hooks.useDirectoryNavigation('','',scope,keepCheckpoint);},
  unmount(){cleanup?.();cleanup=undefined;slots.length=0;},
 };
}

test('the retained fleet garage restores the fleet overview before vehicle and cluster drill-downs',()=>{
 const {render}=directoryNavigationRuntime();
 let nav=render();
 nav.update({query:'fleet',list:true});
 nav.select('fleet');nav=render();
 const camera={center:city,zoom:9};
 nav.remember({camera,scroll:36});
 nav.beginClusterZoom();nav.openGroup(['vehicle-a','vehicle-b']);nav.select('fleet','vehicle-a');nav=render();
 assert.equal(nav.view.truckId,'vehicle-a');
 assert.equal(nav.backToProvider('other-fleet'),false);
 assert.equal(nav.backToProvider('fleet'),true);
 nav=render();
 assert.equal(nav.view.truckId,'');
 assert.deepEqual(nav.restored,{camera,scroll:36});
 assert.equal(nav.back(),true);
 nav=render();
 assert.equal(nav.view.chosen,'');
 assert.equal(nav.view.query,'fleet');
 assert.equal(nav.view.list,true);
});

test('the compact cluster opens collapsed and returns from its list or selected vehicle at the saved camera',()=>{
 const {render}=directoryNavigationRuntime();
 const camera={center:city,zoom:20},keys=['vehicle-a','vehicle-b'];
 let nav=render();
 nav.select('fleet');nav.remember({camera});nav.openGroup(keys,camera);nav=render();
 assert.deepEqual(nav.view.clusterKeys,keys);
 assert.equal(nav.view.groupExpanded,false);
 nav.expandGroup();nav=render();
 assert.equal(nav.view.groupExpanded,true);
 assert.deepEqual(nav.restored.camera,camera);
 nav.select('fleet','vehicle-b');nav=render();
 assert.equal(nav.view.truckId,'vehicle-b');
 assert.equal(nav.back(),true);nav=render();
 assert.equal(nav.view.groupExpanded,true);
 assert.deepEqual(nav.view.clusterKeys,keys);
 assert.equal(nav.back(),true);nav=render();
 assert.equal(nav.view.groupExpanded,false);
 assert.deepEqual(nav.restored.camera,camera);
 assert.equal(nav.closeGroup(),true);nav=render();
 assert.equal(nav.view.chosen,'fleet');
 assert.deepEqual(nav.view.clusterKeys,[]);
 assert.deepEqual(nav.restored.camera,camera);
});

test('Expo breadcrumbs restore a saved fleet or search without triggering a page transition',()=>{
 const history={state:{},replaceState(state){this.state=state;},pushState(state){this.state=state;},go(){assert.fail('Expo breadcrumbs should not change pages');}};
 const window={history,addEventListener(){},removeEventListener(){}};
 const {render}=directoryNavigationRuntime(window);
 const nav=render('visitor',true);
 nav.update({query:'fleet',list:true});
 nav.select('fleet');
 nav.select('fleet','vehicle-a');
 assert.deepEqual(render('visitor',true).backTrail(true),{destination:'Fleet vehicles',search:true});
 assert.equal(nav.back(false,true),true);
 assert.equal(render('visitor',true).view.chosen,'fleet');
 assert.equal(history.state.loadgisticDirectory.view.truckId,'');
 nav.openGroup(['vehicle-a','vehicle-b']);nav.expandGroup();
 assert.equal(nav.back(false,true),true);
 assert.equal(render('visitor',true).view.groupExpanded,false);
 assert.equal(nav.closeGroup(true),true);
 assert.deepEqual(render('visitor',true).view.clusterKeys,[]);
 assert.equal(nav.back(true,true),true);
 assert.equal(render('visitor',true).view.query,'fleet');
 assert.equal(history.state.loadgisticDirectory.view.list,true);
});

test('Expo consumes its scoped vehicle checkpoint once when the router replaces browser history state',()=>{
 const history={state:{},replaceState(state){this.state=state;},pushState(state){this.state=state;}};
 const {render,unmount}=directoryNavigationRuntime({history,addEventListener(){},removeEventListener(){}});
 const nav=render('visitor',true);
 nav.select('fleet','vehicle-a');
 const camera={center:city,zoom:9};
 nav.remember({camera,scroll:36});
 nav.checkpoint();
 unmount();
 history.state={routerEntry:2};
 assert.equal(render('different-workspace',true).view.truckId,'');
 unmount();
 history.state={routerEntry:1};
 const restored=render('visitor',true);
 assert.equal(restored.view.truckId,'vehicle-a');
 assert.deepEqual(restored.restored,{camera,scroll:36});
 unmount();
 history.state={routerEntry:3};
 assert.equal(render('visitor',true).view.truckId,'');
});

test('a completed directory camera move survives a browser tab visit without writing over its entry',()=>{
 const history={state:{routerEntry:'directory'},replaceState(state){this.state=state;}};
 const {render,unmount}=directoryNavigationRuntime({history,addEventListener(){},removeEventListener(){}});
 const nav=render();
 nav.update({query:'fleet'});
 const camera={center:city,zoom:9};
 nav.remember({camera});
 const departed=history.state;
 history.state={routerEntry:'dispatch'};
 nav.remember({camera:{center:city,zoom:10}});
 assert.deepEqual(history.state,{routerEntry:'dispatch'});
 unmount();
 history.state=departed;
 const restored=render();
 assert.equal(restored.view.query,'fleet');
 assert.deepEqual(restored.restored.camera,camera);
});
