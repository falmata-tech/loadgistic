import {canonicalVehicleNumber} from './vehicle-number.js';
import {serviceAreaContainsPoint} from './route-matching.js';

export type Point=[number,number];
export type DirectoryStop={label:string;point:Point};
export type DirectoryTruck={id:string;name:string;number:string;configuration:string;ownership:boolean;licence:boolean;permission:boolean;routes:DirectoryStop[][];areas?:DirectoryStop[][]};
export type DirectoryProvider={providerDocuments?:string[];serviceRoutes?:DirectoryStop[][];handle:string;name:string;example?:boolean;hasPublicProfile?:boolean;history:{brokers:number;deliveries:number};company:boolean;totalTrucks?:number;city:string|null;base:Point|null;trucks:DirectoryTruck[]};
export type DirectoryPage={items:DirectoryProvider[];next:string|null};
export type DirectoryMarker={key:string;name:string;point:Point;company:boolean;provider:DirectoryProvider;truck?:DirectoryTruck};

export async function readDirectory(handle:string,read:(path:string)=>Promise<DirectoryPage>){
 const items:DirectoryProvider[]=[];
 let after='';
 do{
  const query=new URLSearchParams();
  if(handle)query.set('handle',handle);
  if(after)query.set('after',after);
  const page=await read('/api/public/transporter-directory?'+query);
  items.push(...page.items);
  if(!page.next)return items;
  if(page.next<=after)throw Error('Invalid directory cursor');
  after=page.next;
 }while(true);
}

// Half of the length of the displayed city-to-city polyline. Interpolate in the
// map projection so the pin stays on the drawn segment at high latitudes too.
export function corridorMidpoint(route?:{point:Point}[]):Point|null{
 if(!route||route.length<2)return null;
 const radians=Math.PI/180;
 const points=route.map(({point:[lng,lat]})=>[lng,Math.asinh(Math.tan(Math.max(-85.0511,Math.min(85.0511,lat))*radians))/radians]);
 const lengths=points.slice(1).map(([x,y],i)=>Math.hypot(x-points[i][0],y-points[i][1]));
 let remaining=lengths.reduce((sum,length)=>sum+length,0)/2;
 for(let i=0;i<lengths.length;i++){
  if(remaining<=lengths[i]){
   const t=lengths[i]?remaining/lengths[i]:0;
   const [x,y]=points[i],[endX,endY]=points[i+1];
   return [x+t*(endX-x),Math.atan(Math.sinh((y+t*(endY-y))*radians))/radians];
  }
  remaining-=lengths[i];
 }
 return null;
}

export function preferredCoverageAnchor(geometry:'ROUTE'|'RADIUS',points:Point[]):Point|null{
 if(geometry==='ROUTE')return corridorMidpoint(points.map(point=>({point})));
 if(points.length<3)return null;
 const first=points[0],last=points.at(-1)!;
 const boundary=first[0]===last[0]&&first[1]===last[1]?points.slice(0,-1):points;
 if(boundary.length<3)return null;
 const [lng,lat]=boundary.reduce<Point>((sum,point)=>[sum[0]+point[0],sum[1]+point[1]],[0,0]);
 return [lng/boundary.length,lat/boundary.length];
}
export function directoryFleet(provider:DirectoryProvider){
 return provider.company||(provider.totalTrucks??provider.trucks.length)>1;
}

export function directorySelectedTruck(provider:DirectoryProvider|undefined,id:string){
 if(!provider)return undefined;
 if(id)return provider.trucks.find(truck=>truck.id===id);
 return directoryFleet(provider)?undefined:provider.trucks[0];
}

export function directoryMarkerLabel(marker:DirectoryMarker){
 if(!marker.truck)return marker.provider.name==='@'+marker.provider.handle?marker.provider.name:marker.provider.name+' · @'+marker.provider.handle;
 return [marker.provider.name,'@'+marker.provider.handle,marker.truck.name,marker.truck.number].filter(Boolean).join(' · ');
}

export function directoryResultDetail(provider:DirectoryProvider,role:string,truck=directorySelectedTruck(provider,'')){
 return [provider.name==='@'+provider.handle?'':'@'+provider.handle,truck?.number,role].filter(Boolean).join(' · ');
}

export function directoryGroupKind(group:Pick<DirectoryMarker,'company'|'truck'>[]){
 return group[0]?.company?'company':group[0]?.truck?'truck':'driver';
}

export function directoryGroupLabel(group:DirectoryMarker[],insideFleet:boolean){
 const area=directoryAreaGroup(group);
 if(directoryGroupKind(group)==='company')return area?'Fleet operators in this area':'Fleet operators';
 if(insideFleet&&directoryGroupKind(group)==='truck')return area?'Vehicles in this area':'Fleet vehicles';
 return area?'Independent drivers in this area':'Independent drivers';
}

export function directoryMarkers(providers:DirectoryProvider[],selectedProvider?:DirectoryProvider,selectedTruck?:DirectoryTruck){
 const items:DirectoryMarker[]=[];
 for(const provider of selectedProvider?[selectedProvider]:providers){
  const company=directoryFleet(provider);
  const point=company?provider.base:provider.base||corridorMidpoint(provider.serviceRoutes?.[0]||provider.trucks[0]?.routes[0]);
  if(point)items.push({key:provider.handle,name:provider.name,point,company,provider});
  if(selectedProvider)for(const truck of selectedTruck?provider.trucks.filter(vehicle=>vehicle.id===selectedTruck.id):provider.trucks){
   const point=corridorMidpoint(truck.routes[0])||provider.base;
   if(point)items.push({key:truck.id,name:truck.name,point,company:false,provider,truck});
  }
 }
 return items;
}

export function directoryAreaGroup(markers:DirectoryMarker[]){
 const point=markers[0]?.point;
 return Boolean(point&&markers.some(m=>m.point[0]!==point[0]||m.point[1]!==point[1]));
}

export function directoryGroups(markers:DirectoryMarker[]){
 const groups=new Map<string,DirectoryMarker[]>();
 for(const item of markers){
  const key=directoryGroupKind([item])+':'+item.point.join(',');
  const group=groups.get(key);
  if(group)group.push(item);else groups.set(key,[item]);
 }
 return [...groups.values()];
}

export function directoryMatches(provider:DirectoryProvider,query:string){
 const value=canonicalVehicleNumber(query.trim().replace(/^@/,'')).toLowerCase();
 return !value||[provider.name,provider.handle,provider.city,...(provider.serviceRoutes||[]).flat().map(stop=>stop.label),...provider.trucks.flatMap(truck=>[truck.name,canonicalVehicleNumber(truck.number),truck.configuration,...[...truck.routes,...(truck.areas||[])].flat().map(stop=>stop.label)])].some(field=>field?.toLowerCase().includes(value));
}
export function directoryFacts(truck:DirectoryTruck){
 return [truck.ownership?'Verified ownership':'',truck.permission?'Verified permission to operate':'',truck.licence?'Verified operating licence':''].filter(Boolean);
}

export const directoryFilterLabels={
 operator:'Transporter type',base:'Base city or town',accountProof:'Reviewed provider documents',fleetSize:'Listed fleet size',
 from:'From',to:'To',equipment:'Vehicle types offered',
 brokers:'Connected brokers',deliveries:'Deliveries completed on Loadgistic'
} as const;
export type DirectoryFilterKey=keyof typeof directoryFilterLabels;
export type DirectoryFilters=Record<DirectoryFilterKey,string>;
export const emptyDirectoryFilters:DirectoryFilters={operator:'',base:'',accountProof:'',fleetSize:'',from:'',to:'',equipment:'',brokers:'',deliveries:''};
export const directoryFilterGroups:{label:string;keys:DirectoryFilterKey[]}[]=[
 {label:'Transporter',keys:['operator','base','accountProof','fleetSize']},
 {label:'Service coverage',keys:['from','to']},
 {label:'Work on Loadgistic',keys:['brokers','deliveries']}
];
const documentNames:Record<string,string>={IDENTITY:'National ID',DRIVER_IDENTITY:'Driving licence',BUSINESS_LICENSE:'Business license',BUSINESS_ADDRESS:'Business address'};
const fleetSizes:Record<string,[number,number]>={'0':[0,0],'1':[1,1],'2–5':[2,5],'6–20':[6,20],'21+':[21,Infinity]};
const minimums:Record<string,number>={'1+':1,'5+':5,'10+':10,'25+':25};
export function directoryProviderKind(p:DirectoryProvider){
 return p.company?'Fleet operator':'Independent driver';
}
export function directoryProviderDocuments(p:DirectoryProvider){return (p.providerDocuments||[]).map(key=>documentNames[key]).filter(Boolean);}
function containsService(route:DirectoryStop[],from:string,to:string){
 return (!from||route.some(stop=>stop.label===from))&&(!to||route.some(stop=>stop.label===to));
}
function publishedPlaces(providers:DirectoryProvider[]){
 const places=new Map<string,Point|null>();
 function add({label,point}:DirectoryStop){
  const saved=places.get(label);
  if(saved===undefined)places.set(label,point);
  else if(saved&&(saved[0]!==point[0]||saved[1]!==point[1]))places.set(label,null);
 }
 for(const provider of providers){
  if(provider.city&&provider.base)add({label:provider.city,point:provider.base});
  for(const route of provider.serviceRoutes||[])route.forEach(add);
  for(const truck of provider.trucks){truck.routes.forEach(route=>route.forEach(add));truck.areas?.forEach(area=>area.forEach(add));}
 }
 return places;
}
const geographicPoint=([lng,lat]:Point)=>({lng,lat});
function areaCovers(area:DirectoryStop[],places:Map<string,Point|null>,from:string,to=''){
 const boundary=area.map(stop=>geographicPoint(stop.point));
 return [from,to].every(label=>{
  if(!label)return true;
  const point=area.find(stop=>stop.label===label)?.point||places.get(label);
  return Boolean(point&&serviceAreaContainsPoint(geographicPoint(point),boundary));
 });
}
export function directoryOptions(rows:DirectoryProvider[],key:DirectoryFilterKey,filters:DirectoryFilters){
 if(key==='operator')return ['Fleet operator','Independent driver'];
 if(key==='accountProof')return Object.values(documentNames);
 if(key==='fleetSize')return Object.keys(fleetSizes);
 if(key==='brokers'||key==='deliveries')return Object.keys(minimums);
 const values=new Set<string>();
 const coverage=key==='from'||key==='to',from=key==='to'?filters.from:'';
 const places=coverage?publishedPlaces(rows):new Map<string,Point|null>();
 for(const p of rows){
  if(key==='base'&&p.city)values.add(p.city);
  if(key==='equipment')for(const v of p.trucks){if(v.configuration)values.add(v.configuration);}
  if(coverage){
   const routes=[...(p.serviceRoutes||[]),...p.trucks.flatMap(v=>v.routes)];
   for(const route of routes){
    if(from&&!containsService(route,from,''))continue;
    for(const stop of route)if(stop.label&&stop.label!==from)values.add(stop.label);
   }
   for(const area of p.trucks.flatMap(v=>v.areas||[]))if(areaCovers(area,places,from)){
    for(const label of places.keys())if(label&&label!==from&&areaCovers(area,places,label))values.add(label);
   }
  }
 }
 return [...values].sort((a,b)=>a.localeCompare(b));
}
export function filterDirectory(rows:DirectoryProvider[],filters:DirectoryFilters,query:string){
 const hasCoverage=Boolean(filters.from||filters.to);
 const places=hasCoverage?publishedPlaces(rows):new Map<string,Point|null>();
 return rows.flatMap(p=>{
  if(!directoryMatches(p,query)||filters.base&&p.city!==filters.base)return [];
  if(filters.operator&&directoryProviderKind(p)!==filters.operator)return [];
  if(filters.accountProof&&!directoryProviderDocuments(p).includes(filters.accountProof))return [];
  const total=p.totalTrucks??p.trucks.length;
  const range=fleetSizes[filters.fleetSize];
  if(filters.fleetSize&&(p.hasPublicProfile===false||!range||total<range[0]||total>range[1]))return [];
  for(const key of ['brokers','deliveries'] as const){
   if(filters[key]&&(!minimums[filters[key]]||(p.history?.[key]??0)<minimums[filters[key]]))return [];
  }
  const accountServes=hasCoverage&&Boolean(p.serviceRoutes?.some(route=>containsService(route,filters.from,filters.to)));
  if(!filters.equipment&&(!hasCoverage||accountServes))return [p];
  const trucks=p.trucks.filter(v=>(!filters.equipment||v.configuration===filters.equipment)&&
   (!hasCoverage||accountServes||v.routes.some(route=>containsService(route,filters.from,filters.to))||v.areas?.some(area=>areaCovers(area,places,filters.from,filters.to))));
  return trucks.length?[{...p,trucks,totalTrucks:total}]:[];
 });
}

// Keep both sides of an international corridor distinct. City-only labels are
// sufficient when all public stops share one country and remain unambiguous.
export function directoryCorridorLabels(route:DirectoryTruck['routes'][number]){
 const labels=route.map(stop=>stop.label);
 const names=labels.map(label=>label.split(',').map(piece=>piece.trim()));
 const country=names[0]?.at(-1);
 const cities=names.map(parts=>parts.slice(0,-1).join(', '));
 return country&&names.every(parts=>parts.length>1&&parts.at(-1)===country)&&new Set(cities).size===new Set(labels).size?cities:labels;
}

export function directoryPreferredCoverage(provider:DirectoryProvider,truck?:DirectoryTruck){
 const vehicle=truck||(!directoryFleet(provider)?provider.trucks[0]:undefined);
 return {routes:truck?truck.routes:provider.serviceRoutes?.length?provider.serviceRoutes:vehicle?.routes||[],areas:vehicle?.areas||[]};
}

export function directoryVehicleRows(trucks:DirectoryTruck[]){
 const covered=(vehicle:DirectoryTruck)=>Number(Boolean(vehicle.routes.length||vehicle.areas?.length));
 return [...trucks].sort((a,b)=>covered(b)-covered(a)||directoryFacts(b).length-directoryFacts(a).length);
}
