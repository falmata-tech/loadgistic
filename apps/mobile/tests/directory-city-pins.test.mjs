import test from 'node:test';
import assert from 'node:assert/strict';
import {directoryGroups,directoryGroupLabel} from '../../../src/lib/transporter-directory.ts';
import {nativeDirectoryPinLayout} from '../src/map/directory-pins.ts';

const city=[39,9];
function marker(company,index){return {company,key:(company?'fleet':'independent')+'-'+index,point:city};}
for(const [fleets,drivers] of [[1,1],[2,1],[1,2],[2,2]]){
 test(`a city with ${fleets} fleets and ${drivers} independent drivers has separate native pins and choosers`,()=>{
  const groups=directoryGroups([...Array.from({length:fleets},(_,i)=>marker(true,i)),...Array.from({length:drivers},(_,i)=>marker(false,i))]);
  const result=nativeDirectoryPinLayout(groups,groups.map(()=>[156,146]),[320,400],[]);
  assert.equal(result.overflow.length,0);assert.equal(result.slots.length,2);
  const kinds=new Map(result.slots.map(({members})=>[directoryGroupLabel(members,false),members]));
  assert.equal(kinds.get('Fleet operators').length,fleets);assert.ok(kinds.get('Fleet operators').every(m=>m.company));
  assert.equal(kinds.get('Independent drivers').length,drivers);assert.ok(kinds.get('Independent drivers').every(m=>!m.company));
  assert.notDeepEqual(result.slots[0].offset,result.slots[1].offset);
  assert.deepEqual(groups.map(g=>g[0].point),[city,city]);
 });
}
test('when controls occupy the viewport, both populations remain reachable and independently countable',()=>{
 const groups=directoryGroups([marker(true,0),marker(true,1),marker(false,0)]);
 const {slots,overflow}=nativeDirectoryPinLayout(groups,groups.map(()=>[40,40]),[80,80],[{left:0,top:0,right:80,bottom:80}]);
 assert.equal(slots.length,0);assert.equal(overflow.filter(m=>m.company).length,2);assert.equal(overflow.filter(m=>!m.company).length,1);
});
