import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {workspaceCapabilities} from '../apps/mobile/src/navigation/destinations.ts';
import {currentDrivingTruck,fleetDriverEditorKey} from '../apps/mobile/src/navigation/current-driving-pair.ts';

function home({user,vehicles,activeStates=[true]}){
 const refs=[],states=[],committedEffects=[];
 let refIndex=0,stateIndex=0,refreshes=0,renderChanged=false,pendingEffects=[],finishRefresh;
 const refresh=()=>{refreshes++;return new Promise(resolve=>{finishRefresh=resolve;});};
 const React={createElement:(type,props,...children)=>({type,props:{...props,children:children.flat(Infinity)}}),Fragment:'Fragment',
  useRef:initial=>refs[refIndex++]??={current:initial},
  useState:initial=>{
   const index=stateIndex++;
   if(!(index in states))states[index]=initial;
   return [states[index],value=>{
    if(!Object.is(states[index],value)){states[index]=value;renderChanged=true;}
   }];
  },
  useEffect:(effect,deps)=>pendingEffects.push({effect,deps})};
 const module={};
 const compiled=ts.transpileModule(readFileSync('apps/mobile/src/screens/driver-home.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText;
 const ports={react:React,'react-native':{View:'View',Text:'Text',StyleSheet:{create:value=>value,absoluteFill:{}}},
  '../localization/provider':{useLanguage:()=>({t:value=>value})},'../session/provider':{useAccount:()=>({session:{state:'ACTIVE',user,access:{granted:true}}})},
  '../hooks/account-query':{useAccountQuery:()=>({data:{vehicles,canPublish:true},error:'',reload:async()=>{},refresh})},
  '../navigation/destinations':{workspaceCapabilities},'../navigation/current-driving-pair':{currentDrivingTruck},'../components/ui':{palette:{border:'#cbd5e1',blue:'#155eef',ink:'#0b1d3a',muted:'#526375'}}};
 new Function('require','exports','React',compiled)(name=>ports[name]||{},module,React);
 function render(active=activeStates.at(-1)){
  for(let pass=0;pass<8;pass++){
   refIndex=0;stateIndex=0;renderChanged=false;pendingEffects=[];
   const tree=module.DriverHome({active});
   if(renderChanged)continue;
   // Render-phase state updates discard that render's effects before commit.
   pendingEffects.forEach(({effect,deps},index)=>{
    const prior=committedEffects[index];
    if(prior?.deps&&deps?.length===prior.deps.length&&deps.every((value,i)=>Object.is(value,prior.deps[i])))return;
    prior?.cleanup?.();
    committedEffects[index]={deps,cleanup:effect()};
   });
   return tree;
  }
  throw Error('Driver Home render did not settle');
 }
 let tree;for(const active of activeStates)tree=render(active);
 return {tree,render,get refreshes(){return refreshes;},finishRefresh:()=>finishRefresh()};
}
function driverProps(tree){if(tree?.props?.truck)return tree.props;for(const child of tree?.props?.children||[]){const found=driverProps(child);if(found)return found;}return undefined;}
const assigned=tree=>driverProps(tree)?.truck;
const owner={id:'owner',role:'DRIVER',operatingModel:'SELF_MANAGED_DRIVER',ownsProviderAccount:true,canManageFleet:true,drivesTruck:true,currentDriverId:'owner',currentDrivenVehicleId:'old-truck'};
test('actual native Home follows the server current pair after owner A-to-B reassignment without Auth rotation',()=>{
 const vehicles=[{id:'old-truck',driverId:'employee'},{id:'new-truck',driverId:'owner'}];
 assert.equal(assigned(home({user:owner,vehicles}).tree)?.id,'new-truck');
});
test('driver editor identity follows saved assignment, permissions and contact fields, not a pending local revision',()=>{
 const row={id:'driver',vehicleId:'truck-A',canManageCapacity:true,canManageTracking:false,name:'Driver',phone:'phone',email:'driver@example.test'};
 const key=fleetDriverEditorKey(row);assert.equal(fleetDriverEditorKey({...row}),key);
 for(const update of [{vehicleId:'truck-B'},{canManageCapacity:false},{canManageTracking:true},{name:'New name'},{phone:'new phone'},{email:'new@example.test'}])assert.notEqual(fleetDriverEditorKey({...row,...update}),key);
});
test('actual native Home follows an employed driver’s current authorized pair despite an older sign-in truck ID',()=>{
 const user={...owner,id:'employee',operatingModel:'COMPANY_DRIVER',ownsProviderAccount:false,canManageFleet:false,currentDriverId:'employee'};
 assert.equal(assigned(home({user,vehicles:[{id:'old-truck',driverId:'someone-else'},{id:'replacement',driverId:'employee'}]}).tree)?.id,'replacement');
});
test('actual native Home never substitutes another driver or an ambiguous pair',()=>{
 assert.equal(assigned(home({user:owner,vehicles:[{id:'old-truck',driverId:'someone-else'}]}).tree),undefined);
 assert.equal(assigned(home({user:owner,vehicles:[{id:'old-truck',driverId:'owner'},{id:'duplicate',driverId:'owner'}]}).tree),undefined);
});
test('native Home keeps the map and waits for a fresh assignment when its Capacity tab reopens',async()=>{
 const vehicles=[{id:'old-truck',driverId:'owner'}];
 const view=home({user:owner,vehicles,activeStates:[true,false,true]});
 assert.equal(view.refreshes,1);
 assert.equal(assigned(view.tree)?.id,'old-truck');
 assert.equal(driverProps(view.tree)?.assignmentPending,true);
 assert.equal(driverProps(view.render())?.assignmentPending,true,'the map stays pending during the scoped read');
 assert.equal(view.refreshes,1,'an ordinary render cannot duplicate the in-flight read');
 vehicles[0]={id:'new-truck',driverId:'owner'};
 view.finishRefresh();
 await Promise.resolve();
 const refreshed=view.render();
 assert.equal(assigned(refreshed)?.id,'new-truck');
 assert.equal(driverProps(refreshed)?.assignmentPending,false);
});
