import test from 'node:test';
import assert from 'node:assert/strict';
import {corridorMidpoint,directoryCorridorLabels,directoryVehicleRows,directoryMarkers,filterDirectory,emptyDirectoryFilters,readDirectory} from '../src/lib/transporter-directory.ts';
const stop=(label,x)=>({label,point:[x,0]});
const route=[stop('A',0),stop('B',1),stop('C',10)];
const box={id:'box',name:'Box',number:'1',configuration:'Box',licence:false,ownership:false,permission:false,routes:[route]};
const flat={...box,id:'flat',configuration:'Flat',licence:true,routes:[[stop('D',20),stop('E',21)]]};
const fleet={name:'Fleet',handle:'fleet',city:'Depot',base:[25,10],company:true,trucks:[box,flat]};
test('the truck sits halfway along the preferred line, including unequal segments and repeated stops',()=>{
 assert.deepEqual(corridorMidpoint(route),[5,0]);assert.deepEqual(corridorMidpoint([route[0],...route]),[5,0]);assert.equal(corridorMidpoint([]),null);
 assert.deepEqual(directoryMarkers([fleet])[0].point,fleet.base);
 assert.deepEqual(directoryMarkers([fleet],fleet,box).map(marker=>marker.key),[box.id]);
 assert.equal(directoryMarkers([],{...fleet,trucks:[]})[0].company,true);
 const trucks=directoryMarkers([fleet],fleet);assert.deepEqual(trucks[0].point,[5,0]);assert.deepEqual(trucks[1].point,[20.5,0]);
 assert.deepEqual(directoryMarkers([{...fleet,trucks:[{...box,routes:[]}]}])[0].point,fleet.base);
});
test('combined directory filters match one vehicle and one preferred corridor, in either direction',()=>{
 const match=filterDirectory([fleet],{...emptyDirectoryFilters,from:'C',to:'A',equipment:'Box'},'fleet');
 assert.deepEqual(match[0].trucks,[box]);assert.equal(directoryMarkers(match)[0].company,true);
 for(const filters of [{equipment:'Box',proof:'Verified operating licence'},{from:'A',to:'E'},{base:'Other'}])assert.equal(filterDirectory([fleet],{...emptyDirectoryFilters,...filters},'').length,0);
});
test('directory walks every bounded page and refuses a stuck cursor',async()=>{
 let calls=0;assert.equal((await readDirectory('',async()=>++calls===1?{items:[fleet],next:'fleet'}:{items:[{...fleet,handle:'two'}],next:null})).length,2);
 await assert.rejects(readDirectory('',async()=>({items:[],next:'repeat'})),/cursor/);
});

test('the card prioritizes published service and reviewed trucks without changing the directory payload',()=>{
 const plain={...box,id:'draft-service',routes:[]},reviewed={...plain,id:'documented',ownership:true};
 const rows=[plain,reviewed,flat,box];
 assert.deepEqual(directoryVehicleRows(rows).map(v=>v.id),['flat','box','documented','draft-service']);
 assert.equal(rows[0],plain);
 const within=['Adama, Ethiopia','Awash, Ethiopia'].map((v,i)=>stop(v,i));
 const across=['Nairobi, Kenya','Kampala, Uganda'].map((v,i)=>stop(v,i));
 assert.deepEqual(directoryCorridorLabels(within),['Adama','Awash']);
 assert.deepEqual(directoryCorridorLabels(across),across.map(s=>s.label));
 assert.deepEqual(directoryCorridorLabels([stop('Depot',0),stop('Port',1)]),['Depot','Port']);
});
