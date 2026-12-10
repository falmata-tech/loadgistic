import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFailureArtifact,caseInspectionMetrics} from '../scripts/ci-browser-shard.mjs';
const mapTitle='JAC X200 shared Dire Dawa–Shinile leg keeps Capacity and corridor routes separately tappable';
const fleetTitle='fleet assigns an unverified driver, then email-code login unlocks the same assignment';
test('route paint diagnostics retain only fixed boolean states',()=>{
 const value=report('smoke.spec.ts','map clusters dense capacity and keeps truck and overlapping signal dialogs within the viewport','mobile-chromium','',{});
 value.suites[0].specs[0].tests[0].results[0].error.message='  "nonemptyPath": false,\n  "verticalIntersection": false,\n  "token": true,\n  "latitude": 9,';
 const artifact=createBrowserFailureArtifact('PLAYWRIGHT_FAILED',8,value);
 assert.deepEqual(artifact.cases[0].layout,[{field:'nonemptyPath',side:'context',value:false},{field:'verticalIntersection',side:'context',value:false}]);
 assert.doesNotMatch(JSON.stringify(artifact),/token|latitude/);
});
function report(file,title,project,prefix,value){return {suites:[{specs:[{file,title,tests:[{projectName:project,status:'unexpected',results:[{status:'failed',retry:0,stdout:[{text:prefix+JSON.stringify(value)+'\nRAW_PRIVATE_SECRET https://private.invalid/?token=SECRET\n'}],error:{message:'PRIVATE_ERROR person@example.com'}}]}]}]}],stats:{expected:0,skipped:0,unexpected:1,flaky:0}};}
for(const project of ['desktop-chromium','mobile-chromium'])test(`full typed failures preserve safe map and Fleet metrics for ${project}`,()=>{
 const map=report('map-shared-segment.spec.ts',mapTitle,project,'CI_MAP_INSPECTION_METRICS ',{iteration:1,route:'PREFERRED',opened:{proxyScaleRatio:1,routeAnchorDelta:0,routeEndAnchorDelta:0,rawStyle:'SECRET_STYLE'},closed:{proxyScaleRatio:2,routeBoxWidthDelta:40},coordinates:[123456,654321]});
 const fleet=report('fleet-onboarding.spec.ts',fleetTitle,project,'CI_FLEET_PUBLICATION_METRICS ',{phase:'DRAFT_ACK',elapsedMs:120000,requestCount:1,responseCount:1,responseStatus:303,publication:'DRAFT',url:'https://private.invalid',token:'SECRET'});
 const mapArtifact=createBrowserFailureArtifact('PLAYWRIGHT_FAILED',2,map),fleetArtifact=createBrowserFailureArtifact('PLAYWRIGHT_FAILED',2,fleet);
 assert.equal(mapArtifact.cases[0].mapInspection[0].project,project);assert.equal(mapArtifact.cases[0].mapInspection[0].closed.proxyScaleRatio,2);assert.equal(fleetArtifact.cases[0].fleetPublication[0].project,project);assert.equal(fleetArtifact.cases[0].fleetPublication[0].responseStatus,303);
 assert.doesNotMatch(JSON.stringify([mapArtifact,fleetArtifact]),/PRIVATE|SECRET|private\.invalid|person@|123456|654321|rawStyle|coordinates|token/);
});
test('inspection metadata requires exact case/file/project and rejects provenance spoofing',()=>{
 const result={stdout:[{text:'CI_MAP_INSPECTION_METRICS '+JSON.stringify({iteration:0,route:'CURRENT',project:'mobile-chromium'})}]};
 assert.deepEqual(caseInspectionMetrics(result,'map-shared-segment.spec.ts',mapTitle,'desktop-chromium'),{});
 for(const [file,title,project]of [['foreign.spec.ts',mapTitle,'mobile-chromium'],['map-shared-segment.spec.ts','OTHER','mobile-chromium'],['map-shared-segment.spec.ts',mapTitle,'webkit']])assert.deepEqual(caseInspectionMetrics(result,file,title,project),{});
});
