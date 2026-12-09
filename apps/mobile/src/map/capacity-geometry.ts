import {routeBadgePoint} from '../../../../src/lib/capacity-route-style.js';
import { offsetSignalPath,signalLaneZoom,signalLaneLimit } from '../../../../src/lib/map-signal-offset.js';
import {preferredCoverageAnchor} from '../../../../src/lib/transporter-directory.ts';
import type { CapacitySignal, SignalPoint } from '../api/public-capacity.ts';
export type LngLat=[number,number];
export function project([longitude,latitude]:LngLat,zoom:number) {
 const scale=512*2**zoom,lat=Math.max(-85.05112878,Math.min(85.05112878,latitude))*Math.PI/180;
 return {x:(longitude+180)/360*scale,y:(1-Math.log(Math.tan(lat)+1/Math.cos(lat))/Math.PI)/2*scale};
}
export function unproject({x,y}:{x:number;y:number},zoom:number):LngLat {const scale=512*2**zoom;return[x/scale*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y/scale)))*180/Math.PI];}
const coordinates=(points:SignalPoint[]):LngLat[]=>points.map(p=>[p.longitude,p.latitude]);
const close=(points:LngLat[])=>points.length?[...points,points[0]]:points;
export function markerLocation(item:CapacitySignal):LngLat|null {
 if(item.matchedPreferred){const coverage=item.regular[0];return coverage?preferredCoverageAnchor(coverage.geometry,coordinates(coverage.points)):null;}
 if(item.currentVisible&&item.latitude!==null&&item.longitude!==null)return[item.longitude,item.latitude];
 if(item.currentVisible&&item.geometry==='ROUTE'&&item.currentPoints.length>=2){
  const points=coordinates(item.currentPoints),lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
  let half=lengths.reduce((a,b)=>a+b,0)/2;for(let i=0;i<lengths.length;i++){if(half<=lengths[i]){const t=lengths[i]?half/lengths[i]:0;return[points[i][0]+(points[i+1][0]-points[i][0])*t,points[i][1]+(points[i+1][1]-points[i][1])*t];}half-=lengths[i];}
 }
 return null;
}
export function locationRing(item:CapacitySignal):LngLat[] {
 if(!item.currentVisible||item.latitude===null||item.longitude===null)return[];
 const angular=Math.min(1000,item.precisionKm)/6371,lat=item.latitude*Math.PI/180,lng=item.longitude*Math.PI/180;
 const points=Array.from({length:72},(_,i):LngLat=>{const bearing=i/72*2*Math.PI,y=Math.asin(Math.sin(lat)*Math.cos(angular)+Math.cos(lat)*Math.sin(angular)*Math.cos(bearing));const x=lng+Math.atan2(Math.sin(bearing)*Math.sin(angular)*Math.cos(lat),Math.cos(angular)-Math.sin(lat)*Math.sin(y));return[x*180/Math.PI,y*180/Math.PI];});
 return close(points);
}
type CapacityPath={key:string;kind:'location'|'current'|'leg'|'regular';routeIndex?:number;points:LngLat[]};
type SignalLane={kind:'current'|'leg'|'regular';routeIndex?:number;points:LngLat[];closed?:boolean};
export function displaySignalLanes<Lane extends SignalLane>(lanes:Lane[],zoom:number):Lane[] {
 // Pixel separation at world zoom can shift a signal hundreds of kilometres.
 // Keep ordinary lane spacing where feasible; cap actual corners under 1km.
 const laneZoom=signalLaneZoom(zoom),limit=signalLaneLimit(laneZoom);
 const references:ReturnType<typeof project>[][]=[];
 return lanes.map(lane=>{
  const {kind,routeIndex=0,points,closed=false}=lane;
  const offset=kind==='current'?-6:kind==='leg'&&routeIndex%2?-18:closed?12:6;
  const pixels=offsetSignalPath(points.map(point=>project(point,laneZoom)),offset,closed,references,limit);
  references.push(pixels);
  return {...lane,points:pixels.map(point=>unproject(point,laneZoom))};
 });
}
export function signalPaths(item:CapacitySignal,zoom:number):CapacityPath[] {
 const paths:CapacityPath[]=[],ring=locationRing(item);
 if(ring.length)paths.push({key:'location',kind:'location',points:ring});
 const lanes:(SignalLane&{key:string})[]=[];
 if(item.currentVisible&&item.geometry==='ROUTE'&&item.currentPoints.length>=2){
  const points=coordinates(item.currentPoints);
  lanes.push({key:'current:'+(item.currentRouteId||JSON.stringify(points)),kind:'current',points});
 }
 for(const [routeIndex,leg] of (item.plannedLegs||[]).entries()){
  if(!item.currentVisible||leg.points.length<2)continue;
  const points=coordinates(leg.points);
  lanes.push({key:'leg:'+(leg.routeId||JSON.stringify([leg.starts,leg.ends,points])),kind:'leg',routeIndex,points});
 }
 for(const [routeIndex,regular] of item.regular.entries()){const closed=regular.geometry==='RADIUS',points=coordinates(regular.points);if(points.length<(closed?3:2))continue;
  lanes.push({key:'regular:'+regular.geometry+':'+JSON.stringify(points),kind:'regular',routeIndex,points:closed?close(points):points,closed});
 }
 return [...paths,...displaySignalLanes(lanes,zoom)];
}
export function plannedRouteBadge(points:LngLat[],index:number,zoom:number):LngLat|null {
 const point=routeBadgePoint(points.map(p=>{const {x,y}=project(p,zoom);return [x,y];}),index);
 return point?unproject({x:point[0],y:point[1]},zoom):null;
}
export function signalBounds(items:CapacitySignal[]):[number,number,number,number]|null {
 const points=items.flatMap(item=>[...(markerLocation(item)?[markerLocation(item)!]:[]),...(item.currentVisible&&item.geometry==='ROUTE'?coordinates(item.currentPoints):[]),...(item.currentVisible?item.plannedLegs||[]:[]).flatMap(leg=>coordinates(leg.points)),...item.regular.flatMap(row=>coordinates(row.points)),...locationRing(item)]);
 if(!points.length)return null;
 let west=Infinity,south=Infinity,east=-Infinity,north=-Infinity;
 for(const [lng,lat]of points){west=Math.min(west,lng);south=Math.min(south,lat);east=Math.max(east,lng);north=Math.max(north,lat);}
 return[west-.005,south-.005,east+.005,north+.005];
}
/** Display-only offsets for coincident points after native clustering expands. */
export function separateMarkers(points:{id:string;coordinate:LngLat}[],zoom:number,spacing=54):Record<string,[number,number]> {
 const groups:{x:number;y:number;members:string[]}[]=[];
 for(const row of [...points].sort((a,b)=>a.id.localeCompare(b.id))){const p=project(row.coordinate,zoom);const group=groups.find(g=>Math.hypot(g.x-p.x,g.y-p.y)<spacing);if(group)group.members.push(row.id);else groups.push({...p,members:[row.id]});}
 const result:Record<string,[number,number]>={};
 for(const group of groups)group.members.forEach((id,i)=>{if(group.members.length===1){result[id]=[0,0];return;}const radius=Math.max(48,(spacing+4)/(2*Math.sin(Math.PI/group.members.length))),angle=i/group.members.length*Math.PI*2;result[id]=[Math.cos(angle)*radius,Math.sin(angle)*radius];});
 return result;
}
