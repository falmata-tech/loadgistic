import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCapacityMarkerGroups,
  buildFleetCapacityMarkerGroups,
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

test('truly coincident overflow opens one accurate chooser instead of overlapping counted markers',async()=>{
  const {clusterZoom}=await import('../src/lib/map-cluster-expansion.js');
  const {capacityClusterCallouts}=await import('../src/lib/capacity-cluster-callouts.js');
  for(const count of [12,120]){
    const entries=Array.from({length:count},(_,index)=>marker(`partial-${String(index).padStart(3,'0')}`,'PARTIAL',700,700));
    const groups=buildCapacityMarkerGroups(entries,15);
    assert.equal(groups.length,1);
    assert.equal(groups[0].memberIds.length,count);
    assert.deepEqual(groups[0].memberIds,entries.map(row=>row.id));
    assert.deepEqual(groups[0].anchor,{lat:entries[0].lat,lng:entries[0].lng});
    assert.deepEqual(groups[0].projectedAnchor,{x:700,y:700});
    assert.equal(clusterZoom(15,20,{points:entries.map(({x,y})=>[x,y]),viewport:[320,520],separation:88}),null);
    const offsets=capacityClusterCallouts(groups.map(g=>({key:g.key,status:g.status,point:[160,220],spread:[g.visualOffset.x,g.visualOffset.y]})),[320,520]);
    assert.equal(offsets.size,1);
    assert.deepEqual(buildCapacityMarkerGroups([...entries].reverse(),15),groups);
  }
});

test('coincident overflow does not merge statuses, nearby coordinates or caller-owned scopes',()=>{
  const entries=['EMPTY','PARTIAL','FULL'].flatMap(status=>Array.from({length:120},(_,i)=>marker(`${status}-${String(i).padStart(3,'0')}`,status,700,700)));
  const groups=buildCapacityMarkerGroups(entries,15);
  assert.equal(groups.length,3);
  for(const group of groups){
    assert.equal(group.memberIds.length,120);
    assert.ok(group.memberIds.every(id=>id.startsWith(group.status+'-')));
  }
  assert.equal(new Set(groups.map(group=>JSON.stringify(group.visualOffset))).size,3);
  assert.deepEqual(buildCapacityMarkerGroups([...entries].reverse(),15),groups);
  const owned=entries.filter(row=>row.status==='EMPTY'),partner=owned.map(row=>({...row,id:'partner-'+row.id}));
  assert.ok(buildCapacityMarkerGroups(owned,15)[0].memberIds.every(id=>!id.startsWith('partner-')));
  assert.ok(buildCapacityMarkerGroups(partner,15)[0].memberIds.every(id=>id.startsWith('partner-')));
  const fleet=buildFleetCapacityMarkerGroups([
    ...entries.filter(row=>row.status==='FULL'),
    ...owned.map(row=>({...row,id:'off-duty-'+row.id,status:'OFF_DUTY'})),
  ],15);
  assert.deepEqual(fleet.map(group=>group.status).sort(),['FULL','OFF_DUTY']);
  assert.ok(fleet.every(group=>group.memberIds.length===120));
  // Same screen point alone is insufficient: distinct authoritative coordinates
  // and merely nearby projected points retain ordinary bounded groups.
  for(const nearby of [owned.map((row,i)=>({...row,lat:row.lat+i/1e6})),owned.map((row,i)=>({...row,x:row.x+i/1e6}))]){
    const result=buildCapacityMarkerGroups(nearby,15);
    assert.ok(result.every(group=>group.memberIds.length<=MAX_CLUSTER_MEMBERS));
    assert.equal(result.reduce((sum,group)=>sum+group.memberIds.length,0),120);
  }
});

test('ordinary small groups and overflow retain every noncoincident neighbor',()=>{
  for(const count of [1,2,8]){
    const entries=Array.from({length:count},(_,i)=>marker('small-'+i,'EMPTY',700,700));
    const [group]=buildCapacityMarkerGroups(entries,15);
    assert.equal(group.memberIds.length,count);assert.equal(group.partCount,1);
  }
  const coincident=Array.from({length:120},(_,i)=>marker('city-'+i,'EMPTY',700,700));
  const nearby=[marker('nearby-a','EMPTY',701,701),marker('nearby-b','EMPTY',702,702)];
  const groups=buildCapacityMarkerGroups([...coincident,...nearby],15);
  assert.deepEqual(groups.map(group=>group.memberIds.length).sort((a,b)=>a-b),[2,120]);
  assert.equal(new Set(groups.flatMap(group=>group.memberIds)).size,122);
});

test('noncoincident overflow groups retain their stable bounded parts',()=>{
  const entries=Array.from({length:12},(_,index)=>marker(`partial-${String(index).padStart(2,'0')}`,'PARTIAL',700+index/10,700));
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
test('padded results beyond either edge do not leave half a tap target on screen',async()=>{
 const {capacityClusterCallouts}=await import('../src/lib/capacity-cluster-callouts.js');
 const rows=[
  {key:'left',point:[-37,152],spread:[32,0],diameter:50,status:'EMPTY'},
  {key:'right',point:[344,188],spread:[-32,0],diameter:48,status:'PARTIAL'}
 ];
 const offsets=capacityClusterCallouts(rows,[310,397]);
 assert.ok(-37+offsets.get('left')[0]+25<=0);
 assert.ok(344+offsets.get('right')[0]-24>=310);
});

test('a capacity cluster keeps its tap target below occupied phone controls',async()=>{
  const {capacityClusterCallouts}=await import('../src/lib/capacity-cluster-callouts.js');
  const point=[160,45],record={key:'cluster',status:'PARTIAL',point,spread:[0,0]};
  const toolbar={left:7,right:313,top:7,bottom:94};
  const [offsetX,offsetY]=capacityClusterCallouts([record],[320,400],[toolbar]).get('cluster');
  assert.ok(point[1]+offsetY-29>=toolbar.bottom);
  assert.ok(point[0]+offsetX-29>=0&&point[0]+offsetX+29<=320);
  assert.deepEqual(record.point,point);
});

test('an individual vehicle and a nearby cluster remain selectable below phone search controls',async()=>{
 const {capacityClusterCallouts}=await import('../src/lib/capacity-cluster-callouts.js');
 const rows=[
  {key:'single',status:'EMPTY',diameter:64,point:[222,60],spread:[0,0]},
  {key:'group',status:'PARTIAL',diameter:58,point:[241,78],spread:[0,0]},
 ];
 const offsets=capacityClusterCallouts(rows,[350,600],[{left:8,right:340,top:5,bottom:51}]);
 const centers=rows.map(row=>row.point.map((value,i)=>value+offsets.get(row.key)[i]));
 assert.ok(centers[0][1]-32>=51);
 assert.ok(centers[1][1]-29>=51);
 assert.ok(Math.hypot(centers[0][0]-centers[1][0],centers[0][1]-centers[1][1])>=61);
});

test('selected vehicle artwork clears the phone map key, zoom and attribution on short screens',async()=>{
 const {capacityClusterCallouts}=await import('../src/lib/capacity-cluster-callouts.js');
 const controls=[
  {left:0,top:0,right:176,bottom:56},{left:240,top:0,right:320,bottom:56},
  {left:2,top:162,right:104,bottom:213},{left:212,top:162,right:318,bottom:213},
  {left:40,top:219,right:320,bottom:244}
 ];
 for(const point of [[158,194],[164,56],[112,170],[88,110]]){
  const [dx,dy]=capacityClusterCallouts([{key:'selected',point,diameter:76,spread:[32,0]}],[320,244],controls).get('selected');
  const x=point[0]+dx,y=point[1]+dy;
  assert.ok(x>=38&&x<=282&&y>=38&&y<=206);
  for(const box of controls)assert.ok(x+38<=box.left||x-38>=box.right||y+38<=box.top||y-38>=box.bottom);
 }
});

test('selected Dispatch pins clear the planned route and leave the line tappable',async()=>{
 const {selectedVehicleCallout,selectedVehicleDiameter}=await import('../src/lib/capacity-cluster-callouts.js');
 for(const viewport of [[320,232],[620,340],[980,610]]){
  const [w,h]=viewport,x=w/2-12,y=h/2;
  const radius=selectedVehicleDiameter(viewport)/2;
  const line=[{x:0,y},{x:w,y}];
  const [dx,dy]=selectedVehicleCallout([x,y],viewport,[],[line],false);
  assert.ok(Math.abs(dy)>radius+6,'the route stays clear of the selected vehicle');
  assert.ok(Math.hypot(dx,dy)<=radius+30,'the offset stays near the actual location');
 }
});

test('selected artwork is sized to the map and avoids the controls',async()=>{
 const {selectedVehicleCallout,selectedVehicleDiameter}=await import('../src/lib/capacity-cluster-callouts.js');
 assert.ok(selectedVehicleDiameter([620,245])<selectedVehicleDiameter([620,530]));
 assert.ok(selectedVehicleDiameter([620,530])<selectedVehicleDiameter([1200,720]));
 const controls=[{left:0,right:620,top:0,bottom:58},{left:230,right:620,top:214,bottom:245}];
 const point=[300,130],frame=[620,245],radius=selectedVehicleDiameter(frame)/2;
 const [dx,dy]=selectedVehicleCallout(point,frame,controls,[],false);
 assert.ok(130+dy-radius>58&&130+dy+radius<214);
 assert.ok(Math.max(Math.abs(dx),Math.abs(dy))>radius,'the mapped center is beyond the pin face');
});

test('a desktop vehicle and its attached close button stay in bounds beside a vertical route',async()=>{
 const {selectedVehicleCallout,selectedVehicleDiameter}=await import('../src/lib/capacity-cluster-callouts.js');
 const frame=[890,600],radius=selectedVehicleDiameter(frame)/2;
 const [x,y]=[820,270];
 const [dx,dy]=selectedVehicleCallout([x,y],frame,[],[[{x:868,y:0},{x:868,y:600}]],true);
 const exit={x:x+dx+radius,y:y+dy-radius+26};
 assert.ok(exit.x+22<=frame[0]&&exit.x>=22&&exit.y>=22&&exit.y+22<=frame[1]);
 assert.ok(exit.x+22<868&&x+dx+radius<868);
});

test('the usable map frame sizes the pin, selection and group without shrinking the tap target',async()=>{
 const {clusterDiameter,vehicleMarkerDiameter,selectedVehicleDiameter}=await import('../src/lib/capacity-cluster-callouts.js');
 for(const frame of [[284,164],[314,500],[390,642],[658,205],[1366,740]]){
  for(const zoom of [4,7,10,17]){
   const size=vehicleMarkerDiameter(frame,zoom);
   assert.ok(size>=48);
   assert.ok(size<selectedVehicleDiameter(frame));
   assert.ok(clusterDiameter(frame)>=48);
   assert.ok(vehicleMarkerDiameter(frame,zoom,true)>=48);
  }
 }
 assert.ok(vehicleMarkerDiameter([660,230],9)<vehicleMarkerDiameter([660,680],9));
 assert.ok(clusterDiameter([660,230])<clusterDiameter([660,680]));
});

test('a compact overview has one count per status in a crowded cell and separates it on zoom',()=>{
  assert.ok(capacityClusterCellSize(6,true)>capacityClusterCellSize(7,true));
  assert.ok(capacityClusterCellSize(7,true)>capacityClusterCellSize(8,true));
  assert.equal(capacityClusterCellSize(8,true),capacityClusterCellSize(8));
  const left=2*capacityClusterCellSize(6,true)+4;
  const points=Array.from({length:22},(_,i)=>marker('truck-'+i,i<14?'PARTIAL':'EMPTY',left+i*2,325));
  const overview=buildCapacityMarkerGroups(points,6,true);
  assert.equal(overview.length,2);
  const partial=overview.find(group=>group.status==='PARTIAL');
  assert.equal(partial.memberIds.length,14);
  assert.equal(partial.projectedAnchor.x,left+13);
  assert.notEqual(partial.anchor.lng,points[0].lng);
  assert.deepEqual(overview,buildCapacityMarkerGroups([...points].reverse(),6,true));
  const city=buildCapacityMarkerGroups(points.map(p=>({...p,x:p.x*4,y:p.y*4})),8,true);
  assert.ok(city.length>overview.length);
  assert.ok(city.every(group=>group.memberIds.length<=MAX_CLUSTER_MEMBERS));
  const identifiers=groups=>groups.flatMap(({memberIds})=>memberIds).sort();
  assert.deepEqual(identifiers(city),points.map(p=>p.id).sort());
  assert.deepEqual(identifiers(overview),identifiers(city));
  const fleet=buildFleetCapacityMarkerGroups([...points,marker('parked','OFF_DUTY',left+3,325)],6,true);
  assert.deepEqual(fleet.find(group=>group.status==='OFF_DUTY').memberIds,['parked']);
});
