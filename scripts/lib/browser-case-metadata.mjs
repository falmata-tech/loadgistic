import {createHash} from 'node:crypto';
import ts from 'typescript';

// Titles are permitted only if statically recoverable from this repository's
// test/describe declarations. No runtime label or error-message text is logged.
function declaredTitles(text){
 const source=ts.createSourceFile('case.ts',text,ts.ScriptTarget.Latest,true),bindings=new Map(),titles=new Set();
 const values=node=>{
  if(!node)return [];
  if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return [node.text];
  if(ts.isIdentifier(node))return bindings.get(node.text)||[];
  if(ts.isBinaryExpression(node)&&node.operatorToken.kind===ts.SyntaxKind.PlusToken){
   const left=values(node.left),right=values(node.right);return left.flatMap(a=>right.map(b=>a+b)).slice(0,64);
  }
  return [];
 };
 const collect=node=>{
  if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&node.initializer&&ts.isArrayLiteralExpression(node.initializer))bindings.set(node.name.text,node.initializer.elements.flatMap(values).slice(0,32));
  if(ts.isForOfStatement(node)&&ts.isVariableDeclarationList(node.initializer)&&node.initializer.declarations.length===1){
   const declaration=node.initializer.declarations[0];
   if(ts.isIdentifier(declaration.name)&&ts.isArrayLiteralExpression(node.expression))bindings.set(declaration.name.text,node.expression.elements.flatMap(values).slice(0,32));
  }
  ts.forEachChild(node,collect);
 };
 collect(source);
 const visit=node=>{
  if(ts.isCallExpression(node)&&/^test(?:\.describe(?:\.(?:serial|parallel))?|\.(?:only|skip|fixme))?$/.test(node.expression.getText(source)))for(const title of values(node.arguments[0]))titles.add(title);
  ts.forEachChild(node,visit);
 };
 visit(source);return titles;
}
const safeTitle=value=>typeof value==='string'&&value.length<=240&&/^[A-Za-z][A-Za-z0-9 ,.'"()!?&+-]*$/.test(value)
 &&!/(?:authorization|bearer|cookie|password|secret|token|sentinel)(?:[^a-z]|$)/i.test(value)
 &&!/[0-9]{8}|[a-f0-9]{16}|[A-Za-z0-9]{24}/i.test(value);
const hash=value=>createHash('sha1').update(value).digest('hex').slice(0,20);
const matcherNames=new Set(['toBe','toEqual','toBeGreaterThan','toBeGreaterThanOrEqual','toBeLessThan','toBeLessThanOrEqual','toHaveCount','toBeTruthy','toBeFalsy']);
function scalar(value){
 if(value==='true'||value==='false')return value==='true';
 if(!/^-?(?:0|[1-9][0-9]{0,6})(?:\.[0-9]{1,6})?$/.test(value))return undefined;
 const number=Number(value);return Number.isFinite(number)&&Math.abs(number)<=10_000?number:undefined;
}
function assertionScalars(result){
 for(const error of [result?.error,...(Array.isArray(result?.errors)?result.errors.slice(0,8):[])]){
  if(typeof error?.message!=='string'||error.message.length>100_000)continue;
  const message=error.message.replace(/\x1b\[[0-9;]*m/g,'');
  const header=/^(?:Error: )?expect\([^\r\n]{1,120}\)(\.not)?\.([A-Za-z]+)\([^\r\n]{0,120}\)(?:[ \t]*\/\/[^\r\n]*)?$/m.exec(message);
  if(!header||!matcherNames.has(header[2]))continue;
  const row={matcher:header[2],negated:Boolean(header[1])};
  for(const key of ['expected','received']){
   const pattern=key==='expected'?/^Expected(?: length| count)?:[ \t]*(?:(>=|<=|>|<)[ \t]+)?([^\r\n]+)$/m:/^Received(?: length| count)?:[ \t]*([^\r\n]+)$/m;
   const match=pattern.exec(message);if(!match)continue;
   const value=scalar(match[key==='expected'?2:1].trim());if(value===undefined)continue;
   row[key]=value;
   if(key==='expected'&&match[1])row.comparison={'>':'GT','>=':'GTE','<':'LT','<=':'LTE'}[match[1]];
  }
  return row;
 }
 return null;
}
function requestFailure(result){
 for(const error of [result?.error,...(Array.isArray(result?.errors)?result.errors.slice(0,8):[])]){
  if(typeof error?.message!=='string'||error.message.length>160)continue;
  // Only the existing local request wrapper's complete sanitized message is
  // accepted. Never parse raw Playwright requests, URLs, headers or suffixes.
  const match=/^(?:Error: )?BROWSER_API_REQUEST_(GET|POST|PUT|PATCH|DELETE|HEAD|FETCH)_FAILED_(ECONNRESET|ECONNREFUSED|EPIPE|ENOTFOUND|EAI_AGAIN|ENETUNREACH|EHOSTUNREACH|TIMEOUT|ABORTED|UNKNOWN)$/.exec(error.message);
  if(match)return {method:match[1],reason:match[2]};
 }
 return null;
}
// Only reviewed operation names can leave the retained Playwright step tree.
// Never retain arbitrary step titles, transforms, URLs or request identifiers.
function operationPhase(file,result){
 const queue=Array.isArray(result?.steps)?result.steps.slice(0,32).map(step=>({step,depth:0})):[];
 let seen=0;
 while(queue.length&&seen++<128){
  const {step,depth}=queue.shift();
  if(!step||typeof step!=='object'||Array.isArray(step))continue;
  if(step.error&&typeof step.error==='object'&&!Array.isArray(step.error)&&typeof step.title==='string'){
   if(file==='map-clarity.spec.ts'){
    const match=/^map zoom: (RADIUS_CLOSE_IN|AFTER_DISMISSAL_IN|RADIUS_WIDE_OUT) attempt=([0-9]|1[01])$/.exec(step.title);
    if(match){
     const part=Array.isArray(step.steps)?step.steps.slice(0,8).find(child=>child?.error&&['map zoom: READY','map zoom: CLICK','map zoom: CHANGED','map zoom: SETTLED'].includes(child.title)):null;
     const phase=match[1],attempt=Number(match[2]);
     if((phase==='RADIUS_CLOSE_IN'&&attempt>7)||(phase==='AFTER_DISMISSAL_IN'&&attempt!==0))return null;
     return {kind:'MAP_ZOOM',phase,direction:phase==='RADIUS_WIDE_OUT'?'OUT':'IN',attempt,stage:part?part.title.slice('map zoom: '.length):'UNKNOWN'};
    }
   }
   if(file==='public-card-presentation.spec.ts'){
    const match=/^public card: (PROVIDER_PROJECTION_GET) width=(320|390|1280)$/.exec(step.title);
    if(match)return {kind:'PUBLIC_CARD',phase:match[1],viewportWidth:Number(match[2])};
   }
  }
  if(depth<6&&Array.isArray(step.steps))queue.push(...step.steps.slice(0,32).map(child=>({step:child,depth:depth+1})));
 }
 return null;
}
export function safeBrowserCaseMetadata(test,result,source){
 const row={},path=Array.isArray(test.titlePath)?test.titlePath:[];
 if(typeof test.caseId==='string'&&/^[0-9a-f]{20}-[0-9a-f]{20}$/.test(test.caseId)&&['desktop-chromium','mobile-chromium'].includes(test.project)&&path.every(x=>typeof x==='string')){
  const expected=hash(test.file)+'-'+hash(`[project=${test.project}]${test.file}\x1e${path.join('\x1e')}`);
  if(test.caseId===expected)row.caseId=test.caseId;
 }
 if(typeof source==='string'&&source.length<=2_000_000){
  const declared=declaredTitles(source),safe=path.slice(-6).filter(x=>safeTitle(x)&&declared.has(x));
  if(safe.length)row.titlePath=safe;
 }
 if(Number.isSafeInteger(result?.duration)&&result.duration>=0&&result.duration<=3_600_000)row.durationMs=result.duration;
 if(Number.isSafeInteger(result?.retry)&&result.retry>=0&&result.retry<=10)row.retry=result.retry;
 const assertion=assertionScalars(result);if(assertion)row.assertion=assertion;
 const request=requestFailure(result);if(request)row.requestFailure=request;
 const phase=operationPhase(test.file,result);if(phase)row.operationPhase=phase;
 return row;
}


// These are observed wrapper streams, not a complete server-health/heap probe.
export function safeBrowserProcessHealth(result,durationMs){
 const row={coverage:'CAPTURED_WRAPPER_STREAMS_ONLY',observedNextDevMemoryRestartCount:0,observedNextReadyCount:0};
 if(Number.isSafeInteger(result?.status)&&result.status>=0&&result.status<=255)row.exitCode=result.status;
 if(['SIGINT','SIGTERM','SIGKILL','SIGABRT','SIGSEGV','SIGBUS'].includes(result?.signal))row.signal=result.signal;
 if(Number.isSafeInteger(durationMs)&&durationMs>=0&&durationMs<=3_600_000)row.wrapperDurationMs=durationMs;
 for(const stream of [result?.stdout,result?.stderr]){
  if(typeof stream!=='string'||stream.length>64*1024*1024)continue;
  for(const line of stream.split(/\r?\n/)){
   const clean=line.replace(/\x1b\[[0-9;]*m/g,'');
   if(/^\[WebServer\][ \t]+⚠[ \t]+Server is approaching the used memory threshold, restarting\.\.\.$/.test(clean))row.observedNextDevMemoryRestartCount=Math.min(100,row.observedNextDevMemoryRestartCount+1);
   if(/^\[WebServer\][ \t]+✓[ \t]+Ready in [0-9]+(?:\.[0-9]+)?(?:ms|s|m)$/.test(clean))row.observedNextReadyCount=Math.min(100,row.observedNextReadyCount+1);
  }
 }
 return row;
}
