import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=ts.transpileModule(readFileSync(new URL('../src/location/photo-observation.ts',import.meta.url),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText;

function photoLocation({readPermission,askPermission,getFix}){
 const exports={};
 const expo={Accuracy:{High:4},getForegroundPermissionsAsync:readPermission,requestForegroundPermissionsAsync:askPermission,getCurrentPositionAsync:getFix};
 new Function('require','exports',source)(path=>{assert.equal(path,'expo-location');return expo;},exports);
 return exports;
}

test('camera location asks only for foreground permission and respects an existing denial',async()=>{
 let requests=0;
 const askPermission=async()=>{requests++;return {granted:false};};
 for(const [permission,prompt,granted] of [
  [{granted:true,canAskAgain:true},false,true],
  [{granted:false,canAskAgain:true},true,false],
  [{granted:false,canAskAgain:false},false,false],
 ]){
  const before=requests,{requestPhotoLocationPermission}=photoLocation({readPermission:async()=>permission,askPermission});
  assert.equal(await requestPhotoLocationPermission(),granted);
  assert.equal(requests-before,Number(prompt));
 }
});

test('one recent native observation is optional and discards stale, mocked or unusable values',async()=>{
 const timestamp=Date.now(),coords={latitude:9.0123,longitude:38.0456,accuracy:9,altitude:1800};
 const fixes=[
  [{coords,timestamp},{lat:9.0123,lng:38.0456,accuracyMeters:9,observedAt:new Date(timestamp).toISOString()}],
  [{coords,timestamp:timestamp-31000},undefined],
  [{coords,timestamp,mocked:true},undefined],
  [{coords:{...coords,accuracy:null},timestamp},undefined],
  [Error('Location disabled'),undefined],
 ];
 for(const [value,expected] of fixes){
  const {capturePhotoObservation}=photoLocation({getFix:async options=>{
   assert.deepEqual(options,{accuracy:4,timeInterval:0});
   if(value instanceof Error)throw value;
   return value;
  }});
  assert.deepEqual(await capturePhotoObservation(),expected);
 }
});
