import {readFileSync} from 'node:fs';
import {verifyNetlifyProductionSource} from '../promote-netlify-production.mjs';

// This public tag binds execution, not cryptographic proof of owner authority.
// The protected request whose digest is below remains the authority record.
const repository='falmata-tech/loadgistic',api=`https://api.github.com/repos/${repository}`;
export const ownerReleasePolicy=Object.freeze({
 releaseId:'owner-ci-exception-20261208-ae1b2f',
 ownerApprovalSha256:'a519007014f9bc18809fb33ee02a30619b669fb546ec036b450233ce9ff84481',
 qualifiedRuntimeSource:'ae1b2f0e0975d11552aa23694ca18229f8530889',
 mainBaseline:'4d68dcdee5e677220c9eda1f996b682af8d0595c',
 expiresAt:'2026-12-08T11:33:46.196859Z',baselineCiRun:47977665536,operationsRun:47977665597
});
export const ownerExceptionPaths=Object.freeze([
 'docs/operations/OWNER_CI_EXCEPTION_20261208.md',
 'scripts/check-netlify-scan-exceptions.mjs',
 'scripts/lib/netlify-owner-release-exception.mjs',
 'scripts/netlify-owner-release-exception.json',
 'specs/features/FEAT-SEC-001.md',
 'tests/netlify-owner-release-exception.test.mjs'
]);
export const ownerCriticalJobs=Object.freeze(['validate','Mobile internal-build boundaries','container']);
const shaPattern=/^[a-f0-9]{40}$/;
function reject(code){throw Error(`NETLIFY_OWNER_EXCEPTION_${code}`);}
function checkPolicy(manifest,now){
 if(!manifest||Object.keys(manifest).sort().join('|')!==[...Object.keys(ownerReleasePolicy),'allowedPaths'].sort().join('|')
  ||Object.entries(ownerReleasePolicy).some(([key,value])=>manifest[key]!==value)
  ||JSON.stringify(manifest.allowedPaths)!==JSON.stringify(ownerExceptionPaths))reject('POLICY_REJECTED');
 const time=now();
 if(!Number.isFinite(time)||time<Date.parse('2026-12-08T03:33:46.196859Z')||time>=Date.parse(ownerReleasePolicy.expiresAt))reject('EXPIRED');
}
export async function verifyOwnerReleaseException({sha,environment={},fetchImpl=fetch,now=Date.now,
 manifest=JSON.parse(readFileSync(new URL('../netlify-owner-release-exception.json',import.meta.url),'utf8'))}){
 checkPolicy(manifest,now);
 if(!shaPattern.test(sha)||environment.NETLIFY!=='true'||environment.CONTEXT!=='production'
  ||environment.BRANCH!=='production'||environment.COMMIT_REF!==sha)reject('SOURCE_REJECTED');
 async function read(endpoint){
  let response,data;
  try{response=await fetchImpl(api+endpoint,{method:'GET',redirect:'error',signal:AbortSignal.timeout(20000),
   headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Loadgistic-one-release-owner-exception'}});
   if(!response.ok)reject('READ_FAILED');data=await response.json();}
  catch{reject('READ_FAILED');}
  return data;
 }
 async function bindRefs(expectedMain){
  for(const ref of [`tags/${ownerReleasePolicy.releaseId}`,'heads/production']){
   const result=await read(`/git/ref/${ref}`);
   if(result?.object?.type!=='commit'||result.object.sha!==sha)reject('REF_MISMATCH');
  }
  const main=await read('/git/ref/heads/main');
  if(main?.object?.type!=='commit'||!shaPattern.test(main.object.sha)||expectedMain&&main.object.sha!==expectedMain)reject('REF_MISMATCH');
  return main.object.sha;
 }
 function checkRun(run,{id,name,path,head}){
  if(!run||run.id!==id||!Number.isSafeInteger(run.run_attempt)||run.run_attempt<1||run.name!==name||run.path!==path
   ||run.head_sha!==head||run.head_repository?.full_name!==repository)reject('RUN_REJECTED');
 }
 async function jobs(runId,{allowEmpty=false}={}){
  const result=await read(`/actions/runs/${runId}/jobs?filter=latest&per_page=100`);
  if(!Number.isSafeInteger(result?.total_count)||result.total_count<(allowEmpty?0:1)||result.total_count>100
   ||!Array.isArray(result.jobs)||result.jobs.length!==result.total_count)reject('JOBS_REJECTED');
  return result.jobs;
 }
 const mainSha=await bindRefs();
 if(mainSha!==ownerReleasePolicy.mainBaseline){
  const merged=await read(`/compare/${sha}...${mainSha}`);
  if(!['ahead','identical'].includes(merged?.status)||!Number.isSafeInteger(merged.ahead_by)||merged.ahead_by<0||merged.behind_by!==0
   ||merged.merge_base_commit?.sha!==sha||!Array.isArray(merged.files)||merged.files.length!==0)reject('MAIN_SCOPE_REJECTED');
 }
 const comparison=await read(`/compare/${ownerReleasePolicy.qualifiedRuntimeSource}...${sha}`);
 if(comparison?.status!=='ahead'||!Number.isSafeInteger(comparison.ahead_by)||comparison.ahead_by<1||comparison.behind_by!==0
  ||comparison.merge_base_commit?.sha!==ownerReleasePolicy.qualifiedRuntimeSource||!Array.isArray(comparison.files)
  ||comparison.files.length!==ownerExceptionPaths.length
  ||comparison.files.some(file=>file.previous_filename||!['added','modified'].includes(file.status))
  ||comparison.files.map(file=>file.filename).sort().join('|')!==ownerExceptionPaths.join('|'))reject('DIFF_REJECTED');
 const baseline=await read(`/actions/runs/${ownerReleasePolicy.baselineCiRun}`);
 checkRun(baseline,{id:ownerReleasePolicy.baselineCiRun,name:'CI',path:'.github/workflows/ci.yml',head:ownerReleasePolicy.qualifiedRuntimeSource});
 const passed=await jobs(baseline.id);
 for(const name of ownerCriticalJobs){
  const matching=passed.filter(job=>job.name===name);
  if(matching.length!==1||matching[0].status!=='completed'||matching[0].conclusion!=='success')reject('CRITICAL_JOBS_REJECTED');
 }
 const operations=await read(`/actions/runs/${ownerReleasePolicy.operationsRun}`);
 checkRun(operations,{id:ownerReleasePolicy.operationsRun,name:'Operations proof boundary',path:'.github/workflows/operations-proof.yml',head:ownerReleasePolicy.qualifiedRuntimeSource});
 if(operations.status!=='completed'||operations.conclusion!=='success')reject('OPERATIONS_REJECTED');
 // New main CI continues normally. A known critical failure always vetoes.
 const current=await read(`/actions/runs?event=push&head_sha=${mainSha}&per_page=20`);
 if(!Number.isSafeInteger(current?.total_count)||current.total_count>20||!Array.isArray(current.workflow_runs)
  ||current.workflow_runs.length!==current.total_count)reject('MAIN_RUNS_REJECTED');
 for(const run of current.workflow_runs.filter(run=>run.name==='CI'&&run.path==='.github/workflows/ci.yml'&&run.head_branch==='main'&&run.event==='push')){
  checkRun(run,{id:run.id,name:'CI',path:'.github/workflows/ci.yml',head:mainSha});
  if(!Number.isSafeInteger(run.id)||run.id<1)reject('RUN_REJECTED');
  const present=await jobs(run.id,{allowEmpty:true});
  for(const name of ownerCriticalJobs){
   const matching=present.filter(job=>job.name===name);
   if(matching.length>1||matching.some(job=>job.status==='completed'&&job.conclusion!=='success'||job.conclusion&&job.conclusion!=='success'))reject('CURRENT_CRITICAL_FAILURE');
  }
 }
 await bindRefs(mainSha);checkPolicy(manifest,now);
 return {kind:'OWNER_ONE_RELEASE_EXCEPTION',releaseId:ownerReleasePolicy.releaseId,sha,mainSha,mainPendingMerge:mainSha===ownerReleasePolicy.mainBaseline,
  qualifiedRuntimeSource:ownerReleasePolicy.qualifiedRuntimeSource,ownerApprovalSha256:ownerReleasePolicy.ownerApprovalSha256,
  expiresAt:ownerReleasePolicy.expiresAt,baselineCiRun:baseline.id,operationsRun:operations.id,
  minimumPassedJobs:[...ownerCriticalJobs],currentMainCriticalVetoChecked:true,changedPaths:[...ownerExceptionPaths]};
}
export async function qualifyNetlifyProductionSource(options){
 try{return {kind:'NORMAL_REQUIRED_CI',...await verifyNetlifyProductionSource(options)};}
 catch{return verifyOwnerReleaseException(options);}
}
