import {spawn,spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync,lstatSync,realpathSync,rmSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createBrowserFailureArtifact,caseInspectionMetrics} from './ci-browser-shard.mjs';
import {inspectFixturePreflightResult} from './ci-fixture-preflight.mjs';

const desktop='desktop-chromium',phone='mobile-chromium';
const entry=(file,title,projects)=>({file:`${file}.spec.ts`,title,projects});
export const cohort=Object.freeze([
 entry('business-verification-policy','BROKER owner supplies all three documents before dispatch activates',[phone]),
 entry('business-verification-policy','SHIPPER owner supplies all three documents before dispatch activates',[phone]),
 entry('capacity-cluster-picker','two colocated vehicles immediately offer a picker with ordinary vehicle details',[phone]),
 entry('driver-portraits',"independent Driver controls their public portrait while Featured keeps the provider's separate identity",[desktop]),
 entry('driver-portraits',"company Driver controls their public portrait while Featured keeps the provider's separate identity",[desktop]),
 entry('admin-tracking-layout','Operations keeps the selected shipment map while details and proof history open as focused tasks',[desktop,phone]),
 entry('smoke','public entry makes capacity immediately usable without an account',[phone]),
 entry('restricted-driver-location-refresh','a fleet-managed Driver refreshes Phone location on Home without changing capacity or planned work',[desktop,phone])
]);
const expoShard8=Object.freeze([
 entry('mobile-personal-identity','Expo personal account edits and separate profile and Driver photos preserve private data through replace and remove',[phone]),
 entry('provider-featured-driving-owner','a driving owner qualifies for Featured and the native public profile keeps driver details private',[phone])
]);
const mapSharedCamera=Object.freeze([entry('map-shared-segment','JAC X200 shared Dire Dawa–Shinile leg keeps Capacity and corridor routes separately tappable',[desktop,phone])]);
const fleetAssignment=entry('fleet-onboarding','fleet assigns an unverified driver, then email-code login unlocks the same assignment',[desktop,phone]);
const mapAndFleetFour=Object.freeze([...mapSharedCamera,fleetAssignment]);
const routePaintPhone=Object.freeze([entry('smoke','map clusters dense capacity and keeps truck and overlapping signal dialogs within the viewport',[phone])]);
const verificationSubmit=Object.freeze([entry('verification-submission','verification keeps a rejected document with its subject and clears it on target changes',[desktop,phone])]);
const postReleaseCases=Object.freeze([
 entry('restricted-driver-hydration','restricted Driver Home waits for hydration before its first Duty and Location actions',[desktop,phone]),
 entry('driver-manual-capacity-location','retired selection stays unselected with owner lock until the assigned driver chooses Phone',[desktop]),
 entry('restricted-driver-location-refresh','a fleet-managed Driver refreshes Phone location on Home without changing capacity or planned work',[desktop,phone]),
 entry('transporter-search','web transporter profiles remain independent of applied truck filters until Show trucks',[desktop])
]);
const localeAndCapacity=Object.freeze([
 entry('tracking-location-controls','Driver selects Tracking privacy radius with truthful cooldown and foreground-only updates',[desktop,phone]),
 entry('public-card-presentation','native Capacity facts remain readable while details close and selected exit preserves applied filters',[desktop,phone]),
 entry('public-card-presentation','native Featured account and transporter cards retain real facts and destinations in readable bounded groups',[desktop,phone]),
 entry('map-clarity','capacity detail scroll leaves camera still and map zoom resumes after dismissal',[desktop,phone])
]);
export const selectors=Object.freeze({'all-current':null,'admin-and-observer':['admin-tracking-layout.spec.ts','restricted-driver-location-refresh.spec.ts'],'business-policy-phone':'business-verification-policy.spec.ts','cluster-phone':'capacity-cluster-picker.spec.ts','portrait-desktop':'driver-portraits.spec.ts','admin-record':'admin-tracking-layout.spec.ts','public-entry-phone':'smoke.spec.ts','restricted-observer':'restricted-driver-location-refresh.spec.ts','expo-shard8-phone':'expo-shard8-phone','map-and-fleet-four':'map-and-fleet-four','route-paint-phone':'route-paint-phone','post-release-cases':'post-release-cases','verification-submit':'verification-submit','locale-and-capacity':'locale-and-capacity'});
export function selectedCases(selector){
 if(!Object.hasOwn(selectors,selector))throw Error('SELECTOR_DENIED');
 const rows=selector==='locale-and-capacity'?localeAndCapacity:selector==='verification-submit'?verificationSubmit:selector==='post-release-cases'?postReleaseCases:selector==='route-paint-phone'?routePaintPhone:selector==='map-and-fleet-four'?mapAndFleetFour:selector==='expo-shard8-phone'?expoShard8:cohort.filter(row=>selectors[selector]===null||(Array.isArray(selectors[selector])?selectors[selector].includes(row.file):row.file===selectors[selector]));
 return rows.flatMap(row=>row.projects.map(project=>({file:row.file,title:row.title,project})));
}
export function validateBinding(env,head,dirty){
 return env.GITHUB_REPOSITORY==='falmata-tech/loadgistic'
 &&['push','workflow_dispatch'].includes(env.GITHUB_EVENT_NAME)
 &&/^refs\/heads\/diagnose\/browser-cases\/[A-Za-z0-9][A-Za-z0-9._/-]{0,120}$/.test(env.GITHUB_REF||'')
 &&!env.GITHUB_REF.includes('..')&&/^[a-f0-9]{40}$/.test(env.GITHUB_SHA||'')
 &&env.DIAG_CANDIDATE_SHA===env.GITHUB_SHA&&head===env.GITHUB_SHA&&!dirty
 &&(!env.PLAYWRIGHT_BASE_URL||env.PLAYWRIGHT_BASE_URL==='http://127.0.0.1:3100')
 &&(!env.PLAYWRIGHT_PORT||env.PLAYWRIGHT_PORT==='3100');
}
const id=row=>JSON.stringify([row.file,row.title,row.project]);
function reportCases(report){
 const rows=[];
 const visit=(suites,depth=0)=>{
  if(depth>32||!Array.isArray(suites))throw Error('REPORT_INVALID');
  for(const suite of suites){
   for(const spec of suite.specs||[]){
    if(typeof spec.file!=='string'||!/^tests\/e2e\/[a-z0-9-]+\.spec\.ts$|^[a-z0-9-]+\.spec\.ts$/.test(spec.file))throw Error('REPORT_INVALID');
    for(const test of spec.tests||[])rows.push({file:path.basename(spec.file),title:spec.title,project:test.projectName,test});
   }
   if(suite.suites)visit(suite.suites,depth+1);
  }
 };
 visit(report?.suites);return rows;
}
export function mapInspectionRecords(report){
 const records=[],counts=new Map();
 try{for(const row of reportCases(report))for(const result of row.test.results||[])for(const value of caseInspectionMetrics(result,row.file,row.title,row.project).mapInspection||[]){
  const count=counts.get(row.project)||0;if(count<4){records.push(value);counts.set(row.project,count+1);}
 }}catch{}
 return records;
}
export function fleetPublicationRecords(report){
 const records=[],counts=new Map();
 try{for(const row of reportCases(report))for(const result of row.test.results||[])for(const value of caseInspectionMetrics(result,row.file,row.title,row.project).fleetPublication||[]){
  const count=counts.get(row.project)||0;if(count<20){records.push(value);counts.set(row.project,count+1);}
 }}catch{}
 return records;
}
export function inspectReport(report,selector,listed=false){
 try{
  const expected=selectedCases(selector),rows=reportCases(report),wanted=new Set(expected.map(id));
  if(rows.length!==expected.length||new Set(rows.map(id)).size!==rows.length||rows.some(row=>!wanted.has(id(row))))return 'CASE_SET_DRIFT';
  if(listed)return null;
  if(!report.stats||report.stats.expected!==expected.length||report.stats.skipped!==0||report.stats.unexpected!==0||report.stats.flaky!==0||!Array.isArray(report.errors)||report.errors.length)return 'ZERO_SKIP_SINGLE_PASS_REQUIRED';
  if(rows.some(({test})=>test.status!=='expected'||test.results?.length!==1||test.results[0].status!=='passed'||test.results[0].retry!==0))return 'ZERO_SKIP_SINGLE_PASS_REQUIRED';
  return null;
 }catch{return 'REPORT_INVALID';}
}
export function outputDirectory(root){
 const directory=path.join(root,'.local/ci-browser-diagnostics');
 for(const target of [root,path.join(root,'.local'),directory])if(lstatExists(target)&&lstatSync(target).isSymbolicLink())throw Error('OUTPUT_SCOPE_DENIED');
 mkdirSync(directory,{recursive:true,mode:0o700});
 if(realpathSync(directory)!==directory)throw Error('OUTPUT_SCOPE_DENIED');
 return directory;
}
function lstatExists(target){try{lstatSync(target);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}}
export function generatedConfig(root,selector){
 const chosen=selectedCases(selector),escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const projects=[desktop,phone].filter(project=>chosen.some(row=>row.project===project)).map(project=>({name:project,files:[...new Set(chosen.filter(row=>row.project===project).map(row=>row.file))],titles:chosen.filter(row=>row.project===project).map(row=>row.title)}));
 return `import {defineConfig,devices} from '@playwright/test';\nexport default defineConfig({testDir:${JSON.stringify(path.join(root,'tests/e2e'))},timeout:30000,globalTimeout:720000,workers:1,retries:0,repeatEach:1,reporter:'json',outputDir:${JSON.stringify(path.join(root,'.local/ci-focused-transient'))},use:{baseURL:'http://127.0.0.1:3100',serviceWorkers:'block',trace:'off',screenshot:'off',video:'off'},projects:[${projects.map(project=>`{name:${JSON.stringify(project.name)},testMatch:${JSON.stringify(project.files)},grep:new RegExp(${JSON.stringify('(?:^| )(?:'+project.titles.map(escape).join('|')+')$')}),use:{...devices[${JSON.stringify(project.name===desktop?'Desktop Chrome':'Pixel 7')}]}}`).join(',')}]});\n`;
}
export function snapshotGeneratedMetadata(root){
 return new Map(['next-env.d.ts','tsconfig.json'].map(file=>{
  const target=path.join(root,file);if(!lstatSync(target).isFile()||lstatSync(target).isSymbolicLink())throw Error('GENERATED_METADATA_CHANGED');
  return [file,readFileSync(target,'utf8')];
 }));
}
export function restoreGeneratedMetadata(root,originals){
 const replacements=[];
 for(const [file,original] of originals){
  const target=path.join(root,file);
  if(!lstatSync(target).isFile()||lstatSync(target).isSymbolicLink())throw Error('GENERATED_METADATA_CHANGED');
  const current=readFileSync(target,'utf8');if(current===original)continue;
  let known=false;
  if(file==='next-env.d.ts')known=current===original.replace('/// <reference path="./.next/types/routes.d.ts" />','/// <reference path="./.next-e2e/types/routes.d.ts" />');
  if(file==='tsconfig.json'){
   try{
    const expected=JSON.parse(original),actual=JSON.parse(current);
    if(Array.isArray(expected.include)&&!expected.include.includes('.next-e2e/types/**/*.ts'))expected.include.push('.next-e2e/types/**/*.ts');
    known=JSON.stringify(expected)===JSON.stringify(actual)||JSON.stringify(JSON.parse(original))===JSON.stringify(actual);
   }catch{}
  }
  if(!known)throw Error('GENERATED_METADATA_CHANGED');
  replacements.push([target,original]);
 }
 // Validate the entire pair before any write, preserving unrelated edits on failure.
 for(const [target,original] of replacements)writeFileSync(target,original);
}
export function createServerCounters(){
 const counters={coverage:'OWNED_SERVER_ANCHORED_LINES_ONLY',observedNextReadyCount:0,observedNextDevMemoryRestartCount:0,droppedOversizedLineCount:0};
 const streams=new Map();
 return {
  consume(stream,chunk){
   let state=streams.get(stream)||{text:'',dropping:false};
   for(const part of String(chunk).split(/(?<=\n)/)){
    const ended=part.endsWith('\n');
    if(!state.dropping&&state.text.length+part.length<=4096)state.text+=part;
    else if(!state.dropping){state.text='';state.dropping=true;counters.droppedOversizedLineCount=Math.min(100,counters.droppedOversizedLineCount+1);}
    if(ended){
     if(!state.dropping){
      const line=state.text.replace(/\x1b\[[0-9;]*m/g,'').trimEnd();
      if(/^[ \t]*✓[ \t]+Ready in [0-9]+(?:\.[0-9]+)?(?:ms|s|m)$/.test(line))counters.observedNextReadyCount=Math.min(100,counters.observedNextReadyCount+1);
      if(/^[ \t]*⚠[ \t]+Server is approaching the used memory threshold, restarting\.\.\.$/.test(line))counters.observedNextDevMemoryRestartCount=Math.min(100,counters.observedNextDevMemoryRestartCount+1);
     }
     state={text:'',dropping:false};
    }
   }
   streams.set(stream,state);
  },
  snapshot(){return {...counters};}
 };
}
async function stopOwnedServer(server){
 if(!server?.pid)return;
 try{process.kill(-server.pid,'SIGTERM');}catch{}
 await new Promise(resolve=>setTimeout(resolve,400));
 try{process.kill(-server.pid,'SIGKILL');}catch{}
}
async function jsonRun(root,args,env,timeout=750000){
 const started=Date.now(),result=await new Promise(resolve=>{
  const child=spawn(process.execPath,[path.join(root,'scripts/run-e2e.mjs'),...args],{cwd:root,env,stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='',size=0,error=null,hardStop;
  const stop=()=>{child.kill('SIGTERM');hardStop=setTimeout(()=>child.kill('SIGKILL'),1000);};
  const timer=setTimeout(()=>{error=new Error('CHILD_TIMEOUT');stop();},timeout);
  for(const [name,stream] of [['stdout',child.stdout],['stderr',child.stderr]])stream.on('data',chunk=>{
   size+=chunk.length;if(size>64*1024*1024){if(!error){error=new Error('CHILD_OUTPUT_LIMIT');stop();}return;}
   if(name==='stdout')stdout+=chunk;else stderr+=chunk;
  });
  child.once('error',cause=>{error=cause;});
  child.once('close',(status,signal)=>{clearTimeout(timer);clearTimeout(hardStop);resolve({status,signal,error,stdout,stderr});});
 });
 let report=null;try{report=JSON.parse(result.stdout||'');}catch{}
 return {result,report,durationMs:Date.now()-started};
}
export async function main(){
 const root=path.resolve(fileURLToPath(new URL('..',import.meta.url))),selector=process.env.DIAG_CASE||'all-current';
 let server,originals,report=null,processEvidence=null,failure='BINDING_DENIED',config,preflightConfig;
 const serverCounters=createServerCounters();
 try{
  const head=spawnSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}),dirty=spawnSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'});
  if(head.status!==0||dirty.status!==0||!validateBinding(process.env,head.stdout.trim(),dirty.stdout.trim()))throw Error(failure);
  originals=snapshotGeneratedMetadata(root);
  selectedCases(selector);
  const directory=outputDirectory(root);config=path.join(directory,'focused.config.mjs');writeFileSync(config,generatedConfig(root,selector),{flag:'wx',mode:0o600});
  const env={...process.env,CI:'true',PLAYWRIGHT_BASE_URL:'http://127.0.0.1:3100',PLAYWRIGHT_PORT:'3100',PLAYWRIGHT_SKIP_WEBSERVER:'1'};
  const listed=await jsonRun(root,['--config',config,'--list','--reporter=json'],env,60000);
  failure=listed.result.status===0&&!listed.result.error&&!listed.result.signal?inspectReport(listed.report,selector,true):'LIST_FAILED';if(failure)throw Error(failure);
  // Single owned warm server for the existing fixture preflight and selected cohort.
  // Drain wrapper streams into bounded anchored counters; never persist raw lines.
  try{await fetch('http://127.0.0.1:3100/api/health',{signal:AbortSignal.timeout(500)});throw Error('SERVER_ALREADY_PRESENT');}catch(error){if(error.message==='SERVER_ALREADY_PRESENT')throw error;}
  server=spawn(process.execPath,[path.join(root,'scripts/e2e-server.mjs')],{cwd:root,env,detached:true,stdio:['ignore','pipe','pipe']});
  server.on('error',()=>{});
  server.stdout.setEncoding('utf8');server.stderr.setEncoding('utf8');
  server.stdout.on('data',chunk=>serverCounters.consume('stdout',chunk));
  server.stderr.on('data',chunk=>serverCounters.consume('stderr',chunk));
  let ready=false;const deadline=Date.now()+120000;
  while(Date.now()<deadline&&server.exitCode===null){try{const response=await fetch('http://127.0.0.1:3100/api/health',{signal:AbortSignal.timeout(1500)});if(response.ok){ready=true;break;}}catch{}await new Promise(resolve=>setTimeout(resolve,300));}
  if(!ready)throw Error('SERVER_NOT_READY');
  preflightConfig=path.join(directory,'preflight.config.mjs');
  const configText=generatedConfig(root,selector),projectsStart=configText.indexOf('projects:[');
  writeFileSync(preflightConfig,configText.slice(0,projectsStart)+`projects:[{name:'desktop-chromium',testMatch:['fixture-contract-preflight.spec.ts']}]});\n`,{flag:'wx',mode:0o600});
  const preflight=await jsonRun(root,['--config',preflightConfig,'--reporter=json'],env,150000);
  if(inspectFixturePreflightResult(preflight.result,preflight.report)){processEvidence={result:preflight.result,durationMs:preflight.durationMs};throw Error('FIXTURE_PREFLIGHT_FAILED');}
  const run=await jsonRun(root,['--config',config,'--reporter=json','--workers=1','--retries=0'],env);report=run.report;processEvidence={result:run.result,durationMs:run.durationMs};
  if(selector==='map-and-fleet-four'){
   for(const value of mapInspectionRecords(report))process.stdout.write('CI_MAP_INSPECTION_METRICS '+JSON.stringify(value)+'\n');
   for(const value of fleetPublicationRecords(report))process.stdout.write('CI_FLEET_PUBLICATION_METRICS '+JSON.stringify(value)+'\n');
  }
  failure=run.result.status===0&&!run.result.error&&!run.result.signal?inspectReport(report,selector):'PLAYWRIGHT_FAILED';if(failure)throw Error(failure);
  await stopOwnedServer(server);server=null;
  restoreGeneratedMetadata(root,originals);originals=null;
  const finalDirty=spawnSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'});
  if(finalDirty.status!==0||finalDirty.stdout.trim())throw Error('BINDING_DENIED');
  process.stdout.write(`CI_FOCUSED_SERVER ${JSON.stringify(serverCounters.snapshot())}\n`);
  process.stdout.write(`CI_FOCUSED_DIAGNOSIS_ONLY passed=${selectedCases(selector).length} retries=0 release_eligible=false\n`);
 }catch(error){
  const allowed=new Set(['BINDING_DENIED','SELECTOR_DENIED','CASE_SET_DRIFT','REPORT_INVALID','ZERO_SKIP_SINGLE_PASS_REQUIRED','LIST_FAILED','SERVER_NOT_READY','SERVER_ALREADY_PRESENT','FIXTURE_PREFLIGHT_FAILED','PLAYWRIGHT_FAILED','OUTPUT_SCOPE_DENIED','GENERATED_METADATA_CHANGED']);
  const code=allowed.has(error?.message)?error.message:'INTERNAL_GUARD_FAILED';
  try{writeFileSync(path.join(outputDirectory(root),'focused-browser.json'),JSON.stringify({schema:1,server:serverCounters.snapshot(),diagnosisOnly:true,releaseEligible:false,candidate:process.env.GITHUB_SHA?.match(/^[a-f0-9]{40}$/)?.[0]||null,code,...createBrowserFailureArtifact('PLAYWRIGHT_FAILED',1,report,processEvidence)},null,2)+'\n',{flag:'wx',mode:0o600});}catch{}
  process.stderr.write(`CI_FOCUSED_DIAGNOSIS_${code}\n`);process.exitCode=1;
 }finally{
  await stopOwnedServer(server);
  if(originals){try{restoreGeneratedMetadata(root,originals);}catch{process.stderr.write('CI_FOCUSED_DIAGNOSIS_GENERATED_METADATA_CHANGED\n');process.exitCode=1;}}
  if(config)rmSync(config,{force:true});
  if(preflightConfig)rmSync(preflightConfig,{force:true});
  rmSync(path.join(root,'.local/ci-focused-transient'),{recursive:true,force:true});
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
