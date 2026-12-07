import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {ApiError} from '../src/api/response.ts';

test('native detail opens record once after authorized visible data and retry with the same visit ID',async()=>{
 const text=readFileSync(new URL('../src/hooks/tracking-activity-open.ts',import.meta.url),'utf8');
 const parsed=ts.createSourceFile('tracking-activity-open.ts',text,ts.ScriptTarget.Latest,true);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const calls=[],listeners=new Set(),timers=[];
 let visit,focused=true,lastDependencies,cleanup,sequence=0,fail=false,failedScope='';
 const request=async(path,body)=>{calls.push({path,body});if(fail)throw new ApiError(0,'REQUEST_TIMEOUT','Timed out.');};
 const AppState={currentState:'background',addEventListener:(_,callback)=>{listeners.add(callback);return {remove:()=>listeners.delete(callback)};}};
 const parameters={exports:{},ApiError,AppState,useRef:initial=>visit??={current:initial},useIsFocused:()=>focused,useAccount:()=>({session:{user:{id:'actor'}},request}),
  useState:()=>[failedScope,value=>{failedScope=value;}],
  randomUUID:()=>`16000000-0000-4000-8000-${String(++sequence).padStart(12,'0')}`,
  useEffect:(effect,dependencies)=>{if(!lastDependencies||dependencies.some((value,index)=>value!==lastDependencies[index])){cleanup?.();lastDependencies=dependencies;cleanup=effect();}},
  setTimeout:callback=>{const timer={callback,canceled:false};timers.push(timer);return timer;},clearTimeout:timer=>{timer.canceled=true;}
 };
 new Function(...Object.keys(parameters),compiled)(...Object.values(parameters));
 const render=ready=>parameters.exports.useTrackingActivityOpen({sessionId:'fixture-session',ready});
 const appState=value=>{AppState.currentState=value;for(const listener of listeners)listener(value);};
 render(false);render(true);assert.equal(calls.length,0);
 fail=true;appState('active');await Promise.resolve();
 assert.equal(calls.length,1);assert.equal(timers.length,1);
 fail=false;timers[0].callback();assert.deepEqual(calls[1],calls[0]);
 render(true);appState('active');render(false);render(true);assert.equal(calls.length,2);
 appState('background');assert.equal(calls.length,2);appState('active');
 assert.equal(calls.length,3);
 assert.deepEqual(calls[2],{path:'/api/tracking/activity',body:{action:'OPEN',sessionId:'fixture-session',openId:'16000000-0000-4000-8000-000000000002'}});
 fail=true;focused=false;render(true);focused=true;render(true);
 await Promise.resolve();assert.equal(timers.length,2);
 timers[1].callback();await Promise.resolve();
 assert.deepEqual(calls[3],calls[4]);
 assert.equal(render(true),true);
 cleanup();assert.equal(listeners.size,0);
});
