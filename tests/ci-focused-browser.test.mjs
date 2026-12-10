import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,symlinkSync,rmSync,readFileSync,realpathSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {createBrowserFailureArtifact} from '../scripts/ci-browser-shard.mjs';
import {selectedCases,validateBinding,inspectReport,outputDirectory,generatedConfig,snapshotGeneratedMetadata,restoreGeneratedMetadata,createServerCounters,mapInspectionRecords,fleetPublicationRecords} from '../scripts/ci-focused-browser.mjs';
const sha='a'.repeat(40),env={GITHUB_REPOSITORY:'falmata-tech/loadgistic',GITHUB_EVENT_NAME:'push',GITHUB_REF:'refs/heads/diagnose/browser-cases/current',GITHUB_SHA:sha,DIAG_CANDIDATE_SHA:sha};
test('verification diagnosis qualifies exactly the repaired desktop and phone task',()=>{
 const rows=selectedCases('verification-submit');assert.equal(rows.length,2);
 assert.deepEqual(rows.map(row=>row.project),['desktop-chromium','mobile-chromium']);
 assert.ok(rows.every(row=>row.file==='verification-submission.spec.ts'));
 assert.equal(selectedCases('post-release-cases').length,6);
 assert.equal(selectedCases('all-current').length,10);
 assert.match(generatedConfig('/candidate','verification-submit'),/workers:1,retries:0,repeatEach:1/);
});
test('post-release diagnosis selects the three failed workflows and hydrated first actions only',()=>{
 const rows=selectedCases('post-release-cases');assert.equal(rows.length,6);
 assert.deepEqual(rows.map(row=>[row.file,row.project]),[
  ...['desktop-chromium','mobile-chromium'].map(project=>['restricted-driver-hydration.spec.ts',project]),
  ['driver-manual-capacity-location.spec.ts','desktop-chromium'],
  ...['desktop-chromium','mobile-chromium'].map(project=>['restricted-driver-location-refresh.spec.ts',project]),
  ['transporter-search.spec.ts','desktop-chromium']
 ]);
 assert.equal(selectedCases('all-current').length,10);
 assert.match(generatedConfig('/candidate','post-release-cases'),/workers:1,retries:0,repeatEach:1/);
});
test('route paint diagnosis runs only the exact failing phone journey',()=>{
 const rows=selectedCases('route-paint-phone');assert.equal(rows.length,1);
 assert.equal(rows[0].file,'smoke.spec.ts');assert.equal(rows[0].project,'mobile-chromium');
 assert.equal(rows[0].title,'map clusters dense capacity and keeps truck and overlapping signal dialogs within the viewport');
 assert.match(generatedConfig('/candidate','route-paint-phone'),/workers:1,retries:0,repeatEach:1/);
});
function report(){const rows=selectedCases('all-current');return {suites:[{specs:rows.map(row=>({file:row.file,title:row.title,tests:[{projectName:row.project,status:'expected',results:[{status:'passed',retry:0}]}]}))}],stats:{expected:10,skipped:0,unexpected:0,flaky:0},errors:[]};}
test('strict current cohort expands lost template parameters to ten cases across six files',()=>{assert.equal(selectedCases('all-current').length,10);assert.equal(new Set(selectedCases('all-current').map(row=>row.file)).size,6);assert.equal(selectedCases('business-policy-phone').length,2);assert.throws(()=>selectedCases('smoke.spec.ts; echo denied'),/SELECTOR_DENIED/);assert.throws(()=>selectedCases('__proto__'),/SELECTOR_DENIED/);});
test('binding permits only exact clean candidate on own diagnosis branch',()=>{assert.equal(validateBinding(env,sha,''),true);for(const change of [{GITHUB_REPOSITORY:'someone/fork'},{GITHUB_EVENT_NAME:'pull_request'},{GITHUB_REF:'refs/heads/main'},{GITHUB_REF:'refs/heads/diagnose/browser-cases/../main'},{DIAG_CANDIDATE_SHA:'b'.repeat(40)},{PLAYWRIGHT_BASE_URL:'https://loadgistic.com'},{PLAYWRIGHT_PORT:'443'}])assert.equal(validateBinding({...env,...change},sha,''),false);assert.equal(validateBinding(env,'b'.repeat(40),''),false);assert.equal(validateBinding(env,sha,' M tests/file'),false);});
test('list/run exact identity set and one no-retry pass required',()=>{assert.equal(inspectReport(report(),'all-current',true),null);assert.equal(inspectReport(report(),'all-current'),null);for(const mutate of [r=>r.suites[0].specs.pop(),r=>r.suites[0].specs[0].file='../smoke.spec.ts',r=>r.suites[0].specs[0].title='foreign title',r=>r.suites[0].specs[0].tests[0].projectName='webkit',r=>r.suites[0].specs[0]=r.suites[0].specs[1],r=>r.stats.skipped=1,r=>r.errors.push({message:'private sentinel'}),r=>r.suites[0].specs[0].tests[0].results[0].retry=1,r=>r.suites[0].specs[0].tests[0].results[0].status='skipped']){const value=report();mutate(value);assert.ok(inspectReport(value,'all-current'));}});
test('output refuses symlinked artifact directory',()=>{const root=realpathSync(mkdtempSync(path.join(os.tmpdir(),'focused-guard-')));try{assert.equal(outputDirectory(root),path.join(root,'.local/ci-browser-diagnostics'));rmSync(path.join(root,'.local/ci-browser-diagnostics'),{recursive:true});mkdirSync(path.join(root,'foreign'));symlinkSync(path.join(root,'foreign'),path.join(root,'.local/ci-browser-diagnostics'));assert.throws(()=>outputDirectory(root),/OUTPUT_SCOPE_DENIED/);}finally{rmSync(root,{recursive:true,force:true});}});
test('config has exact escaped title suffixes, one worker, zero retries and no raw media',()=>{const config=generatedConfig('/candidate','all-current');assert.match(config,/workers:1,retries:0,repeatEach:1/);assert.match(config,/trace:'off',screenshot:'off',video:'off'/);assert.doesNotMatch(config,/webServer/);assert.match(config,/fixture|testDir/);});
test('workflow is a branch-only diagnostic, no release/promote/secrets/PR hook',()=>{const workflow=readFileSync(new URL('../.github/workflows/focused-browser-diagnosis.yml',import.meta.url),'utf8');assert.match(workflow,/branches: \['diagnose\/browser-cases\/\*\*'\]/);assert.match(workflow,/timeout-minutes: 25/);assert.match(workflow,/contents: read/);assert.match(workflow,/persist-credentials: false/);assert.doesNotMatch(workflow,/pull_request|secrets\.|workflow_run|release-ready|netlify deploy|eas build/);assert.match(workflow,/path: \.local\/ci-browser-diagnostics\/focused-browser\.json/);});

test('generated config is actual ESM syntax, with runnable rather than literal newline escapes',()=>{const config=generatedConfig('/candidate','all-current');const checked=spawnSync(process.execPath,['--input-type=module','--check'],{input:config,encoding:'utf8'});assert.equal(checked.status,0,checked.stderr);assert.ok(config.includes('\nexport'.replace('\n','\n')));});
test('shared failure artifact excludes raw messages, URLs and attachment bytes',()=>{const input=report();input.suites[0].specs[0].tests[0]={projectName:'mobile-chromium',status:'unexpected',results:[{status:'failed',retry:0,duration:1,error:{message:'SENTINEL_PRIVATE_SECRET https://private.invalid/?token=DO_NOT_LOG'},attachments:[{body:'SENTINEL_ATTACHMENT'}]}]};const safe=JSON.stringify(createBrowserFailureArtifact('PLAYWRIGHT_FAILED',1,input));assert.doesNotMatch(safe,/SENTINEL|private\.invalid|DO_NOT_LOG/);});

function metadataFixture(run){const root=realpathSync(mkdtempSync(path.join(os.tmpdir(),'focused-metadata-')));try{writeFileSync(path.join(root,'next-env.d.ts'),'/// <reference path="./.next/types/routes.d.ts" />\n');writeFileSync(path.join(root,'tsconfig.json'),JSON.stringify({compilerOptions:{strict:true},include:['**/*.ts']},null,2)+'\n');return run(root,snapshotGeneratedMetadata(root));}finally{rmSync(root,{recursive:true,force:true});}}
test('entry snapshot restores only known Next metadata deltas to original bytes',()=>metadataFixture((root,originals)=>{writeFileSync(path.join(root,'next-env.d.ts'),originals.get('next-env.d.ts').replace('./.next/','./.next-e2e/'));const config=JSON.parse(originals.get('tsconfig.json'));config.include.push('.next-e2e/types/**/*.ts');writeFileSync(path.join(root,'tsconfig.json'),JSON.stringify(config));restoreGeneratedMetadata(root,originals);for(const [file,bytes]of originals)assert.equal(readFileSync(path.join(root,file),'utf8'),bytes);}));
test('unrelated config edit refuses whole restoration rather than overwriting either file',()=>metadataFixture((root,originals)=>{const generated=originals.get('next-env.d.ts').replace('./.next/','./.next-e2e/');writeFileSync(path.join(root,'next-env.d.ts'),generated);const config=JSON.parse(originals.get('tsconfig.json'));config.compilerOptions.strict=false;writeFileSync(path.join(root,'tsconfig.json'),JSON.stringify(config));assert.throws(()=>restoreGeneratedMetadata(root,originals),/GENERATED_METADATA_CHANGED/);assert.equal(readFileSync(path.join(root,'next-env.d.ts'),'utf8'),generated);assert.equal(JSON.parse(readFileSync(path.join(root,'tsconfig.json'),'utf8')).compilerOptions.strict,false);}));
test('unexpected generated reference and symlink are rejected untouched',()=>metadataFixture((root,originals)=>{writeFileSync(path.join(root,'next-env.d.ts'),'// unrelated human change\n');assert.throws(()=>restoreGeneratedMetadata(root,originals),/GENERATED_METADATA_CHANGED/);assert.equal(readFileSync(path.join(root,'next-env.d.ts'),'utf8'),'// unrelated human change\n');rmSync(path.join(root,'next-env.d.ts'));symlinkSync(path.join(root,'tsconfig.json'),path.join(root,'next-env.d.ts'));assert.throws(()=>restoreGeneratedMetadata(root,originals),/GENERATED_METADATA_CHANGED/);}));
test('server counters accept anchored split colored lines, not request material',()=>{const counters=createServerCounters();counters.consume('stdout','\u001b[32m ✓ Re');counters.consume('stdout','ady in 2.1s\u001b[0m\n');counters.consume('stderr',' ⚠ Server is approaching the used memory threshold, restarting...\n');counters.consume('stdout','GET /private?SENTINEL_SECRET=1 Ready in 10s\n');counters.consume('stdout','prefix ✓ Ready in 1s\n');assert.deepEqual(counters.snapshot(),{coverage:'OWNED_SERVER_ANCHORED_LINES_ONLY',observedNextReadyCount:1,observedNextDevMemoryRestartCount:1,droppedOversizedLineCount:0});assert.doesNotMatch(JSON.stringify(counters.snapshot()),/SENTINEL|private|prefix/);});
test('server counters bound unterminated lines and recover on next newline',()=>{const counters=createServerCounters();for(let index=0;index<100;index++)counters.consume('stdout','s'.repeat(1000));counters.consume('stdout','\n ✓ Ready in 1s\n');assert.equal(counters.snapshot().droppedOversizedLineCount,1);assert.equal(counters.snapshot().observedNextReadyCount,1);});
test('runner stops server before validated restoration and dirty binding check',()=>{const source=readFileSync(new URL('../scripts/ci-focused-browser.mjs',import.meta.url),'utf8');const stop=source.indexOf('await stopOwnedServer(server);server=null;'),restore=source.indexOf('restoreGeneratedMetadata(root,originals);originals=null;'),dirty=source.indexOf('const finalDirty=');assert.ok(stop>0&&stop<restore&&restore<dirty);assert.match(source,/const listed=await jsonRun/);assert.match(source,/const run=await jsonRun/);});

test('remaining cohort reuses six unchanged passing cases and selects only four unresolved cases',()=>{const remaining=selectedCases('admin-and-observer');assert.equal(remaining.length,4);assert.deepEqual([...new Set(remaining.map(row=>row.file))].sort(),['admin-tracking-layout.spec.ts','restricted-driver-location-refresh.spec.ts']);const workflow=readFileSync(new URL('../.github/workflows/focused-browser-diagnosis.yml',import.meta.url),'utf8');assert.match(workflow,/\|\| 'admin-and-observer'/);});

test('Expo shard8 selects only the two failed phone cases and leaves the old cohort unchanged',()=>{
 const rows=selectedCases('expo-shard8-phone');assert.equal(rows.length,2);
 assert.deepEqual(rows.map(row=>[row.file,row.project]),[['mobile-personal-identity.spec.ts','mobile-chromium'],['provider-featured-driving-owner.spec.ts','mobile-chromium']]);
 assert.equal(selectedCases('all-current').length,10);
 const config=generatedConfig('/candidate','expo-shard8-phone');
 assert.match(config,/workers:1,retries:0,repeatEach:1/);assert.doesNotMatch(config,/desktop-chromium|smoke\.spec/);
 const value={suites:[{specs:rows.map(row=>({file:row.file,title:row.title,tests:[{projectName:row.project,status:'expected',results:[{status:'passed',retry:0}]}]}))}],stats:{expected:2,skipped:0,unexpected:0,flaky:0},errors:[]};
 assert.equal(inspectReport(value,'expo-shard8-phone'),null);
 value.suites[0].specs[0].tests[0].projectName='desktop-chromium';assert.equal(inspectReport(value,'expo-shard8-phone'),'CASE_SET_DRIFT');
});
test('locale and capacity diagnosis retains its original four cases plus Featured and settled map zoom',()=>{
 const rows=selectedCases('locale-and-capacity');
 assert.deepEqual(rows,[
  ['tracking-location-controls.spec.ts','Driver selects Tracking privacy radius with truthful cooldown and foreground-only updates'],
  ['public-card-presentation.spec.ts','native Capacity facts remain readable while details close and selected exit preserves applied filters'],
  ['public-card-presentation.spec.ts','native Featured account and transporter cards retain real facts and destinations in readable bounded groups'],
  ['map-clarity.spec.ts','capacity detail scroll leaves camera still and map zoom resumes after dismissal']
 ].flatMap(([file,title])=>['desktop-chromium','mobile-chromium'].map(project=>({file,title,project}))));
 const config=generatedConfig('/candidate','locale-and-capacity');assert.match(config,/workers:1,retries:0,repeatEach:1/);
 const exact={suites:[{specs:rows.map(row=>({file:row.file,title:row.title,tests:[{projectName:row.project,status:'expected',results:[{status:'passed',retry:0}]}]}))}],stats:{expected:8,skipped:0,unexpected:0,flaky:0},errors:[]};
 assert.equal(inspectReport(exact,'locale-and-capacity'),null);
 exact.stats.skipped=1;assert.equal(inspectReport(exact,'locale-and-capacity'),'ZERO_SKIP_SINGLE_PASS_REQUIRED');
 exact.stats.skipped=0;exact.suites[0].specs.pop();assert.equal(inspectReport(exact,'locale-and-capacity'),'CASE_SET_DRIFT');
 const workflow=readFileSync(new URL('../.github/workflows/focused-browser-diagnosis.yml',import.meta.url),'utf8');
 assert.match(workflow,/locale-capacity-/);assert.equal((workflow.match(/if: env.DIAG_CASE == 'expo-shard8-phone' \|\| env.DIAG_CASE == 'locale-and-capacity'/g)||[]).length,2);
 assert.match(workflow,/if: always\(\) && \(env.DIAG_CASE == 'expo-shard8-phone' \|\| env.DIAG_CASE == 'locale-and-capacity'\)/);
});
test('diagnosis selects exactly four desktop and phone variants and safely forwards bounded camera metrics',()=>{
 const rows=selectedCases('map-and-fleet-four');assert.equal(rows.length,4);assert.deepEqual(rows.map(row=>[row.file,row.project]),['map-shared-segment.spec.ts','fleet-onboarding.spec.ts'].flatMap(file=>['desktop-chromium','mobile-chromium'].map(project=>[file,project])));assert.equal(selectedCases('all-current').length,10);
 const config=generatedConfig('/candidate','map-and-fleet-four');assert.match(config,/workers:1,retries:0,repeatEach:1/);assert.match(config,/mobile-chromium/);assert.doesNotMatch(config,/expo-shard8/);
 const exact={suites:[{specs:rows.map(row=>({file:row.file,title:row.title,tests:[{projectName:row.project,status:'expected',results:[{status:'passed',retry:0}]}]}))}],stats:{expected:4,skipped:0,unexpected:0,flaky:0},errors:[]};assert.equal(inspectReport(exact,'map-and-fleet-four'),null);exact.stats.skipped=1;assert.equal(inspectReport(exact,'map-and-fleet-four'),'ZERO_SKIP_SINGLE_PASS_REQUIRED');
 const workflow=readFileSync(new URL('../.github/workflows/focused-browser-diagnosis.yml',import.meta.url),'utf8');assert.equal((workflow.match(/if: env.DIAG_CASE == 'expo-shard8-phone'/g)||[]).length,2);
 const stdout=[{text:'CI_MAP_INSPECTION_METRICS '+JSON.stringify({iteration:0,route:'CURRENT',opened:{proxyScaleRatio:1,routeAnchorDelta:123456,email:'private@example.com'},secret:'DO_NOT_LOG'})+'\nRAW_SECRET https://private.invalid\n'}];
 const value={suites:[{specs:[{file:rows[0].file,title:rows[0].title,tests:[{projectName:rows[0].project,results:[{stdout}]}]}]}]};
 const metrics=mapInspectionRecords(value);assert.equal(metrics.length,1);assert.equal(metrics[0].opened.proxyScaleRatio,1);assert.equal(metrics[0].opened.routeAnchorDelta,null);assert.doesNotMatch(JSON.stringify(metrics),/private|secret|SECRET|123456|https/);
 value.suites[0].specs[0].tests[0].projectName='mobile-chromium';assert.equal(mapInspectionRecords(value)[0].project,'mobile-chromium');
 value.suites[0].specs[0].tests[0].projectName='webkit';assert.deepEqual(mapInspectionRecords(value),[]);
});
test('Fleet forwarding accepts only exact case stdout with fixed bounded publication fields',()=>{
 const row=selectedCases('map-and-fleet-four').find(row=>row.file==='fleet-onboarding.spec.ts'),stdout=[{text:'CI_FLEET_PUBLICATION_METRICS '+JSON.stringify({phase:'DRAFT_ACK',elapsedMs:1000,responseStatus:303,requestCount:1,publication:'DRAFT',token:'SECRET_TOKEN'})+'\nRAW_SECRET https://private.invalid\n'}];
 const report={suites:[{specs:[{file:row.file,title:row.title,tests:[{projectName:row.project,results:[{stdout}]}]}]}]};
 assert.equal(fleetPublicationRecords(report)[0].responseStatus,303);assert.doesNotMatch(JSON.stringify(fleetPublicationRecords(report)),/SECRET|private|https|token/);
 report.suites[0].specs[0].file='foreign.spec.ts';assert.deepEqual(fleetPublicationRecords(report),[]);
});
test('focused metric caps retain both project identities rather than dropping phone records',()=>{
 const rows=selectedCases('map-and-fleet-four');const report={suites:[{specs:rows.map(row=>({file:row.file,title:row.title,tests:[{projectName:row.project,results:[{stdout:Array.from({length:24},()=>({text:row.file==='map-shared-segment.spec.ts'?'CI_MAP_INSPECTION_METRICS '+JSON.stringify({iteration:0,route:'CURRENT'}):'CI_FLEET_PUBLICATION_METRICS '+JSON.stringify({phase:'DRAFT_READY'} )}))}]}]}))}]};
 const camera=mapInspectionRecords(report),fleet=fleetPublicationRecords(report);assert.equal(camera.length,8);assert.equal(fleet.length,40);
 for(const project of ['desktop-chromium','mobile-chromium']){assert.equal(camera.filter(row=>row.project===project).length,4);assert.equal(fleet.filter(row=>row.project===project).length,20);}
});
