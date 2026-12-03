import assert from 'node:assert/strict';
import test from 'node:test';
import {markerCallout,markerCalloutOffsets} from '../src/lib/map-marker-callout.js';

test('the same short triangular tip touches a round face and turns to the map location',()=>{
 const size=[60,60],faceSize=[50,50],center=[30,30],point=[180,110];
 for(const offset of [...Object.values(markerCalloutOffsets(size)),[23,38],[-23,-38]]){
  const {tip,anchor}=markerCallout({size,faceSize,offset,point});
  const fromCenter=p=>Math.hypot(p[0]-center[0],p[1]-center[1]);
  const direction=(dx,dy)=>(tip.end[0]-tip.base[0])*dx+(tip.end[1]-tip.base[1])*dy;
  assert.ok(fromCenter(tip.base)<25&&fromCenter(tip.wingA)<=25&&fromCenter(tip.wingB)<=25,'both base corners attach inside the painted ring');
  assert.ok(fromCenter(tip.end)>25&&fromCenter(tip.end)<=36.01,'the tip only protrudes a few pixels beyond the ring');
  assert.ok(direction(anchor[0]-center[0],anchor[1]-center[1])>0);
  assert.ok(Math.abs((tip.end[0]-center[0])*offset[1]-(tip.end[1]-center[1])*offset[0])<.0001,'tip faces the true anchor');
  assert.deepEqual([anchor[0]+offset[0],anchor[1]+offset[1]],center);
 }
});
test('markers use a compact offset, including near viewport corners',()=>{
 const size=[68,68],viewport=[320,280];
 for(const point of [[8,8],[312,8],[8,270],[312,270],[160,8],[160,140]]){
  const options={size,point,viewport};
  const {offset,anchor}=markerCallout(options);
  const x=point[0]+offset[0],y=point[1]+offset[1];
  assert.ok(x-34>=0&&x+34<=320&&y-34>=0&&y+34<=280,JSON.stringify({point,offset}));
  assert.ok(Math.abs(offset[0])<=48&&Math.abs(offset[1])<=46);
  assert.ok(anchor[0]<0||anchor[0]>68||anchor[1]<0||anchor[1]>68);
  assert.deepEqual(markerCallout(options),markerCallout(options));
 }
});
test('crowding changes the side, never the length of the tab or the geographic point',()=>{
 const options={size:[58,58],point:[330,210],viewport:[660,420]};
 const west=markerCallout({...options,spread:[-150,0]}),east=markerCallout({...options,spread:[150,0]});
 assert.equal(west.offset[0],-43);assert.equal(east.offset[0],43);
 for(const {tip} of [west,east])assert.ok(Math.hypot(tip.end[0]-tip.base[0],tip.end[1]-tip.base[1])<=15.01);
 assert.deepEqual(options.point,[330,210]);
});

test('fleet cluster tip joins the rounded square on a diagonal',()=>{
 const centre=30,geometry={size:[60,60],faceSize:[50,50],offset:[-40,-40]};
 const circle=markerCallout(geometry),fleet=markerCallout({...geometry,shape:'rect',cornerRadius:12}),box=markerCallout({...geometry,shape:'rect'});
 assert.ok(circle.tip.base[0]<fleet.tip.base[0]&&fleet.tip.base[0]<box.tip.base[0]);
 const rim=13+12/Math.sqrt(2),overlap=Math.min(4,25*.32*.45);
 assert.ok(Math.abs(fleet.tip.base[0]-centre-rim+overlap/Math.sqrt(2))<1e-8);
});
