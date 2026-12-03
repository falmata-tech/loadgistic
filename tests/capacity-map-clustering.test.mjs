import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCapacityMarkerGroups,
  capacityClusterCellSize,
  MAX_CLUSTER_MEMBERS,
  MAX_VISUAL_OFFSET_PX
} from '../src/lib/capacity-map-clustering.js';

function marker(id,status,x,y,lat=9+y/10_000,lng=38+x/10_000){
  return{id,status,x,y,lat,lng};
}

test('capacity clusters are status-separated, bounded, and geographically anchored',()=>{
  const entries=[
    ...Array.from({length:18},(_,index)=>marker(`empty-${String(index).padStart(2,'0')}`,'EMPTY',100+index/10,200+index/10,9+index/100,38+index/100)),
    ...Array.from({length:9},(_,index)=>marker(`partial-${String(index).padStart(2,'0')}`,'PARTIAL',101+index/10,201+index/10,10+index/100,39+index/100))
  ];
  const groups=buildCapacityMarkerGroups(entries,8);

  assert.equal(groups.length,5);
  assert.ok(groups.every(group=>group.memberIds.length<=MAX_CLUSTER_MEMBERS));
  assert.ok(groups.every(group=>group.memberIds.every(id=>id.startsWith(group.status==='EMPTY'?'empty-':'partial-'))));
  assert.ok(groups.every(group=>Math.hypot(group.visualOffset.x,group.visualOffset.y)<=MAX_VISUAL_OFFSET_PX));

  const firstEmpty=groups.find(group=>group.memberIds.includes('empty-00'));
  assert.ok(firstEmpty);
  assert.equal(firstEmpty.anchor.lat,9.035);
  assert.equal(firstEmpty.anchor.lng,38.035);
});

test('fixed global cells do not form transitive regional clusters',()=>{
  const cellSize=capacityClusterCellSize(6);
  const groups=buildCapacityMarkerGroups([
    marker('west','EMPTY',0,20),
    marker('middle','EMPTY',cellSize-1,20),
    marker('east','EMPTY',cellSize*2-2,20)
  ],6);

  assert.deepEqual(groups.map(group=>group.memberIds),[['west','middle'],['east']]);
  const expectedLongitudes=[38+(cellSize-1)/20_000,38+(cellSize*2-2)/10_000];
  groups.forEach((group,index)=>assert.ok(Math.abs(group.anchor.lng-expectedLongitudes[index])<1e-10));
});

test('city zoom cells remain at least as wide as an unselected truck marker',()=>{
  assert.ok(capacityClusterCellSize(6)>=64);
  assert.ok(capacityClusterCellSize(8)>=72);
  assert.ok(capacityClusterCellSize(15)>=88);

  const dense=buildCapacityMarkerGroups([
    marker('one','PARTIAL',440,440),
    marker('two','PARTIAL',462,452),
    marker('three','PARTIAL',478,466)
  ],15);
  assert.equal(dense.length,1);
  assert.deepEqual(dense[0].memberIds,['one','two','three']);
});

test('opposite statuses remain separated across a screen-cell boundary',()=>{
  const groups=buildCapacityMarkerGroups([
    marker('empty','EMPTY',87,400),
    marker('partial','PARTIAL',89,400)
  ],15);
  assert.equal(groups.length,2);
  const centers=groups.map(group=>({
    status:group.status,
    x:group.projectedAnchor.x+group.visualOffset.x,
    y:group.projectedAnchor.y+group.visualOffset.y
  }));
  assert.ok(Math.hypot(centers[0].x-centers[1].x,centers[0].y-centers[1].y)>=58);
  assert.ok(groups.every(group=>Math.hypot(group.visualOffset.x,group.visualOffset.y)<=MAX_VISUAL_OFFSET_PX));
});

test('overflow groups at one anchor receive distinct stable positions',()=>{
  const entries=Array.from({length:12},(_,index)=>marker(`partial-${String(index).padStart(2,'0')}`,'PARTIAL',700,700));
  const groups=buildCapacityMarkerGroups(entries,15);
  assert.equal(groups.length,2);
  const centers=groups.map(group=>({x:group.projectedAnchor.x+group.visualOffset.x,y:group.projectedAnchor.y+group.visualOffset.y}));
  assert.ok(Math.hypot(centers[0].x-centers[1].x,centers[0].y-centers[1].y)>=58);
  assert.deepEqual(buildCapacityMarkerGroups([...entries].reverse(),15),groups);
});

test('cluster output is deterministic across input order and repeated zoom state',()=>{
  const entries=[
    marker('b','PARTIAL',220,180),
    marker('a','PARTIAL',219,181),
    marker('d','EMPTY',220,180),
    marker('c','EMPTY',219,181)
  ];
  const forward=buildCapacityMarkerGroups(entries,9);
  const reversed=buildCapacityMarkerGroups([...entries].reverse(),9);

  assert.deepEqual(forward,reversed);
  assert.deepEqual(buildCapacityMarkerGroups(entries,9),forward);
  const empty=forward.find(group=>group.status==='EMPTY');
  const partial=forward.find(group=>group.status==='PARTIAL');
  assert.ok(empty&&partial);
  assert.ok(empty.visualOffset.x<partial.visualOffset.x);
  assert.ok(partial.visualOffset.x-empty.visualOffset.x>=48);
  assert.deepEqual(empty.anchor,partial.anchor);
});

test('thousands of markers retain bounded groups without pairwise placement',()=>{
  const entries=Array.from({length:12_000},(_,index)=>marker(
    `truck-${index}`,
    index%3?'EMPTY':'PARTIAL',
    (index%400)*13,
    Math.floor(index/400)*13
  ));
  const groups=buildCapacityMarkerGroups(entries,7);
  const memberCount=groups.reduce((sum,group)=>sum+group.memberIds.length,0);

  assert.equal(memberCount,entries.length);
  assert.ok(groups.every(group=>group.memberIds.length<=MAX_CLUSTER_MEMBERS));
  assert.ok(groups.every(group=>Math.abs(group.visualOffset.x)<=MAX_VISUAL_OFFSET_PX&&Math.abs(group.visualOffset.y)<=MAX_VISUAL_OFFSET_PX));
});

test('a same-status neighbor cannot push a group into the opposite-status label',()=>{
  const entries=[['west','EMPTY',87],['east','EMPTY',100],['partial','PARTIAL',89]]
    .flatMap(([id,status,x])=>[0,1].map(index=>marker(`${id}-${index}`,status,x,200)));
  const groups=buildCapacityMarkerGroups(entries,9);
  const centers=groups.map(group=>({status:group.status,x:group.projectedAnchor.x+group.visualOffset.x,y:group.projectedAnchor.y+group.visualOffset.y}));
  for(const first of centers)for(const second of centers){
    if(first.status!==second.status)assert.ok(Math.abs(first.x-second.x)>=40||Math.abs(first.y-second.y)>=14,'Opposite-status labels must stay readable across cell boundaries');
  }
  assert.deepEqual(buildCapacityMarkerGroups([...entries].reverse(),9),groups);
  assert.ok(groups.every(group=>Math.hypot(group.visualOffset.x,group.visualOffset.y)<=MAX_VISUAL_OFFSET_PX));
});

test('status separation checks final positions when opposite display offsets cross',()=>{
  // Phone reproduction: anchors differ by 41px horizontally and 12px vertically;
  // independent 32px horizontal shifts cross, leaving labels only 23px apart.
  const entries=[
    ...Array.from({length:6},(_,i)=>marker(`empty-${i}`,'EMPTY',105,248)),
    ...Array.from({length:7},(_,i)=>marker(`partial-${i}`,'PARTIAL',64,236))
  ];
  const groups=buildCapacityMarkerGroups(entries,6);
  for(const a of groups)for(const b of groups){
    if(a.status===b.status)continue;
    assert.ok(Math.abs(a.projectedAnchor.x+a.visualOffset.x-b.projectedAnchor.x-b.visualOffset.x)>=44||
      Math.abs(a.projectedAnchor.y+a.visualOffset.y-b.projectedAnchor.y-b.visualOffset.y)>=18);
  }
  assert.equal(groups.reduce((n,g)=>n+g.memberIds.length,0),13);
  assert.ok(groups.every(g=>Math.hypot(g.visualOffset.x,g.visualOffset.y)<=MAX_VISUAL_OFFSET_PX+1e-9));
  assert.deepEqual(buildCapacityMarkerGroups([...entries].reverse(),6),groups);
});

test('three current states at one stop keep distinct anchors on screen',()=>{
 const groups=buildCapacityMarkerGroups(['EMPTY','PARTIAL','FULL','OFF_DUTY'].map(status=>marker(status,status,100,100)),8);
 assert.deepEqual(groups.map(group=>group.status).sort(),['EMPTY','FULL','PARTIAL']);
 assert.equal(new Set(groups.map(group=>JSON.stringify(group.visualOffset))).size,3);
 assert.equal(new Set(groups.map(group=>JSON.stringify(group.anchor))).size,1);
});

test('nearby counted statuses retain their true points and separated labels after converting to attached pins',async()=>{
 const {capacityClusterCallouts}=await import('../src/lib/capacity-cluster-callouts.js');
 const rows=[
  {key:'empty',status:'EMPTY',point:[156,159],spread:[-18,-20]},
  {key:'partial',status:'PARTIAL',point:[165,160],spread:[18,-20]},
  {key:'full',status:'FULL',point:[162,158],spread:[0,-28]},
  {key:'edge',status:'EMPTY',point:[51,28],spread:[0,-32]},
 ];
 const input=structuredClone(rows);
 for(const viewport of [[320,260],[1280,720]]){
  const offsets=capacityClusterCallouts(rows,viewport),centers=rows.map(r=>r.point.map((v,i)=>v+offsets.get(r.key)[i]));
  for(let i=0;i<rows.length;i++){
   assert.ok(Math.hypot(...offsets.get(rows[i].key))<=44);
   for(let j=i+1;j<rows.length;j++)assert.ok(Math.abs(centers[i][0]-centers[j][0])>=48||Math.abs(centers[i][1]-centers[j][1])>=18);
  }
 }
 assert.deepEqual(rows,input);
});
