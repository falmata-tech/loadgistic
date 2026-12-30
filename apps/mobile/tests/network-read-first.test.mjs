import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const nodes=value=>!value||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(value.props?.children)];
function renderSharing(truck){
 const parsed=ts.createSourceFile('network.tsx',readFileSync(new URL('../src/screens/network.tsx',import.meta.url),'utf8')+'\nexport {Sharing};',ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS}}).outputText;
 const React={createElement:(type,props,...children)=>({type,props:{...props,children}})};
 const ports={React,useLanguage:()=>({t:message=>message}),...Object.fromEntries(['AccountVehicleSharing','BusinessCapacitySharing','Card','Title','Copy'].map(name=>[name,name]))};
 const exports={};new Function(...Object.keys(ports),'exports',compiled)(...Object.values(ports),exports);
 return nodes(exports.Sharing({truck,reload:async()=>true}));
}

test('provider Network offers only account-bound vehicle sharing on Expo',()=>{
 const items=renderSharing({id:'vehicle',label:'Truck',driver:'Driver',sharingMode:'PRIVATE',accountGrants:[],businessGrants:[]});
 assert.equal(items.find(item=>item.type==='Title')?.props.message,'Who can see this vehicle');
 assert.ok(items.some(item=>item.props.message==='No private access is active for this vehicle.'));
 assert.equal(items.find(item=>item.type==='AccountVehicleSharing')?.props.vehicleId,'vehicle');
 assert.deepEqual(items.find(item=>item.type==='BusinessCapacitySharing')?.props.grants,[]);
 assert.equal(items.some(item=>['Field','ConfirmationButton'].includes(item.type)),false,'no email contact or grant editor');
});

test('legacy exclusive policy stays read-only until changed to account sharing',()=>{
 const items=renderSharing({id:'vehicle',label:'Truck',driver:'Driver',sharingMode:'EXCLUSIVE',accountGrants:[],businessGrants:[]});
 assert.equal(items.find(item=>item.type==='AccountVehicleSharing')?.props.legacyEmailSharing,true);
 assert.equal(items.some(item=>item.type==='Field'),false);
});

test('Network keeps historical direct grants available for removal and passes the exact exclusive account share',()=>{
 const accountGrants=[{id:'account-share',connectionId:'connection',revision:2,exclusive:true,effective:false}];
 const businessGrants=[{id:'historical-share',revision:1}];
 const items=renderSharing({id:'vehicle',label:'Vehicle',driver:'Driver',sharingMode:'PRIVATE',accountGrants,businessGrants});
 assert.deepEqual(items.find(item=>item.type==='AccountVehicleSharing')?.props.grants,accountGrants);
 assert.deepEqual(items.find(item=>item.type==='BusinessCapacitySharing')?.props.grants,businessGrants);
});

test('sharing never claims an empty list for a paused, legacy, populated or incomplete response',()=>{
 const base={id:'vehicle',sharingMode:'PRIVATE',accountGrants:[],businessGrants:[]};
 for(const patch of [{externallyShareable:false},{sharingMode:'EXCLUSIVE'},{accountGrants:[{id:'one'}]},{businessGrants:[{id:'one'}]},{businessGrants:undefined}]){
  const items=renderSharing({...base,...patch});
  assert.equal(items.some(item=>item.props.message==='No private access is active for this vehicle.'),false);
  assert.equal(items.some(item=>item.props.message?.startsWith('Sharing is paused')),patch.externallyShareable===false);
 }
});
