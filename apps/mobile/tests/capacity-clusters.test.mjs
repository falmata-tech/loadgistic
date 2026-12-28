import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityMapData,sameCapacityProjection,renderedCapacityPoints,capacityMarkerOffsets,capacityClusterVehicles} from '../src/map/capacity-clusters.ts';
import {project,unproject} from '../src/map/capacity-geometry.ts';
import {markerCallout} from '../../../src/lib/map-marker-callout.js';
import {parseCapacityPage} from '../src/api/public-capacity.ts';
import {focusedMarkers} from '../src/map/focused-markers.ts';
const row=(id,status,full,shared)=>({id,status,assigned_driver_first_name:'Driver',location_source:'GPS',location_lat:9,location_lng:38,accepts_full_load:full,accepts_partial_load:shared});
test('a refresh keeps an expanded group only for the same visible pins in source order',()=>{
 const [one,two]=parseCapacityPage({hasMore:false,items:[row('one','EMPTY'),row('two','EMPTY')]}).items;
 const before=capacityMapData([one,two]);
 const same=items=>sameCapacityProjection(before,capacityMapData(items));
 assert.equal(same([{...one,capacityAge:'Updated today'},two]),true);
 for(const changed of [[two],[two,one],[{...one,latitude:8},two],[{...one,status:'PARTIAL'},two],[{...one,id:'three'},two]])assert.equal(same(changed),false);
});
test('an edge cluster and a neighbouring truck are separated after the controls clamp them',()=>{
 const points=[
  {key:'cluster:EMPTY:1',coordinate:[38,9],cluster:1,count:4,itemId:''},
  {key:'truck:z',coordinate:[38,9],cluster:null,count:1,itemId:'z'},
 ];
 for(const anchors of [[[18,90],[19,95]],[[287,103],[290,103]],[[124,55],[118,55]],[[150,326],[154,325]]]){
  const offsets=capacityMarkerOffsets(points,8,{size:[306,382],top:64,bottom:30,anchors});
  const [a,b]=points.map(({key},i)=>[anchors[i][0]+offsets[key][0],anchors[i][1]+offsets[key][1]]);
  for(const [x,y] of [a,b])assert.ok(x>=30&&x<=276&&y>=94&&y<=322);
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>=58,JSON.stringify({anchors,a,b}));
 }
});
test('clusters sharing a narrow edge can use another row below the toolbar',()=>{
 for(const anchors of [[[137,32],[139,32],[140,35],[142,45]],[[19,90],[47,84],[47,100]]]){
  const points=anchors.map((_,i)=>({key:String(i),cluster:1,coordinate:[38,9]}));
  const offsets=capacityMarkerOffsets(points,7,{anchors,size:[306,382],top:64,bottom:30});
  const centers=anchors.map(([x,y],i)=>[x+offsets[i][0],y+offsets[i][1]]);
  for(const [i,[x,y]] of centers.entries()){
   assert.ok(x>=30&&x<=276&&y>=94&&y<=322);
   for(const [u,v] of centers.slice(i+1))assert.ok(Math.hypot(x-u,y-v)>=58);
  }
 }
});
test('an adjacent status cluster and a vehicle never point their faces into each other',()=>{
 const zoom=7,origin=project([38,9],zoom);
 const pair=[
  {key:'cluster:EMPTY:1',coordinate:[38,9],cluster:1,count:4,itemId:''},
  {key:'truck:z',coordinate:unproject({...origin,x:origin.x+82},zoom),cluster:null,count:1,itemId:'z'},
 ];
 const before=structuredClone(pair),offsets=capacityMarkerOffsets(pair,zoom);
 assert.deepEqual(pair,before);
 assert.deepEqual(offsets,capacityMarkerOffsets(pair.toReversed(),zoom));
 const centers=pair.map(({key,coordinate,cluster})=>{
  const {x,y}=project(coordinate,zoom);
  const size=cluster===null?54:58;
  const {offset:[dx,dy]}=markerCallout({size:[size,size],spread:offsets[key]});
  return [x+dx,y+dy];
 });
 assert.ok(Math.hypot(centers[0][0]-centers[1][0],centers[0][1]-centers[1][1])>=66);
 const far={...pair[1],coordinate:unproject({...origin,x:origin.x+300},zoom)};
 assert.deepEqual(Object.values(capacityMarkerOffsets([pair[0],far],zoom)),[[0,0],[0,0]]);
});
test('overlapping Empty and Partial trucks are partitioned before clustering with honest accepted-load flags',()=>{
 const items=parseCapacityPage({hasMore:false,items:[row('full','EMPTY',true,false),row('shared','EMPTY',false,true),row('either','EMPTY',true,true),row('partial','PARTIAL',false,true),row('unknown','EMPTY'),row('off','OFF_DUTY',true,true)]}).items;
 assert.deepEqual(items.map(item=>item.acceptedLoads),['FTL','PTL','BOTH','PTL',null]);
 const groups=capacityMapData(items);
 assert.equal(groups.EMPTY.features.length,4);assert.equal(groups.PARTIAL.features.length,1);
 for(const status of ['EMPTY','PARTIAL'])assert.ok(groups[status].features.every(feature=>feature.properties.status===status));
 const hidden=parseCapacityPage({hasMore:false,items:[{...row('private','EMPTY',true,true),current_signal_geometry_visible:false}]}).items;
 assert.equal(capacityMapData(hidden).EMPTY.features.length,0);
});
test('source-local cluster IDs do not overwrite opposite-status counts or touch targets',()=>{
 const feature={type:'Feature',properties:{cluster:true,cluster_id:7,point_count:3},geometry:{type:'Point',coordinates:[38,9]}};
 const empty=renderedCapacityPoints([feature,feature],'EMPTY'),partial=renderedCapacityPoints([{...feature,properties:{...feature.properties,point_count:5}}],'PARTIAL');
 const visible=[...empty,...partial];assert.equal(visible.length,2);assert.notEqual(empty[0].key,partial[0].key);
 assert.deepEqual(visible.map(point=>[point.status,point.count]),[['EMPTY',3],['PARTIAL',5]]);
 const offsets=capacityMarkerOffsets(visible,8);assert.ok(Math.hypot(...offsets[empty[0].key].map((n,i)=>n-offsets[partial[0].key][i]))>=96);
 assert.deepEqual(offsets,capacityMarkerOffsets(visible.toReversed(),8));assert.deepEqual(feature.geometry.coordinates,[38,9]);
 assert.equal(focusedMarkers(visible,'selected',[38,9]).length,1);assert.equal(focusedMarkers(visible,'selected',[38,9])[0].cluster,null);
 assert.deepEqual(focusedMarkers(visible,undefined,null),visible);
});
test('malformed rendered features cannot fabricate counts, IDs or locations',()=>{
 const cluster={type:'Feature',properties:{cluster:true,cluster_id:0,point_count:2},geometry:{type:'Point',coordinates:[0,0]}};
 assert.equal(renderedCapacityPoints([cluster],'EMPTY')[0].cluster,0);
 for(const bad of [{...cluster,properties:{cluster:true,cluster_id:-1,point_count:2}},{...cluster,properties:{cluster:true,cluster_id:1,point_count:NaN}},{...cluster,geometry:{type:'Point',coordinates:[NaN,0]}},{...cluster,geometry:{type:'Point',coordinates:[181,0]}}])assert.deepEqual(renderedCapacityPoints([bad],'EMPTY'),[]);
});

test('a full private truck has its own marker source even when the colocated trucks have room',()=>{
 const items=parseCapacityPage({hasMore:false,items:['EMPTY','PARTIAL','FULL','OFF_DUTY'].map(status=>row(status,status,true,true))},true).items;
 const data=capacityMapData(items);
 for(const status of ['EMPTY','PARTIAL','FULL'])assert.deepEqual(data[status].features.map(feature=>feature.properties.id),[status]);
 assert.deepEqual(items.map(item=>item.status),['EMPTY','PARTIAL','FULL']);
});

test('co-located capacity leaves open as distinct vehicles with their source and original coordinate',()=>{
 const items=parseCapacityPage({hasMore:false,items:[row('vehicle-b','EMPTY',true,true),row('vehicle-a','PARTIAL',false,true)]}).items;
 items[1].matchedPreferred=true;
 items[1].regular=[{geometry:'ROUTE',points:[{longitude:37,latitude:9},{longitude:39,latitude:9}]}];
 const data=capacityMapData(items),leaves=data.EMPTY.features;
 const cluster=renderedCapacityPoints([{type:'Feature',properties:{cluster:true,cluster_id:2,point_count:2},geometry:{type:'Point',coordinates:[38,9]}}],'EMPTY')[0];
 const resolved=capacityClusterVehicles(leaves,cluster,items,new Set());
 assert.deepEqual(resolved.map(({point})=>[point.key,point.coordinate,point.status]),[['truck:vehicle-a',[38,9],'EMPTY'],['truck:vehicle-b',[38,9],'EMPTY']]);
 assert.throws(()=>capacityClusterVehicles(leaves,cluster,items,new Set(['vehicle-b'])),/Cluster changed/);
 assert.throws(()=>capacityClusterVehicles(leaves,cluster,items.slice(0,1),new Set()),/Cluster changed/);
 assert.throws(()=>capacityClusterVehicles([leaves[0],leaves[0]],cluster,items,new Set()),/Cluster changed/);
 assert.throws(()=>capacityClusterVehicles([{...leaves[0],geometry:{type:'Point',coordinates:[38.01,9]}},leaves[1]],cluster,items,new Set()),/Cluster changed/);
});
