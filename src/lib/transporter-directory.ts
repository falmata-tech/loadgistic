import {canonicalVehicleNumber} from './vehicle-number.js';

export type Point=[number,number];
export type DirectoryTruck={id:string;name:string;number:string;configuration:string;ownership:boolean;licence:boolean;permission:boolean;routes:{label:string;point:Point}[][]};
export type DirectoryProvider={handle:string;name:string;example?:boolean;history:{brokers:number;deliveries:number};company:boolean;totalTrucks?:number;city:string|null;base:Point|null;trucks:DirectoryTruck[]};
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
export function directoryFleet(provider:DirectoryProvider){
 return provider.company||(provider.totalTrucks??provider.trucks.length)>1;
}

export function directorySelectedTruck(provider:DirectoryProvider|undefined,id:string){
 if(!provider)return undefined;
 if(id)return provider.trucks.find(truck=>truck.id===id);
 return directoryFleet(provider)?undefined:provider.trucks[0];
}

export function directoryMarkerLabel(marker:DirectoryMarker){
 if(!marker.truck)return marker.provider.name+' · @'+marker.provider.handle;
 return [marker.provider.name,'@'+marker.provider.handle,marker.truck.name,marker.truck.number].filter(Boolean).join(' · ');
}

export function directoryResultDetail(provider:DirectoryProvider,role:string,truck=directorySelectedTruck(provider,'')){
 return ['@'+provider.handle,truck?.number,role].filter(Boolean).join(' · ');
}

export function directoryGroupKind(group:Pick<DirectoryMarker,'company'>[]){
 return group[0]?.company?'company':'truck';
}

export function directoryGroupLabel(group:DirectoryMarker[],insideFleet:boolean){
 const area=directoryAreaGroup(group);
 if(insideFleet)return area?'Vehicles in this area':'Fleet vehicles';
 if(directoryGroupKind(group)==='company')return area?'Fleet operators in this area':'Fleet operators';
 return area?'Independent drivers in this area':'Independent drivers';
}

export function directoryMarkers(providers:DirectoryProvider[],fleet?:DirectoryProvider,selectedTruck?:DirectoryTruck){
 const items:DirectoryMarker[]=[];
 if(fleet){
  if(!fleet.trucks.length&&fleet.base)items.push({key:fleet.handle,name:fleet.name,point:fleet.base,company:directoryFleet(fleet),provider:fleet});
  for(const truck of selectedTruck?fleet.trucks.filter(vehicle=>vehicle.id===selectedTruck.id):fleet.trucks){
   const point=corridorMidpoint(truck.routes[0])||fleet.base;
   if(point)items.push({key:truck.id,name:truck.name,point,company:false,provider:fleet,truck});
  }
 }else for(const provider of providers){
  const single=directorySelectedTruck(provider,'');
  const point=corridorMidpoint(single?.routes[0])||provider.base;
  if(point)items.push({key:provider.handle,name:provider.name,point,company:directoryFleet(provider),provider,truck:single});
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
  const key=(item.company?'company:':'truck:')+item.point.join(',');
  const group=groups.get(key);
  if(group)group.push(item);else groups.set(key,[item]);
 }
 return [...groups.values()];
}

export function directoryMatches(provider:DirectoryProvider,query:string){
 const value=canonicalVehicleNumber(query.trim().replace(/^@/,'')).toLowerCase();
 return !value||[provider.name,provider.handle,provider.city,...provider.trucks.flatMap(truck=>[truck.name,canonicalVehicleNumber(truck.number),truck.configuration,...truck.routes.flat().map(stop=>stop.label)])].some(field=>field?.toLowerCase().includes(value));
}
export function directoryFacts(truck:DirectoryTruck){
 return [truck.ownership?'Verified ownership':'',truck.permission?'Verified permission to operate':'',truck.licence?'Verified operating licence':''].filter(Boolean);
}

export const directoryFilterLabels={operator:'Transporter type',base:'Base city or town',equipment:'Vehicle configuration',from:'Preferred corridor city',to:'Other corridor city',proof:'Reviewed documents'} as const;
export type DirectoryFilterKey=keyof typeof directoryFilterLabels;
export type DirectoryFilters=Record<DirectoryFilterKey,string>;
export const emptyDirectoryFilters:DirectoryFilters={operator:'',base:'',equipment:'',from:'',to:'',proof:''};
export function directoryOptions(rows:DirectoryProvider[],key:DirectoryFilterKey,filters:DirectoryFilters){
 if(key==='operator')return ['Fleet operator','Independent driver'];
 if(key==='proof')return ['Verified ownership','Verified permission to operate','Verified operating licence'];
 const values=new Set<string>();
 for(const p of rows){
  if(key==='base'&&p.city)values.add(p.city);
  for(const v of p.trucks){
   if(key==='equipment'&&v.configuration)values.add(v.configuration);
   if(key==='from'||key==='to')for(const route of v.routes){
    if(key==='to'&&filters.from&&!route.some(s=>s.label===filters.from))continue;
    for(const stop of route)if(stop.label&&(key!=='to'||stop.label!==filters.from))values.add(stop.label);
   }
  }
 }
 return [...values].sort((a,b)=>a.localeCompare(b));
}
export function filterDirectory(rows:DirectoryProvider[],filters:DirectoryFilters,query:string){
 return rows.flatMap(p=>{
  if(!directoryMatches(p,query)||filters.base&&p.city!==filters.base||
    filters.operator&&(directoryFleet(p)?'Fleet operator':'Independent driver')!==filters.operator)return [];
  if(!filters.equipment&&!filters.proof&&!filters.from&&!filters.to)return [p];
  const trucks=p.trucks.filter(v=>(!filters.equipment||v.configuration===filters.equipment)&&(!filters.proof||directoryFacts(v).includes(filters.proof))&&
   ((!filters.from&&!filters.to)||v.routes.some(route=>(!filters.from||route.some(s=>s.label===filters.from))&&(!filters.to||route.some(s=>s.label===filters.to)))));
  return trucks.length?[{...p,trucks,totalTrucks:p.totalTrucks??p.trucks.length}]:[];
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

export function directoryVehicleRows(trucks:DirectoryTruck[]){
 return [...trucks].sort((a,b)=>Number(b.routes.length>0)-Number(a.routes.length>0)||directoryFacts(b).length-directoryFacts(a).length);
}
