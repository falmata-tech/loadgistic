import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {qualifyNetlifyProductionSource} from './lib/netlify-owner-release-exception.mjs';

// Exact reviewed public SDK bytes and mailbox identifiers only. No values or
// production credentials belong in this policy or its output. BASE-DEP-001 / NR-75.
export const scanExceptionPolicy=Object.freeze({
 firebasePath:'apps/mobile/google-services.json',
 firebaseSha256:'6903e064ef59a96775faf396eb13bef50ab344d41ab58607caa6951ffd210d53',
 omitKeys:'LOADGISTIC_SMTP_USER,LOADGISTIC_EMAIL_REPLY_TO',
 mailboxKeys:Object.freeze(['LOADGISTIC_SMTP_USER','LOADGISTIC_EMAIL_REPLY_TO']),
 mailboxSha256:Object.freeze([
  'a4efb892a5af4003986edc189640789559d060b29a2adec9255855441d2faf3a', // Previous sender for rollback.
  'cbcb4c651a995ef9fe822f69bf33bc5369c66a9525ce261e0a4721239d5a80f0'
 ])
});
const digest=value=>createHash('sha256').update(value).digest('hex');
export function inspectNetlifyScanExceptions({firebaseBytes,environment={}}){
 if(environment.NETLIFY==='true'&&!['production','deploy-preview','branch-deploy','preview-server','dev'].includes(environment.CONTEXT))throw Error('NETLIFY_PRODUCTION_SOURCE_REJECTED');
 if(environment.NETLIFY==='true'&&environment.CONTEXT==='production'
  &&(environment.BRANCH!=='production'||!/^[a-f0-9]{40}$/.test(environment.COMMIT_REF||'')))throw Error('NETLIFY_PRODUCTION_SOURCE_REJECTED');
 for(const key of ['SECRETS_SCAN_ENABLED','SECRETS_SCAN_SMART_DETECTION_ENABLED']){
  if(environment[key]!==undefined&&environment[key]!=='true')throw Error('NETLIFY_SCAN_POLICY_REJECTED');
 }
 for(const [key,expected] of Object.entries({SECRETS_SCAN_OMIT_KEYS:scanExceptionPolicy.omitKeys,SECRETS_SCAN_OMIT_PATHS:scanExceptionPolicy.firebasePath})){
  if((environment.NETLIFY==='true'||environment[key]!==undefined)&&environment[key]!==expected)throw Error('NETLIFY_SCAN_POLICY_REJECTED');
 }
 if(!Buffer.isBuffer(firebaseBytes)||firebaseBytes.length>16384||digest(firebaseBytes)!==scanExceptionPolicy.firebaseSha256)throw Error('NETLIFY_CLIENT_CONFIG_REVIEW_REQUIRED');
 let reviewedMailboxFields=0,reviewedMailbox;
 for(const key of scanExceptionPolicy.mailboxKeys){
  const value=environment[key];
  if(value===undefined)continue; // Production-only values stay absent from previews.
  if(typeof value!=='string'||value.length>320)throw Error('NETLIFY_MAILBOX_REVIEW_REQUIRED');
  const actual=digest(value);
  if(!scanExceptionPolicy.mailboxSha256.includes(actual)||reviewedMailbox&&reviewedMailbox!==actual)throw Error('NETLIFY_MAILBOX_REVIEW_REQUIRED');
  reviewedMailbox=actual;
  reviewedMailboxFields++;
 }
 if(environment.NETLIFY==='true'&&environment.CONTEXT==='production'&&reviewedMailboxFields!==2)throw Error('NETLIFY_MAILBOX_REVIEW_REQUIRED');
 return {reviewedClientFiles:1,reviewedMailboxFields};
}
async function main(){
 try{
  if(process.argv.length!==2)throw Error('NETLIFY_SCAN_ARGUMENTS_REJECTED');
  const root=fileURLToPath(new URL('..',import.meta.url));
  const result=inspectNetlifyScanExceptions({firebaseBytes:readFileSync(path.join(root,scanExceptionPolicy.firebasePath)),environment:process.env});
  if(process.env.NETLIFY==='true'&&process.env.CONTEXT==='production'){
   const qualification=await qualifyNetlifyProductionSource({sha:process.env.COMMIT_REF,environment:process.env});
   if(qualification.kind==='OWNER_ONE_RELEASE_EXCEPTION')process.stdout.write(`NETLIFY_OWNER_EXCEPTION_VERIFIED release=${qualification.releaseId} sha=${qualification.sha} runtime=${qualification.qualifiedRuntimeSource} expires=${qualification.expiresAt} critical_jobs=${qualification.minimumPassedJobs.length} operations=${qualification.operationsRun} main_sha=${qualification.mainSha} main_pending_merge=${qualification.mainPendingMerge}\n`);
   else process.stdout.write(`NETLIFY_PRODUCTION_SOURCE_VERIFIED sha=${qualification.sha} jobs=${qualification.jobs}\n`);
  }
  process.stdout.write(`NETLIFY_SCAN_REVIEW_OK client_files=${result.reviewedClientFiles} mailbox_fields=${result.reviewedMailboxFields}\n`);
 }catch(error){
  const code=error?.message,suffix=Number.isInteger(error?.httpStatus)&&error.httpStatus>=100&&error.httpStatus<=599?` http_status=${error.httpStatus}`:'';
  process.stderr.write(/^NETLIFY_(?:SCAN_POLICY_REJECTED|CLIENT_CONFIG_REVIEW_REQUIRED|MAILBOX_REVIEW_REQUIRED|SCAN_ARGUMENTS_REJECTED|PRODUCTION_SOURCE_REJECTED|DELIVERY_[A-Z_]+|OWNER_EXCEPTION_[A-Z_]+)$/.test(code)?`${code}${suffix}\n`:'NETLIFY_SCAN_REVIEW_FAILED\n');
  process.exitCode=1;
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
