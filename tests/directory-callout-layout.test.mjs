import test from 'node:test';
import assert from 'node:assert/strict';
import {directoryCalloutLayout} from '../src/lib/directory-callout-layout.js';
import {clusterExpansionOffsets,expandedClusterLayout} from '../src/lib/map-cluster-expansion.js';

const group=(key,x,y,count=1)=>({key,point:[x,y],count});
const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
test('nearby transporters receive separate reachable artwork or a shared local chooser',()=>{
 const records=Array.from({length:12},(_,i)=>group('truck-'+i,154+i%4,138+Math.floor(i/4),i===0?4:1));
 const controls=[{left:6,top:6,right:256,bottom:52}];
 const result=directoryCalloutLayout(records,[320,290],controls);
 assert.deepEqual([...result.pins.flatMap(p=>p.keys),...result.unplaced].sort(),records.map(r=>r.key).sort());
 assert.ok(result.pins.length>0&&result.pins.length<records.length);
 assert.deepEqual(result.unplaced,[]);
 for(const [i,pin] of result.pins.entries()){
  assert.ok(Math.hypot(...pin.offset)<=53,'a short pin stays beside its real point');
  assert.ok(!controls.some(control=>intersects(control,pin.box)));
  assert.ok(!result.pins.slice(i+1).some(other=>intersects(other.box,pin.box)));
 }
 assert.deepEqual(directoryCalloutLayout([...records].reverse(),[320,290],controls),result);
});
test('a short map retains a separate list for blocked locations, including when no pin fits',()=>{
 const near=group('near',50,22),far=group('far',345,65);
 const controls=[{left:0,top:0,right:180,bottom:108}];
 assert.deepEqual(directoryCalloutLayout([near],[370,108],controls),{pins:[],unplaced:['near']});
 const withFreeCity=directoryCalloutLayout([near,far],[370,108],controls);
 assert.deepEqual(withFreeCity.pins.map(p=>p.keys),[['far']]);
 assert.deepEqual(withFreeCity.unplaced,['near']);
});
test('panning away never brings an out-of-view city into a local chooser',()=>{
 const result=directoryCalloutLayout([group('offscreen',-10,90),group('visible',140,130)],[320,290]);
 assert.deepEqual(result.pins.map(p=>p.keys),[['visible']]);assert.deepEqual(result.unplaced,[]);
});

test('co-located fleets and drivers keep independent hit areas, counts and overflow even when dense',()=>{
 for(const counts of [[1,1],[4,1],[1,3],[4,3]]){
  const records=['company','truck'].map((kind,index)=>({...group(kind,156,145,counts[index]),kind}));
  const layout=directoryCalloutLayout(records,[320,290]);
  assert.equal(layout.pins.length,2);
  assert.deepEqual(layout.unplaced,[]);
  assert.ok(!intersects(layout.pins[0].box,layout.pins[1].box));
  assert.ok(layout.pins.every(pin=>pin.keys.length===1));
 }
 const records=Array.from({length:18},(_,i)=>({...group('m'+i,140+i%3,130+Math.floor(i/3)),kind:i%2?'company':'truck'}));
 const result=directoryCalloutLayout(records,[300,280]);
 const kinds=new Map(records.map(r=>[r.key,r.kind]));
 assert.deepEqual([...result.pins.flatMap(p=>p.keys),...result.unplaced].sort(),records.map(r=>r.key).sort());
 assert.ok(result.pins.every(pin=>pin.keys.every(key=>kinds.get(key)===pin.kind)));
});

test('a selected fleet keeps its depot callout when only one position is available',()=>{
 const garage={...group('depot',58,59),kind:'company'};
 const vehicles={...group('vehicles',58,59,6),kind:'truck'};
 const viewport=[124,108],controls=[{left:0,right:73,top:0,bottom:108}];
 const browse=directoryCalloutLayout([garage,vehicles],viewport,controls);
 assert.deepEqual(browse.pins.map(pin=>pin.key),['vehicles']);
 const selected=directoryCalloutLayout([{...garage,priority:true},vehicles],viewport,controls);
 assert.deepEqual(selected.pins.map(pin=>pin.key),['depot']);
 assert.deepEqual(selected.unplaced,['vehicles']);
});

test('cluster taps advance at most two zoom levels and open the list at city detail',async()=>{
 const {directoryClusterZoom,directoryGroupFocusZoom}=await import('../src/lib/directory-cluster-zoom.js');
 assert.deepEqual([5,7,9,11,13].map(zoom=>directoryClusterZoom(zoom,20)),[7,9,11,13,null]);
 assert.equal(directoryClusterZoom(12.5,18),13);
 assert.equal(directoryClusterZoom(10,11),11);
 assert.equal(directoryClusterZoom(11,11),null);
 assert.equal(directoryClusterZoom(14,18),null);
 const spread=[[90,90],[155,165]];
 assert.equal(directoryClusterZoom(7,20,{points:spread,viewport:[320,375]}),8);
 assert.equal(directoryClusterZoom(7,20,{points:spread,viewport:[1200,800]}),9);
 assert.equal(directoryClusterZoom(7,20,{points:[[50,40],[50,40]],viewport:[320,220]}),null);
 assert.equal(directoryClusterZoom(12,20,{points:[[50,40],[54,41]],viewport:[320,220]}),null);
 assert.equal(directoryClusterZoom(12,20,{points:[[50,40],[89,41]],viewport:[320,220]}),13);
 assert.equal(directoryGroupFocusZoom(5,18),11);
 assert.equal(directoryGroupFocusZoom(12,18),12);
 assert.equal(directoryGroupFocusZoom(5,9),9);
});
test('shared-location expansion gives each item a bounded independent screen target',()=>{
 const points=Array.from({length:5},()=>[160,155]);
 const toolbar={left:0,right:320,top:0,bottom:58};
 const offsets=clusterExpansionOffsets(points,[320,310],60,[toolbar]);
 assert.ok(offsets);
 assert.deepEqual(clusterExpansionOffsets(points,[320,310],60,[toolbar]),offsets);
 const boxes=offsets.map(([dx,dy])=>({left:160+dx-34,right:160+dx+34,top:155+dy-34,bottom:155+dy+34}));
 assert.ok(boxes.every((box,index)=>box.left>=0&&box.right<=320&&box.top>=58&&box.bottom<=310
  &&boxes.slice(index+1).every(other=>!intersects(box,other))));
 assert.equal(clusterExpansionOffsets(points,[120,90],60,[toolbar]),null);
 assert.deepEqual(points,Array.from({length:5},()=>[160,155]));
});
test('an unplaced group does not reserve bottom space from other markers',()=>{
 const records=[{...group('covered',15,12),kind:'company'},{...group('bottom',260,207),kind:'truck'}];
 const view=[320,250],controls=[{left:0,right:105,top:0,bottom:95}];
 const result=directoryCalloutLayout(records,view,controls);
 assert.deepEqual(result.unplaced,['covered']);
 assert.deepEqual(result.pins.flatMap(pin=>pin.keys),['bottom']);
});

test('expanded map groups retain complete, separate hit targets and an optional list at a free edge',()=>{
 const points=Array.from({length:3},()=>[160,215]);
 const controls=[
  {left:0,top:0,right:320,bottom:60},
  {left:255,top:360,right:320,bottom:420},
  {left:0,top:400,right:320,bottom:420},
  {left:110,top:110,right:170,bottom:165},
 ];
 const expanded=expandedClusterLayout(points,[320,420],54,controls);
 assert.ok(expanded);
 const {offsets,control:{left,top}}=expanded;
 const list={left,right:left+44,top,bottom:top+44};
 const pins=offsets.map(([dx,dy])=>({left:160+dx-27,right:160+dx+27,top:215+dy-27,bottom:215+dy+27}));
 assert.equal(pins.length,points.length);
 const targets=[list,...pins];
 for(const [index,target] of targets.entries()){
  assert.ok(target.left>=0&&target.right<=320&&target.top>=0&&target.bottom<=420);
  assert.ok([...controls,...targets.slice(index+1)].every(other=>!intersects(target,other)));
 }
 assert.equal(expandedClusterLayout([...points,...points,...points],[320,420],54,controls),null);
 assert.equal(expandedClusterLayout(points,[90,100],54,[]),null);
});
