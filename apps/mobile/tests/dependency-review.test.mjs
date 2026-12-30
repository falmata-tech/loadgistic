import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewNativeDependencies} from '../scripts/review-runtime-dependencies.mjs';
const lock=JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url)));
test('the previous vulnerable Android dependency versions cannot pass a cached audit',()=>{
 for(const [name,version] of [['node-forge','1.4.4'],['minimatch','11.0.10'],['ua-parser-js','1.0.41']]){
  const input=fixture();
  input.lock.packages['node_modules/'+name].version=version;
  assert.throws(()=>reviewNativeDependencies(input),/PATCHED_RUNTIME_AND_TOOLING_REQUIRED/);
 }
});
const fixture=()=>({lock:structuredClone(lock),map:{sources:['/node_modules/query-string/index.js','/node_modules/decode-uri-component/index.js'],sourcesContent:["const decodeComponent = require('decode-uri-component').default;",'export default function decodeUriComponent() {}']},audit:{metadata:{vulnerabilities:{critical:0,high:1,moderate:0,total:1}},vulnerabilities:{braces:{via:[{name:'braces',url:'https://github.com/advisories/GHSA-vfj7-8cjw-p6xm'}]}}}});
const withToolingZod=()=>{const input=fixture();input.audit.metadata.vulnerabilities.high=2;input.audit.metadata.vulnerabilities.total=2;input.audit.vulnerabilities.zod={nodes:['node_modules/expo/node_modules/zod'],via:[{name:'zod',url:'https://github.com/advisories/GHSA-mrhx-c7xc-m3w5'}]};input.map.sources.push('/node_modules/zod/v4/core/index.js');return input;};
const withExcludedCss=()=>{
 const input=fixture();input.audit.metadata.vulnerabilities.total++;
 input.audit.vulnerabilities['css-what']={nodes:['node_modules/css-what'],via:['GHSA-4x64-245j-54h4','GHSA-2xp8-p559-r942','GHSA-9j36-46c5-8qff'].map(id=>({name:'css-what',url:`https://github.com/advisories/${id}`}))};
 return input;
};
test('the unused SVG CSS parser is reported separately from tooling with its raw findings intact',()=>{
 const input=withExcludedCss(),result=reviewNativeDependencies(input);
 assert.equal(result.reviewedExcludedOptionalAdvisories.length,3);
 assert.equal(result.reviewedToolingAdvisories.some(url=>url.includes('4x64-245j')),false);
 assert.equal(result.rawAuditCounts,input.audit.metadata.vulnerabilities);
});
test('SVG CSS disposition rejects new advisories, versions, install paths and every runtime parser copy',()=>{
 for(const mutate of [
  input=>input.audit.vulnerabilities['css-what'].via.push({name:'css-what',url:'https://github.com/advisories/new-css-finding'}),
  input=>input.lock.packages['node_modules/css-what'].version='8.1.0',
  input=>input.audit.vulnerabilities['css-what'].nodes=['node_modules/other/node_modules/css-what'],
  input=>input.lock.packages['node_modules/other/node_modules/css-what']={version:'6.2.2'},
  input=>input.map.sources.push('/node_modules/css-what/lib/commonjs/parse.js'),
  input=>input.map.sources.push('node_modules/other/node_modules/css-what/lib/es/stringify.js'),
  input=>input.map.sources.push('C:\\app\\node_modules\\css-what\\dist\\index.js'),
 ]){const input=withExcludedCss();mutate(input);assert.throws(()=>reviewNativeDependencies(input));}
 const withoutCssAdvisory=fixture();withoutCssAdvisory.map.sources.push('/node_modules/css-what/lib/es/parse.js');
 assert.throws(()=>reviewNativeDependencies(withoutCssAdvisory),/VULNERABLE_PACKAGE_IN_ANDROID_RUNTIME/);
});
test('review retains raw tooling audit counts and limits the result to internal builds',()=>{const result=reviewNativeDependencies(fixture());assert.equal(result.eligibleForInternalBuild,true);assert.equal(result.rawAuditCounts.high,1);assert.match(result.limits,/Device verification/);});
test('new or critical findings cannot reuse the reviewed tooling disposition',()=>{const input=fixture();input.audit.vulnerabilities.braces.via[0].url='https://github.com/advisories/new-finding';assert.throws(()=>reviewNativeDependencies(input),/UNREVIEWED/);input.audit.metadata.vulnerabilities.critical=1;assert.throws(()=>reviewNativeDependencies(input),/CRITICAL/);});
test('affected runtime packages, version drift and old decoder fail the gate',()=>{for(const mutation of [i=>i.map.sources.push('/node_modules/braces/index.js'),i=>i.map.sources.push('node_modules/node-forge/lib/rsa.js'),i=>i.lock.packages['node_modules/braces'].version='3.0.2',i=>i.lock.packages['node_modules/decode-uri-component'].version='0.2.2',i=>i.map.sourcesContent[0]="const decodeComponent = require('decode-uri-component');"]){const input=fixture();mutation(input);assert.throws(()=>reviewNativeDependencies(input));}});
test('Expo-only Zod finding requires a patched app runtime and exact excluded tooling path',()=>{
 const eligible=withToolingZod();assert.deepEqual(reviewNativeDependencies(eligible).reviewedToolingAdvisories.includes('https://github.com/advisories/GHSA-mrhx-c7xc-m3w5'),true);
 for(const mutation of [i=>i.audit.vulnerabilities.zod.nodes.push('node_modules/zod'),i=>i.lock.packages['node_modules/zod'].version='3.24.2',i=>i.lock.packages['node_modules/expo/node_modules/zod'].version='3.25.75',i=>i.map.sources.push('/node_modules/expo/node_modules/zod/lib/index.js'),i=>i.map.sources.pop()]){
  const input=withToolingZod();mutation(input);assert.throws(()=>reviewNativeDependencies(input));
 }
});
test('deepmerge tooling review requires its exact lock and absence from the Android bundle',()=>{
 const input=fixture();input.audit.metadata.vulnerabilities.total=2;
 input.audit.vulnerabilities.deepmerge={nodes:['node_modules/deepmerge'],via:[{name:'deepmerge',url:'https://github.com/advisories/GHSA-gcqx-w48m-w2h4'}]};
 assert.equal(reviewNativeDependencies(input).eligibleForInternalBuild,true);
 input.map.sources.push('/node_modules/deepmerge/index.js');
 assert.throws(()=>reviewNativeDependencies(input),/VULNERABLE_PACKAGE_IN_ANDROID_RUNTIME/);
 input.map.sources.pop();input.lock.packages['node_modules/deepmerge'].version='0.0.0';
 assert.throws(()=>reviewNativeDependencies(input),/REVIEWED_TOOLING_VERSION_DRIFT/);
});

test('resolved glob and minimatch advisories cannot reuse an earlier tooling disposition',()=>{
 for(const [name,id] of [['glob','GHSA-3g3m-2fjr-6pw4'],['minimatch','GHSA-g3hv-75wg-m249']]){
  const input=fixture();
  input.audit.metadata.vulnerabilities.total++;
  input.audit.vulnerabilities[name]={nodes:[`node_modules/${name}`],via:[{name,url:`https://github.com/advisories/${id}`}]};
  assert.throws(()=>reviewNativeDependencies(input),/UNREVIEWED_DEPENDENCY_FINDING/);
 }
});

test('picomatch disposition requires every reviewed tooling path and excludes all Android runtime copies',()=>{
 const makeInput=()=>{
  const input=fixture();
  input.audit.metadata.vulnerabilities.total++;
  const nodes=Object.keys(input.lock.packages).filter(name=>name.endsWith('/picomatch'));
  input.audit.vulnerabilities.picomatch={nodes,via:[{name:'picomatch',url:'https://github.com/advisories/GHSA-fc5q-39xc-vjpf'}]};
  return input;
 };
 assert.equal(reviewNativeDependencies(makeInput()).eligibleForInternalBuild,true);
 for(const mutate of [
  input=>input.audit.vulnerabilities.picomatch.nodes.pop(),
  input=>input.lock.packages['node_modules/picomatch'].version='4.0.7',
  input=>input.lock.packages['node_modules/other/node_modules/picomatch']={version:'4.0.7'},
  input=>input.map.sources.push('node_modules/some-app/node_modules/picomatch/index.js'),
 ]){
  const input=makeInput();mutate(input);assert.throws(()=>reviewNativeDependencies(input));
 }
});

test('the SVG selector dependency must remain entirely outside the Android runtime',()=>{
 const reviewed=()=>{
  const input=withExcludedCss();
  const name='domutils';
  const ids=['42h4-gpjh-8xhf','qx47-vpjg-465w','f3vc-4w2g-4762','5pwf-qwq7-cwxj','pvqx-4ghw-x6gp','67qx-9g9r-35qr'];
  input.audit.metadata.vulnerabilities.total++;
  input.audit.vulnerabilities[name]={nodes:['node_modules/domutils'],via:ids.map(id=>({name,url:'https://github.com/advisories/GHSA-'+id}))};
  return input;
 };
 const input=reviewed(),result=reviewNativeDependencies(input);
 assert.equal(result.reviewedExcludedOptionalAdvisories.length,9);
 assert.deepEqual(result.rawAuditCounts,input.audit.metadata.vulnerabilities);
 for(const mutate of [
  x=>x.lock.packages['node_modules/domutils'].version='3.2.3',
  x=>x.lock.packages['node_modules/another/node_modules/domutils']={version:'3.2.2'},
  x=>x.audit.vulnerabilities.domutils.nodes.push('node_modules/another/node_modules/domutils')
 ]){
  const changed=reviewed();mutate(changed);
  assert.throws(()=>reviewNativeDependencies(changed),/REVIEWED_OPTIONAL_VERSION_DRIFT/);
 }
 for(const name of ['node_modules/domutils/lib/feed.js','/app/node_modules/css-select/lib/index.js','C:\\node_modules\\other\\node_modules\\domutils\\lib\\index.js']){
  for(const changed of [reviewed(),fixture()]){
   changed.map.sources.push(name);
   assert.throws(()=>reviewNativeDependencies(changed),/VULNERABLE_PACKAGE_IN_ANDROID_RUNTIME/);
  }
 }
 const unknown=reviewed();
 unknown.audit.vulnerabilities.domutils.via.push({name:'domutils',url:'https://github.com/advisories/unreviewed'});
 assert.throws(()=>reviewNativeDependencies(unknown),/UNREVIEWED_DEPENDENCY_FINDING/);
});
