import test from 'node:test';
import assert from 'node:assert/strict';
import {mapInspectionMetrics,parseMapInspectionMetrics,mapInspectionStable} from '../scripts/lib/map-inspection-metrics.mjs';
test('camera diagnostics retain only measured deltas and fixed iteration/route identity',()=>{
 const before={proxy:[4096,123456,654321],anchor:[100,200],routeBox:[90,180,300,40],pane:[0,0],mapSize:[1200,800]};
 const after={proxy:[8192,123459,654325],anchor:[103,204],routeBox:[93,184,600,80],pane:[3,4],mapSize:[1199,800]};
 const value=mapInspectionMetrics(1,'PREFERRED',before,before,after);
 assert.equal(value.closed.proxyScaleRatio,2);assert.equal(value.closed.proxyTranslationDelta,5);assert.equal(value.closed.routeAnchorDelta,5);assert.equal(value.closed.mapWidthDelta,-1);
 assert.equal(value.opened.routeAnchorDelta,0);assert.doesNotMatch(JSON.stringify(value),/123456|654321/);
});
test('untrusted labels, raw coordinates, styles, URLs, emails and oversized scalars cannot escape',()=>{
 for(const route of ['https://private.invalid/?token=secret','person@example.com','CURRENT secret'])assert.equal(parseMapInspectionMetrics({iteration:0,route}),null);
 assert.equal(parseMapInspectionMetrics({iteration:123456,route:'CURRENT'}),null);
 const safe=parseMapInspectionMetrics({iteration:0,route:'CURRENT',style:'SECRET_STYLE',coordinates:[123456,654321],opened:{proxyScaleRatio:123456,routeAnchorDelta:654321,mapWidthDelta:'secret',url:'https://private.invalid',email:'person@example.com'}});
 assert.equal(safe.opened.proxyScaleRatio,null);assert.equal(safe.opened.routeAnchorDelta,null);assert.doesNotMatch(JSON.stringify(safe),/secret|SECRET|123456|654321|private|example|coordinates|style|email|url/);
});
test('missing snapshots remain explicit rather than implying zero movement',()=>{const value=mapInspectionMetrics(0,'CURRENT',null,null,null);assert.equal(value.opened,null);assert.equal(value.closed,null);});
const snapshot=()=>({proxy:[4096,123456,654321],anchor:[100,200],endAnchor:[300,240],routeBox:[90,180,300,40],pane:[0,0],mapSize:[1200,800]});
test('camera invariant ignores cache-only proxy translation but rejects real movement with an unchanged proxy',()=>{
 const before=snapshot(),cached=snapshot();cached.proxy[1]+=300;cached.proxy[2]-=80;assert.equal(mapInspectionStable(before,cached),true);
 for(const mutate of [s=>s.anchor[0]+=2,s=>s.endAnchor[1]+=2,s=>s.routeBox[0]+=2,s=>s.routeBox[2]*=2,s=>s.routeBox[3]*=2,s=>s.pane[0]+=2,s=>s.mapSize[1]+=2,s=>s.proxy[0]*=2]){const after=snapshot();mutate(after);assert.equal(mapInspectionStable(before,after),false);}
 const subpixel=snapshot();subpixel.anchor[0]+=.5;subpixel.routeBox[2]+=1;assert.equal(mapInspectionStable(before,subpixel),true);
});
test('missing, nonfinite and degenerate camera snapshots fail closed',()=>{
 assert.equal(mapInspectionStable(null,null),false);
 for(const mutate of [s=>delete s.anchor,s=>s.proxy[0]=0,s=>s.endAnchor[0]=NaN,s=>s.pane[1]=Infinity,s=>s.routeBox.pop(),s=>s.routeBox[2]=s.routeBox[3]=0,s=>s.mapSize[0]=0]){const value=snapshot();mutate(value);assert.equal(mapInspectionStable(snapshot(),value),false);}
});
