import test from 'node:test';
import assert from 'node:assert/strict';
import {directoryCalloutLayout,directoryLayoutWithOverflow} from '../src/lib/directory-callout-layout.js';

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
 const {directoryClusterZoom}=await import('../src/lib/directory-cluster-zoom.js');
 assert.deepEqual([5,7,9,11,13].map(zoom=>directoryClusterZoom(zoom,20)),[7,9,11,13,null]);
 assert.equal(directoryClusterZoom(12.5,18),13);
 assert.equal(directoryClusterZoom(10,11),11);
 assert.equal(directoryClusterZoom(11,11),null);
 assert.equal(directoryClusterZoom(14,18),null);
 const spread=[[90,90],[155,165]];
 assert.equal(directoryClusterZoom(7,20,{points:spread,viewport:[320,375]}),8);
 assert.equal(directoryClusterZoom(7,20,{points:spread,viewport:[1200,800]}),9);
 assert.equal(directoryClusterZoom(7,20,{points:[[50,40],[50,40]],viewport:[320,220]}),9);
});
test('a typed overflow tray preserves the viewport and reserves its own touch targets',()=>{
 const records=[{...group('covered',15,12),kind:'company'},{...group('near-tray',260,207),kind:'truck'}];
 const view=[320,250],controls=[{left:0,right:105,top:0,bottom:95}];
 const result=directoryLayoutWithOverflow(records,view,controls);
 assert.deepEqual(result.tray,{left:6,right:298,top:184,bottom:228});
 assert.ok(result.unplaced.includes('covered'));
 assert.ok(result.pins.every(p=>!intersects(p.box,result.tray)));
 assert.deepEqual(directoryLayoutWithOverflow(records,view,controls),result);
 assert.equal(directoryLayoutWithOverflow(records.slice(1),view,[]).tray,null);
});
