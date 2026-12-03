import assert from 'node:assert/strict';
import test from 'node:test';
import {markerCallout} from '../src/lib/map-marker-callout.js';

const size=[68,76];
function geometry(options){
 const {anchor,edge,offset}=markerCallout(options);
 const [w,h]=options.size, [x,y]=options.point??[0,0];
 assert.equal(anchor.length,2);assert.equal(edge.length,2);assert.equal(offset.length,2);
 assert.ok([...anchor,...edge,...offset].every(Number.isFinite));
 assert.ok(Math.abs(anchor[0]+offset[0]-w/2)<=1&&Math.abs(anchor[1]+offset[1]-h/2)<=1,
  'the leader target remains the true geographic anchor relative to the icon');
 assert.ok(edge[0]>=0&&edge[0]<=w&&edge[1]>=0&&edge[1]<=h,'leader starts on the icon');
 assert.ok(Math.min(edge[0],edge[1],w-edge[0],h-edge[1])<=1,'leader starts at an edge');
 const dx=anchor[0]-edge[0],dy=anchor[1]-edge[1];
 assert.ok(Math.hypot(dx,dy)>=1,'leader reaches a distinct point outside the artwork');
 const box={left:x+offset[0]-w/2,right:x+offset[0]+w/2,top:y+offset[1]-h/2,bottom:y+offset[1]+h/2};
 assert.ok(x<box.left||x>box.right||y<box.top||y>box.bottom,'the pin art must clear its location or city label');
 return {anchor,edge,offset,box};
}
test('vehicle, fleet and count badges reserve the city label at a central location',()=>{
 for(const dimensions of [[38,38],[58,58],size,[114,98]]){
  const options={size:dimensions,point:[240,210],viewport:[480,420]};
  const {offset,box}=geometry(options);
  assert.ok(offset[1]<0&&box.bottom<options.point[1],'default art sits above the location');
  assert.deepEqual(markerCallout(options),markerCallout(options),'zoom rerenders cannot randomly move the badge');
 }
});
test('markers near all four edges choose a side that keeps the artwork reachable',()=>{
 for(const point of [[8,8],[312,8],[8,270],[312,270],[160,8]]){
  const options={size,point,viewport:[320,280]};
  const {box}=geometry(options);
  assert.ok(box.left>=-1&&box.top>=-1&&box.right<=321&&box.bottom<=281,
   JSON.stringify({point,box}));
 }
});
test('opposite cluster collision directions remain distinct without changing the supplied map anchor',()=>{
 const options={size:[58,58],point:[330,210],viewport:[660,420]};
 const west=geometry({...options,spread:[-48,0]}),east=geometry({...options,spread:[48,0]});
 assert.ok(west.offset[0]<east.offset[0],'adjacent clusters retain their relative ordering');
 assert.ok(Math.hypot(west.offset[0]-east.offset[0],west.offset[1]-east.offset[1])>20);
 assert.deepEqual(options.point,[330,210]);
});
