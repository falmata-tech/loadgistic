import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ownerReleasePolicy as policy,ownerExceptionPaths,ownerCriticalJobs,verifyOwnerReleaseException,qualifyNetlifyProductionSource} from '../scripts/lib/netlify-owner-release-exception.mjs';
import {requiredDeliveryJobs} from '../scripts/promote-netlify-production.mjs';

const sha='c'.repeat(40),repository='falmata-tech/loadgistic';
function fixture(){
 const run=(id,name,path,head_sha)=>({id,name,path,head_sha,run_attempt:1,head_repository:{full_name:repository},status:'in_progress',conclusion:null});
 const baseline=run(policy.baselineCiRun,'CI','.github/workflows/ci.yml',policy.qualifiedRuntimeSource);
 const operations={...run(policy.operationsRun,'Operations proof boundary','.github/workflows/operations-proof.yml',policy.qualifiedRuntimeSource),status:'completed',conclusion:'success'};
 const critical=ownerCriticalJobs.map(name=>({name,status:'completed',conclusion:'success'}));
 const current=[];let currentJobs=[];const calls=[];
 const refs={tag:{object:{type:'commit',sha}},main:{object:{type:'commit',sha:policy.mainBaseline}},production:{object:{type:'commit',sha}}};
 const compare={status:'ahead',ahead_by:1,behind_by:0,merge_base_commit:{sha:policy.qualifiedRuntimeSource},files:ownerExceptionPaths.map(filename=>({filename,status:filename==='scripts/check-netlify-scan-exceptions.mjs'?'modified':'added'}))};
 const merged={status:'ahead',ahead_by:1,behind_by:0,merge_base_commit:{sha},files:[]};
 const fetchImpl=async(url,options)=>{
  calls.push({url,options});assert.equal(options.method,'GET');assert.equal(options.redirect,'error');assert.equal(options.headers.Authorization,undefined);
  const parsed=new URL(url),p=parsed.pathname;let value;
  if(p.endsWith(`/git/ref/tags/${policy.releaseId}`))value=refs.tag;
  else if(p.endsWith('/git/ref/heads/main'))value=refs.main;
  else if(p.endsWith('/git/ref/heads/production'))value=refs.production;
  else if(p.includes(`/compare/${sha}...`))value=merged;
  else if(p.includes('/compare/'))value=compare;
  else if(p.endsWith(`/actions/runs/${policy.baselineCiRun}/jobs`))value={total_count:critical.length,jobs:critical};
  else if(p.endsWith(`/actions/runs/${policy.baselineCiRun}`))value=baseline;
  else if(p.endsWith(`/actions/runs/${policy.operationsRun}`))value=operations;
  else if(p.endsWith('/actions/runs/456/jobs'))value={total_count:currentJobs.length,jobs:currentJobs};
  else if(p.endsWith('/actions/runs/456'))value=current[0];
  else if(p.endsWith('/actions/runs'))value={total_count:current.length,workflow_runs:current};
  else throw Error('UNEXPECTED_TEST_ENDPOINT');
  return {ok:true,status:200,json:async()=>structuredClone(value)};
 };
 return {sha,environment:{NETLIFY:'true',CONTEXT:'production',BRANCH:'production',COMMIT_REF:sha},fetchImpl,now:()=>Date.parse('2026-12-08T04:00:00Z'),manifest:{...policy,allowedPaths:[...ownerExceptionPaths]},baseline,operations,critical,current,refs,compare,merged,calls,
  setCurrentJobs(value){currentJobs=value;},mainRun:()=>({...run(456,'CI','.github/workflows/ci.yml',refs.main.object.sha),head_branch:'main',event:'push'})};
}
test('the exact expiring owner release qualifies without claiming browser or aggregate CI success',async()=>{
 const f=fixture(),result=await verifyOwnerReleaseException(f);
 assert.equal(result.kind,'OWNER_ONE_RELEASE_EXCEPTION');assert.equal(result.sha,sha);assert.equal(result.releaseId,policy.releaseId);
 assert.deepEqual(result.minimumPassedJobs,ownerCriticalJobs);assert.equal(result.currentMainCriticalVetoChecked,true);
 assert.equal(result.mainSha,policy.mainBaseline);assert.equal(result.mainPendingMerge,true);
 assert.equal(f.calls.some(call=>call.url.includes('head_sha='+policy.mainBaseline)),true);
 assert.equal('jobs' in result,false);assert.equal('requiredChecksPassed' in result,false);
 assert.equal(f.calls.length,11);assert.equal(f.calls.filter(c=>c.url.includes('/git/ref/')).length,6);
});
test('expiry, policy mutation, foreign environments and source mismatch fail closed before network',async()=>{
 for(const change of [f=>f.now=()=>Date.parse(policy.expiresAt),f=>f.now=()=>Date.parse('2026-12-08T03:00:00Z'),
  f=>f.manifest.expiresAt='2099-01-01T00:00:00Z',f=>f.manifest.extra=true,f=>f.manifest.ownerApprovalSha256='0'.repeat(64),
  f=>f.environment.CONTEXT='deploy-preview',f=>f.environment.BRANCH='main',f=>f.environment.COMMIT_REF='b'.repeat(40),f=>f.sha='PRIVATE_VALUE']){
  const f=fixture();change(f);await assert.rejects(verifyOwnerReleaseException(f),/^Error: NETLIFY_OWNER_EXCEPTION_[A-Z_]+$/);assert.equal(f.calls.length,0);
 }
});
test('tag and production bind the exact direct release, while main is rechecked unchanged',async()=>{
 for(const ref of ['tag','production'])for(const change of [value=>value.object.sha='b'.repeat(40),value=>value.object.type='tag']){
  const f=fixture();change(f.refs[ref]);await assert.rejects(verifyOwnerReleaseException(f),/REF_MISMATCH/);
 }
 const f=fixture(),fetchImpl=f.fetchImpl;let count=0;
 f.fetchImpl=async(url,options)=>{if(url.endsWith('/git/ref/heads/main')&&++count===2)f.refs.main.object.sha='b'.repeat(40);return fetchImpl(url,options);};
 await assert.rejects(verifyOwnerReleaseException(f),/REF_MISMATCH/);
});
test('normal later merge is allowed only with the approved release as merge base and no tree differences',async()=>{
 const f=fixture();f.refs.main.object.sha='d'.repeat(40);const result=await verifyOwnerReleaseException(f);
 assert.equal(result.mainSha,'d'.repeat(40));assert.equal(result.mainPendingMerge,false);
 assert.equal(f.calls.some(call=>call.url.includes(`/compare/${sha}...${result.mainSha}`)),true);
 assert.equal(f.calls.some(call=>call.url.includes('head_sha='+result.mainSha)),true);
});
test('unknown, divergent or independently changed main cannot qualify',async()=>{
 for(const change of [f=>f.merged.merge_base_commit.sha='b'.repeat(40),f=>f.merged.files.push({filename:'src/app/page.tsx'}),
  f=>f.merged.status='diverged',f=>f.merged.behind_by=1,f=>f.merged.files=null]){
  const f=fixture();f.refs.main.object.sha='d'.repeat(40);change(f);await assert.rejects(verifyOwnerReleaseException(f),/MAIN_SCOPE_REJECTED/);
 }
 const f=fixture();f.refs.main.object.type='tag';await assert.rejects(verifyOwnerReleaseException(f),/REF_MISMATCH/);
});
test('main critical veto targets the bound baseline rather than the unmerged release',async()=>{
 const f=fixture();f.current.push(f.mainRun());f.setCurrentJobs([{name:'container',status:'completed',conclusion:'failure'}]);
 await assert.rejects(verifyOwnerReleaseException(f),/CURRENT_CRITICAL_FAILURE/);
 const query=f.calls.find(call=>call.url.includes('/actions/runs?'));
 assert.equal(new URL(query.url).searchParams.get('head_sha'),policy.mainBaseline);
});
test('only the closed six exception files may differ from the qualified runtime',async()=>{
 for(const change of [f=>f.compare.files.push({filename:'src/lib/auth.ts',status:'modified'}),f=>f.compare.files.pop(),
  f=>f.compare.files[0].filename='supabase/migrations/345_unsafe.sql',f=>f.compare.files[0].previous_filename='package-lock.json',
  f=>f.compare.files[0].status='removed',f=>f.compare.files[0]=f.compare.files[1],f=>f.compare.status='diverged',
  f=>f.compare.merge_base_commit.sha='b'.repeat(40)]){
  const f=fixture();change(f);await assert.rejects(verifyOwnerReleaseException(f),/DIFF_REJECTED/);
 }
});
test('all three actual baseline critical jobs must be unique completed successes on exact AE',async()=>{
 for(const change of [f=>f.critical.pop(),f=>f.critical[0].status='in_progress',f=>f.critical[0].conclusion='failure',
  f=>f.critical[0].conclusion='skipped',f=>f.critical.push(f.critical[0]),f=>f.baseline.head_sha=sha,
  f=>f.baseline.head_repository.full_name='other/repo',f=>f.baseline.path='.github/workflows/other.yml',f=>f.baseline.id++]){
  const f=fixture();change(f);await assert.rejects(verifyOwnerReleaseException(f),/CRITICAL_JOBS_REJECTED|RUN_REJECTED/);
 }
});
test('baseline aggregate pending, failed or cancelled never substitutes for actual successful critical jobs',async()=>{
 for(const [status,conclusion] of [['in_progress',null],['completed','cancelled'],['completed','failure']]){
  const f=fixture();Object.assign(f.baseline,{status,conclusion});assert.equal((await verifyOwnerReleaseException(f)).kind,'OWNER_ONE_RELEASE_EXCEPTION');
  f.critical[0].conclusion='failure';await assert.rejects(verifyOwnerReleaseException(f),/CRITICAL_JOBS_REJECTED/);
 }
});
test('Operations must independently be successful on the exact approved source and workflow',async()=>{
 for(const change of [f=>f.operations.status='in_progress',f=>f.operations.conclusion='failure',f=>f.operations.head_sha=sha,
  f=>f.operations.name='CI',f=>f.operations.path='.github/workflows/other.yml']){
  const f=fixture();change(f);await assert.rejects(verifyOwnerReleaseException(f),/OPERATIONS_REJECTED|RUN_REJECTED/);
 }
});
test('current main critical failures veto; queued jobs and waived browser failure do not fake success',async()=>{
 for(const conclusion of ['failure','timed_out','cancelled','skipped']){
  const f=fixture();f.current.push(f.mainRun());f.setCurrentJobs([{name:'validate',status:'completed',conclusion}]);
  await assert.rejects(verifyOwnerReleaseException(f),/CURRENT_CRITICAL_FAILURE/);
 }
 for(const jobs of [[],[{name:'validate',status:'in_progress',conclusion:null}],[{name:'e2e-shards (2)',status:'completed',conclusion:'failure'}]]){
  const f=fixture();f.current.push(f.mainRun());f.setCurrentJobs(jobs);assert.equal((await verifyOwnerReleaseException(f)).kind,'OWNER_ONE_RELEASE_EXCEPTION');
 }
});
test('unavailable, malformed and truncated GitHub reads fail without leaking provider text',async()=>{
 for(const response of [{ok:false,status:403,json:async()=>({message:'PRIVATE_VALUE'})},{ok:true,json:async()=>{throw Error('PRIVATE_VALUE');}}]){
  const f=fixture();f.fetchImpl=async()=>response;await assert.rejects(verifyOwnerReleaseException(f),/^Error: NETLIFY_OWNER_EXCEPTION_READ_FAILED$/);
 }
 const f=fixture(),fetchImpl=f.fetchImpl;f.fetchImpl=async(url,options)=>url.includes('/actions/runs?')?{ok:true,json:async()=>({total_count:21,workflow_runs:[]})}:fetchImpl(url,options);
 await assert.rejects(verifyOwnerReleaseException(f),/MAIN_RUNS_REJECTED/);
});
test('normal exact-job verification remains the first path and does not require an exception tag',async()=>{
 const f=fixture();f.refs.main.object.sha=sha;const run={...f.mainRun(),status:'completed',conclusion:'success'};f.current.push(run);f.setCurrentJobs(requiredDeliveryJobs.map(name=>({name,status:'completed',conclusion:'success'})));
 const result=await qualifyNetlifyProductionSource({...f,now:()=>Date.parse('2099-01-01T00:00:00Z')});
 assert.deepEqual(result,{kind:'NORMAL_REQUIRED_CI',sha,jobs:requiredDeliveryJobs.length});assert.equal(f.calls.some(call=>call.url.includes('/git/ref/tags/')),false);
});
test('scanner policy and function-ZIP plugin remain required alongside the distinct exception marker',()=>{
 const scanner=readFileSync('scripts/check-netlify-scan-exceptions.mjs','utf8'),config=readFileSync('netlify.toml','utf8');
 assert.match(scanner,/const result=inspectNetlifyScanExceptions/);assert.match(scanner,/NETLIFY_OWNER_EXCEPTION_VERIFIED/);
 assert.match(scanner,/NETLIFY_PRODUCTION_SOURCE_VERIFIED/);assert.match(scanner,/NETLIFY_SCAN_REVIEW_OK/);
 assert.match(config,/node scripts\/check-netlify-scan-exceptions.mjs && npm run build/);assert.match(config,/netlify\/plugins\/verify-function-bundles/);
});
