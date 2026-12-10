import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {safeBrowserCaseMetadata,safeBrowserProcessHealth} from '../scripts/lib/browser-case-metadata.mjs';
import {failedBrowserCaseDiagnostics,createBrowserFailureArtifact,inspectBrowserShard,reportBrowserShardFailure} from '../scripts/ci-browser-shard.mjs';
const hash=s=>createHash('sha1').update(s).digest('hex').slice(0,20);
const source="for(const kind of ['BROKER','SHIPPER'])test(kind+' owner supplies all three documents before dispatch activates',async()=>{});";
const make=kind=>{const file='business-verification-policy.spec.ts',title=kind+' owner supplies all three documents before dispatch activates',project='mobile-chromium';return {file,title,project,titlePath:[title],caseId:hash(file)+'-'+hash(`[project=${project}]${file}\x1e${title}`)};};
const failed={status:'failed',duration:12345,retry:0,error:{message:'Error: expect(received).toBeGreaterThanOrEqual(expected)\n\nExpected: >= 44\nReceived: 41.25'}};
test('retains only complete sanitized local request method and transport reason',()=>{
 for(const method of ['GET','POST','PUT','PATCH','DELETE','HEAD','FETCH'])for(const reason of ['ECONNRESET','ECONNREFUSED','EPIPE','ENOTFOUND','EAI_AGAIN','ENETUNREACH','EHOSTUNREACH','TIMEOUT','ABORTED','UNKNOWN']){
  assert.deepEqual(safeBrowserCaseMetadata(make('BROKER'),{error:{message:`BROWSER_API_REQUEST_${method}_FAILED_${reason}`}},source).requestFailure,{method,reason});
 }
 for(const message of ['BROWSER_API_REQUEST_GET_FAILED_UNKNOWN https://private.example', 'BROWSER_API_REQUEST_GET_FAILED_UNKNOWN\nCookie: private', 'BROWSER_API_REQUEST_SECRET_FAILED_UNKNOWN', 'BROWSER_API_REQUEST_GET_FAILED_PRIVATE', 'apiRequestContext.get: BROWSER_API_REQUEST_GET_FAILED_UNKNOWN']){
  assert.equal(safeBrowserCaseMetadata(make('BROKER'),{error:{message}},source).requestFailure,undefined);
 }
});
test('sanitized request failures reach both retained artifact and CI output',()=>{
 const c=make('BROKER'),result={status:'failed',duration:600,retry:0,error:{message:'BROWSER_API_REQUEST_GET_FAILED_ECONNRESET',headers:{Cookie:'PRIVATE_COOKIE_SENTINEL'}}};
 const report={suites:[{file:c.file,specs:[{id:c.caseId,title:c.title,file:c.file,line:14,tests:[{projectName:c.project,status:'unexpected',results:[result]}]}]}],stats:{expected:0,skipped:0,unexpected:1,flaky:0},errors:[]};
 const artifact=createBrowserFailureArtifact('PLAYWRIGHT_FAILED',7,report);
 assert.deepEqual(artifact.cases[0].requestFailure,{method:'GET',reason:'ECONNRESET'});
 let output='';reportBrowserShardFailure('PLAYWRIGHT_FAILED',7,report,text=>{output+=text;});
 assert.match(output,/"requestFailure":\{"method":"GET","reason":"ECONNRESET"\}/);
 assert.doesNotMatch(output+JSON.stringify(artifact),/PRIVATE_COOKIE_SENTINEL|headers|Cookie/);
});
test('exact runtime role template and generated case ID survive, without raw message',()=>{
 const broker=safeBrowserCaseMetadata(make('BROKER'),failed,source),shipper=safeBrowserCaseMetadata(make('SHIPPER'),failed,source);
 assert.notEqual(broker.caseId,shipper.caseId);assert.deepEqual(broker.titlePath,['BROKER owner supplies all three documents before dispatch activates']);
 assert.deepEqual(broker.assertion,{matcher:'toBeGreaterThanOrEqual',negated:false,expected:44,comparison:'GTE',received:41.25});assert.equal(broker.durationMs,12345);assert.equal(broker.retry,0);assert.equal(JSON.stringify(broker).includes('Error:'),false);
});
test('boolean and HTTP/count scalars are explicit, stringified numbers are not scalars',()=>{
 for(const [matcher,expected,received]of [['toBe','true','false'],['toHaveCount','2','0'],['toBe','200','403']])assert.deepEqual(safeBrowserCaseMetadata(make('BROKER'),{error:{message:`expect(received).${matcher}(expected)\nExpected: ${expected}\nReceived: ${received}`}},source).assertion,{matcher,negated:false,expected:expected==='true'?true:Number(expected),received:received==='false'?false:Number(received)});
 const row=safeBrowserCaseMetadata(make('BROKER'),{error:{message:'expect(received).toBe(expected)\nExpected: "200"\nReceived: "403"'}},source);assert.deepEqual(row.assertion,{matcher:'toBe',negated:false});
});
test('secret email URL UUID opaque ID phone fields cannot leave any report surface',()=>{
 const secrets=['secret@example.test','https://private.example/path?token=abc','12345678-1234-4234-9234-123456789abc','AbCdEf0123456789_opaqueToken0123456789', '+251911234567','SENTINEL_PASSWORD','ZqXrMvTnByWpKlHsFdGcUaJeQoRiSvLnPaBcDeFgHiJ'];
 for(const secret of secrets){
  const candidate={...make('BROKER'),caseId:secret,titlePath:[secret]};
  const row=safeBrowserCaseMetadata(candidate,{duration:secret,retry:secret,error:{message:`expect(received).toBe(expected)\nExpected: ${secret}\nReceived: ${secret}`,stack:secret,headers:{Cookie:secret},request:{url:secret}},stdout:[{text:secret}],attachments:[{body:secret}]},`test(${JSON.stringify(secret)},async()=>{})`);
  assert.equal(JSON.stringify(row).includes(secret),false);assert.equal(row.caseId,undefined);assert.equal(row.titlePath,undefined);assert.equal(row.assertion.expected,undefined);assert.equal(row.assertion.received,undefined);
 }
});
test('runtime title not declared in source is suppressed, including arbitrary names',()=>{
 for(const title of ['Jane Private Person','BROKER owner supplies all three documents before dispatch activates plus private value'])assert.equal(safeBrowserCaseMetadata({...make('BROKER'),titlePath:[title]},failed,source).titlePath,undefined);
});
test('fake well-formed case IDs cannot masquerade as exact source/project/title identity',()=>{
 for(const change of [{caseId:'a'.repeat(20)+'-'+'b'.repeat(20)},{project:'untrusted'},{file:'smoke.spec.ts'},{titlePath:['SHIPPER owner supplies all three documents before dispatch activates']}])assert.equal(safeBrowserCaseMetadata({...make('BROKER'),...change},failed,source).caseId,undefined);
});
test('large IDs dates infinities expressions snippets and unknown matchers are suppressed',()=>{
 for(const value of ['123456789','1700000000000','Infinity','NaN','44 user@example.test','44\n::error::TOKEN','1e100','{value:44}','[44]']){
  const row=safeBrowserCaseMetadata(make('BROKER'),{error:{message:`expect(received).toBe(expected)\nExpected: ${value.replaceAll('\n',' ')}\nReceived: ${value.replaceAll('\n',' ')}`}},source);assert.equal(row.assertion.expected,undefined);assert.equal(row.assertion.received,undefined);
 }
 assert.equal(safeBrowserCaseMetadata(make('BROKER'),{error:{message:'expect(received).sendSecret(expected)\nExpected: 44\nReceived: 41'}},source).assertion,undefined);
});
test('does not interpret numeric substrings outside exact scalar assertion lines',()=>{
 for(const message of ['secret expected 44 actual 41','Expected: 44\nReceived: 41','expect(received).toBe(expected)\nExpected: status=200\nReceived: status=403']){
  const row=safeBrowserCaseMetadata(make('BROKER'),{error:{message}},source);assert.equal(row.assertion?.expected,undefined);assert.equal(row.assertion?.received,undefined);
 }
});
test('bounds duration/retry and never coerces objects',()=>{
 const bomb={toString(){throw Error('must not stringify')}};
 for(const value of [bomb,-1,Infinity,NaN,'12',1.5,Number.MAX_SAFE_INTEGER]){
  const row=safeBrowserCaseMetadata(make('BROKER'),{duration:value,retry:value},source);assert.equal(row.durationMs,undefined);assert.equal(row.retry,undefined);
 }
});
test('report integration retains distinct BROKER/SHIPPER cases with safe source line',()=>{
 const report={suites:[{file:'business-verification-policy.spec.ts',title:'business-verification-policy.spec.ts',specs:['BROKER','SHIPPER'].map(kind=>{const c=make(kind);return {id:c.caseId,title:c.title,file:c.file,line:14,tests:[{projectName:c.project,status:'unexpected',results:[{...failed,errorLocation:{file:c.file,line:90}}]}]};})}],stats:{expected:0,skipped:0,unexpected:2,flaky:0},errors:[]};
 const rows=failedBrowserCaseDiagnostics(report);assert.equal(rows.length,2);assert.equal(rows[0].line,90);assert.notEqual(rows[0].caseId,rows[1].caseId);assert.match(rows[0].titlePath[0],/^BROKER/);assert.match(rows[1].titlePath[0],/^SHIPPER/);assert.equal(rows[0].assertion.received,41.25);
 assert.equal(inspectBrowserShard({status:0},report,{status:1},report,[]),'PLAYWRIGHT_FAILED');
 const artifact=JSON.stringify(createBrowserFailureArtifact('PLAYWRIGHT_FAILED',1,report));assert.doesNotMatch(artifact,/Error:|Expected:|Received:/);
});

test('numeric OTPs are excluded at the reviewed10000 assertion cap',()=>{
 for(const value of [123456,654321,10001,-10001]){
  const row=safeBrowserCaseMetadata(make('BROKER'),{error:{message:`expect(received).toBe(expected)\nExpected: ${value}\nReceived: ${value}`}},source);
  assert.deepEqual(row.assertion,{matcher:'toBe',negated:false});
 }
 assert.equal(safeBrowserCaseMetadata(make('BROKER'),{error:{message:'expect(received).toBe(expected)\nExpected: 10000\nReceived: -32.390625'}},source).assertion.expected,10000);
});
test('health counts exact prefixed installed markers and wrapper termination only',()=>{
 const result={status:1,signal:'SIGTERM',stderr:'[WebServer]  ⚠ Server is approaching the used memory threshold, restarting...\n[WebServer]  ✓ Ready in 2.3s\n[WebServer]  ✓ Ready in 300ms\nhttps://secret.example TOKEN',stdout:'{"message":"[WebServer] ✓ Ready in 3s"}'};
 assert.deepEqual(safeBrowserProcessHealth(result,23000),{coverage:'CAPTURED_WRAPPER_STREAMS_ONLY',observedNextDevMemoryRestartCount:1,observedNextReadyCount:2,exitCode:1,signal:'SIGTERM',wrapperDurationMs:23000});
});
test('health does not count quoted errors bare markers private suffixes or unsafe process fields',()=>{
 const secret='secret@example.test';const result={status:secret,signal:secret,stderr:'✓ Ready in 1s\nServer is approaching the used memory threshold, restarting...\n[WebServer] ✓ Ready in 1s '+secret+'\n[WebServer] ⚠ Server is approaching the used memory threshold, restarting... '+secret,stdout:JSON.stringify({message:'[WebServer] ✓ Ready in 1s',token:secret})};
 assert.deepEqual(safeBrowserProcessHealth(result,secret),{coverage:'CAPTURED_WRAPPER_STREAMS_ONLY',observedNextDevMemoryRestartCount:0,observedNextReadyCount:0});
 const report={suites:[],stats:{expected:0,skipped:0,unexpected:1,flaky:0}};
 const artifact=JSON.stringify(createBrowserFailureArtifact('PLAYWRIGHT_FAILED',1,report,{result,durationMs:secret}));assert.doesNotMatch(artifact,/secret@example|TOKEN|https|stderr|stdout/);
});
test('health marker counters are bounded and do not infer full server health',()=>{
 const row=safeBrowserProcessHealth({status:0,stderr:'[WebServer] ⚠ Server is approaching the used memory threshold, restarting...\n'.repeat(110)},1);
 assert.equal(row.observedNextDevMemoryRestartCount,100);assert.equal(row.observedNextReadyCount,0);assert.equal(row.coverage,'CAPTURED_WRAPPER_STREAMS_ONLY');assert.equal(row.heapBytes,undefined);
});

test('bounded map zoom phases distinguish readiness, action, camera change and settlement',()=>{
 for(const [phase,max] of [['RADIUS_CLOSE_IN',7],['AFTER_DISMISSAL_IN',0],['RADIUS_WIDE_OUT',11]])for(const stage of ['READY','CLICK','CHANGED','SETTLED']){
  const step={title:`map zoom: ${phase} attempt=${max}`,error:{},steps:[{title:`map zoom: ${stage}`,error:{message:'PRIVATE_SENTINEL'},transform:'PRIVATE_COORDINATES'}]};
  const result={steps:[{title:'wrapper',steps:[step]}]};
  assert.deepEqual(safeBrowserCaseMetadata({file:'map-clarity.spec.ts'},result).operationPhase,{kind:'MAP_ZOOM',phase,direction:phase==='RADIUS_WIDE_OUT'?'OUT':'IN',attempt:max,stage});
  assert.equal(safeBrowserCaseMetadata({file:'other.spec.ts'},result).operationPhase,undefined);
 }
});
test('public provider operation retains only fixed phase and reviewed viewport widths',()=>{
 for(const width of [320,390,1280]){
  const result={steps:[{title:`public card: PROVIDER_PROJECTION_GET width=${width}`,error:{message:'BROWSER_API_REQUEST_GET_FAILED_ECONNRESET'}}]};
  assert.deepEqual(safeBrowserCaseMetadata({file:'public-card-presentation.spec.ts'},result).operationPhase,{kind:'PUBLIC_CARD',phase:'PROVIDER_PROJECTION_GET',viewportWidth:width});
 }
});
test('operation metadata rejects unknown phases, bounds, suffixes and successful steps',()=>{
 for(const title of ['map zoom: RADIUS_CLOSE_IN attempt=8','map zoom: AFTER_DISMISSAL_IN attempt=1','map zoom: RADIUS_WIDE_OUT attempt=12','map zoom: PRIVATE attempt=0','map zoom: RADIUS_WIDE_OUT attempt=0 PRIVATE_SENTINEL','map zoom: RADIUS_WIDE_OUT attempt=-1']){
  assert.equal(safeBrowserCaseMetadata({file:'map-clarity.spec.ts'},{steps:[{title,error:{}}]}).operationPhase,undefined);
 }
 for(const title of ['public card: PROVIDER_PROJECTION_GET width=321','public card: PRIVATE width=320','public card: PROVIDER_PROJECTION_GET width=320 PRIVATE_SENTINEL'])assert.equal(safeBrowserCaseMetadata({file:'public-card-presentation.spec.ts'},{steps:[{title,error:{}}]}).operationPhase,undefined);
 assert.equal(safeBrowserCaseMetadata({file:'map-clarity.spec.ts'},{steps:[{title:'map zoom: RADIUS_WIDE_OUT attempt=0'}]}).operationPhase,undefined);
});

test('operation phases survive artifact and CI output without raw step details',()=>{
 const file='map-clarity.spec.ts',title='capacity detail scroll leaves camera still and map zoom resumes after dismissal';
 const result={status:'failed',retry:0,steps:[{title:'map zoom: RADIUS_WIDE_OUT attempt=2',error:{message:'PRIVATE_SENTINEL'},steps:[{title:'map zoom: CHANGED',error:{},transform:'PRIVATE_COORDINATES'}]}]};
 const report={suites:[{file,specs:[{title,file,line:106,tests:[{projectName:'mobile-chromium',status:'unexpected',results:[result]}]}]}],stats:{expected:0,skipped:0,unexpected:1,flaky:0}};
 const artifact=createBrowserFailureArtifact('PLAYWRIGHT_FAILED',6,report);let output='';reportBrowserShardFailure('PLAYWRIGHT_FAILED',6,report,text=>output+=text);
 assert.deepEqual(artifact.cases[0].operationPhase,{kind:'MAP_ZOOM',phase:'RADIUS_WIDE_OUT',direction:'OUT',attempt:2,stage:'CHANGED'});
 assert.match(output,/"operationPhase":\{"kind":"MAP_ZOOM"/);
 for(const secret of ['PRIVATE_SENTINEL','PRIVATE_COORDINATES'])assert.equal((JSON.stringify(artifact)+output).includes(secret),false);
});
