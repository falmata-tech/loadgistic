import test from 'node:test';
import assert from 'node:assert/strict';
import {mapInspectionMetrics,parseMapInspectionMetrics} from '../scripts/lib/map-inspection-metrics.mjs';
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
