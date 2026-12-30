import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as capacity from '../src/location/foreground-capacity.ts';
import {ForegroundPermissionRequired} from '../src/location/foreground-permission.ts';

test('Home retries a due report after permission changes without polling the API while denied', async () => {
  const source = readFileSync(new URL('../src/hooks/capacity-location.ts', import.meta.url), 'utf8').replace(/^import .*;$/gm, '');
  const compiled = ts.transpileModule(source, {compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS}}).outputText;
  const truck = {id:'local', canLocate:true, selectedLocationSource:'MOBILE', current:{status:'EMPTY'}, location:null};
  let allowed = false, reports = 0, requests = 0, captures = 0, onState, message = '';
  const account = {request:async (_url,body) => {
    if (body) { reports++; return; }
    requests++;
    return {vehicles:[truck]};
  }};
  const ports = {
    ...capacity, ForegroundPermissionRequired,
    useAccount:()=>account, useRef:current=>({current}), useCallback:fn=>fn,
    useState:value=>[value,next=>{if(typeof next==='string')message=next;}],
    useEffect:fn=>fn(), useFocusEffect:fn=>fn(), setInterval:()=>0,
    AppState:{currentState:'active',addEventListener:(_,fn)=>{onState=fn;}},
    getForegroundPermissionsAsync:async()=>({granted:allowed}),
    captureCapacityLocation:async (_radius,manual)=>{
      assert.equal(manual,false);
      captures++;
      if (!allowed) throw new ForegroundPermissionRequired();
      return {radius:3};
    },
  };
  const hooks = {};
  new Function(...Object.keys(ports),'exports',compiled)(...Object.values(ports),hooks);
  hooks.useCapacityLocation(truck,false,async()=>{});
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  const resume=async()=>{onState('background');onState('active');await settle();};
  await settle();
  assert.match(message,/Allow location/);
  await resume();
  assert.deepEqual([requests,captures,reports],[1,1,0]);
  allowed=true;
  await resume();
  assert.equal(message,'');
  await resume();
  assert.deepEqual([requests,captures,reports],[2,2,1]);
});
