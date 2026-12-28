import {test} from 'node:test';
import assert from 'node:assert/strict';
import {focusBounds,signalFocus} from '../src/map/signal-focus.ts';
const paths=[
 {key:'location',points:[[39,10],[39.1,10],[39,10.1],[39,10]]},
 {key:'current:1',points:[[39,10],[40,11]]},
 {key:'leg:2',points:[[43,12],[42,11],[41,12]]},
 {key:'regular:3',points:[[42,11],[43,12]]},
 {key:'regular:4',points:[[39,10],[39.1,10],[39,10.1],[39,10]]}
];
test('each focused path isolates just its geometry, including overlapping preferred areas',()=>{
 for(const path of paths){
  const state=signalFocus(paths,path.key);
  assert.equal(state.focused,path);
  assert.deepEqual(state.visible,[path]);
 }
 for(const key of [undefined,'signals','documents','leg:deleted']){
  assert.equal(signalFocus(paths,key).focused,undefined);
  assert.equal(signalFocus(paths,key).visible,paths);
 }
});
test('the map frames the whole selected trip and excludes unrelated current location',()=>{
 const next=focusBounds(paths[2].points);
 assert.ok(next[0]>40&&next[0]<41&&next[1]<11&&next[2]>43&&next[3]>12);
 assert.equal(focusBounds([]),null);
 assert.equal(focusBounds([[NaN,1]]),null);
 const single=focusBounds([[39,10],[39,10]]);
 assert.ok(single[0]<39&&single[2]>39&&single[1]<10&&single[3]>10);
});
