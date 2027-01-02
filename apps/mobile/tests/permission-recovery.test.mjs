import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as capacity from '../src/location/foreground-capacity.ts';
import {authorizedForegroundCapture,ForegroundPermissionRequired} from '../src/location/foreground-permission.ts';

test('the first phone report can ask for permission before sending a driver to settings',async()=>{
 for(const canAskAgain of [true,false]){
  const port={read:async()=>({granted:false,canAskAgain}),request:()=>assert.fail('Unexpected prompt'),capture:()=>assert.fail('Unexpected capture')};
  await assert.rejects(authorizedForegroundCapture(port,false),canAskAgain?/update from this phone/:/phone settings/);
 }
});

function loadCapacityLocation(ports) {
  const source = readFileSync(new URL('../src/hooks/capacity-location.ts', import.meta.url), 'utf8').replace(/^import .*;$/gm, '');
  const compiled = ts.transpileModule(source, {compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS}}).outputText;
  const hooks = {};
  new Function(...Object.keys(ports),'exports',compiled)(...Object.values(ports),hooks);
  return hooks.useCapacityLocation;
}

test('Home retries a due report after permission changes without polling the API while denied', async () => {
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
  loadCapacityLocation(ports)(truck,false,async()=>{});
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

test('manual phone updates recheck the assignment and shown privacy radius before and after permission', async () => {
  const truck={id:'local',driverId:'me',canLocate:true,selectedLocationSource:'MOBILE',current:null,location:{radius:40}};
  const stored=[];
  let index=0,assigned=truck,changeDuringPrompt=false,refreshes=0,prompts=0,onState,message='';
  const reports=[],captures=[];
  const ports={
    ...capacity,ForegroundPermissionRequired,
    useAccount:()=>({request:async(_,body)=>body?reports.push(body):{vehicles:[assigned]}}),
    useRef:current=>stored[index++]??={current},useCallback:fn=>fn,
    useState:value=>[value,next=>{if(typeof next==='string')message=next;}],
    useEffect:fn=>fn(),useFocusEffect:fn=>fn(),setInterval:()=>0,
    AppState:{currentState:'active',addEventListener:(_,fn)=>{onState=fn;}},
    captureCapacityLocation:async(radius,manual,ready)=>{
      assert.equal(manual,true);prompts++;
      onState('background');onState('active');
      if(changeDuringPrompt) render({...truck,selectedLocationPrecisionKm:1});
      await ready();
      captures.push(radius);return {radius};
    }
  };
  const useLocation=loadCapacityLocation(ports);
  function render(truck){index=0;return useLocation(truck,false,async()=>{refreshes++;});}
  const {shareLocation}=render(truck);
  for(const change of [{selectedLocationPrecisionKm:1},{driverId:'someone else'},{selectedLocationSource:'GPS'}]){
    assigned={...truck,...change};
    await shareLocation();
    assert.match(message,/Sharing changed|Phone location is not selected/);
  }
  assert.deepEqual([refreshes,prompts,captures.length,reports.length],[3,0,0,0]);
  assigned=truck;
  await shareLocation();
  assert.equal(message,'');
  assert.deepEqual(captures,[20]);
  assert.deepEqual(reports,[{action:'LOCATION',vehicleId:'local',radius:20}]);
  changeDuringPrompt=true;
  await shareLocation();
  assert.deepEqual([prompts,captures.length,reports.length],[2,1,1]);
});
