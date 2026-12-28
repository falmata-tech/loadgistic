import {logisticsCriteria,type LogisticsCriteria,type LogisticsOffering,type LogisticsPlace} from './logistics-public-profile/contract.ts';

export const logisticsDirectoryPath = '/for-transporters/logistics-providers';
export const logisticsDirectoryHandle = /^[a-z0-9][a-z0-9_-]{2,59}$/;
export const criteriaKeys = ['services','vehicles','area','from','to','areaName','fromName','toName'] as const;
type Params=Record<string,string|string[]|undefined>;
type Listing={query?:string;after?:string;examples?:string;selection?:LogisticsOffering;previewRole?:'owner'|'driver'};

export function offering({services=[],vehicles=[],areas=[],lanes=[]}:Partial<LogisticsOffering>={}):LogisticsOffering{
  return {services,vehicles,areas,lanes};
}

// Compare canonical IDs after save. The server resolves labels and may reorder choices.
type Ref=Pick<LogisticsPlace,'placeRef'>;
type PublishedFields={published:boolean;bio:string;phone:string|null;coverage:string;services?:string[];vehicles?:string[];areas?:Ref[];lanes?:{from:Ref;to:Ref}[]};
function signature(value:PublishedFields){
  return JSON.stringify([
    value.published,value.bio,value.phone,value.coverage,
    value.services?.slice().sort(),value.vehicles?.slice().sort(),
    value.areas?.map(p=>p.placeRef).sort(),
    value.lanes?.map(lane=>JSON.stringify([lane.from.placeRef,lane.to.placeRef])).sort()
  ]);
}
export const samePublication=(first:PublishedFields,second:PublishedFields)=>signature(first)===signature(second);
export const choiceCount=(value:LogisticsOffering)=>value.services.length+value.vehicles.length+value.areas.length+value.lanes.length;

export function directoryCriteria({services,vehicles,areas,lanes}:LogisticsOffering):LogisticsCriteria{
  return {
    ...(services.length?{services}:{}),...(vehicles.length?{vehicles}:{}),
    ...(areas[0]?{area:areas[0].placeRef}:{}),
    ...(lanes[0]?{from:lanes[0].from.placeRef,to:lanes[0].to.placeRef}:{})
  };
}

// Place labels belong to the navigation state only. Matching and storage use catalogue IDs.
export function directoryParams(value:LogisticsOffering,includeLabels=false){
  const params=new URLSearchParams();
  for(const [key,field] of Object.entries(directoryCriteria(value)))params.set(key,Array.isArray(field)?field.join(','):field);
  if(includeLabels){
    if(value.areas[0])params.set('areaName',value.areas[0].label);
    if(value.lanes[0]){
      params.set('fromName',value.lanes[0].from.label);
      params.set('toName',value.lanes[0].to.label);
    }
  }
  return params;
}

export function logisticsDirectoryHref(path:string,{query='',after='',examples='',selection,previewRole}:Listing={}){
  const params=selection?directoryParams(selection,true):new URLSearchParams();
  if(query)params.set('q',query);
  if(after)params.set('after',after);
  if(examples==='1'||examples==='0')params.set('examples',examples);
  if(previewRole)params.set('role',previewRole);
  return path+(params.size?'?'+params:'');
}

function selectionFrom(search:Params):LogisticsOffering|null{
  const raw:Record<string,string|string[]>={};
  for(const key of criteriaKeys){
    const value=search[key];
    if(value===undefined)continue;
    if(typeof value!=='string'||!value.trim()||/[\u0000-\u001f\u007f]/.test(value))return null;
    if(key.endsWith('Name')){
      if(value.length>320||!search[key.slice(0,-4)])return null;
    }else raw[key]=key==='services'||key==='vehicles'?value.split(','):value;
  }
  const parsed=logisticsCriteria.safeParse(raw);
  if(!parsed.success)return null;
  const {area,from,to,services,vehicles}=parsed.data;
  const place=(placeRef:string,label:string|string[]|undefined)=>({placeRef,label:typeof label==='string'?label:placeRef});
  return offering({services,vehicles,areas:area?[place(area,search.areaName)]:[],
    lanes:from&&to?[{from:place(from,search.fromName),to:place(to,search.toName)}]:[]});
}

export function logisticsDirectoryFilters(search:Params,{preview=false}={}){
  const query=typeof search.q==='string'?search.q.trim().slice(0,100):'';
  const after=typeof search.after==='string'&&logisticsDirectoryHandle.test(search.after)?search.after:'';
  const examples=search.examples==='1'||search.examples==='0'?search.examples:'';
  const selection=selectionFrom(search);
  // Keep the chosen demo perspective on search and back links, never on member requests.
  const previewRole:Listing['previewRole']=preview&&(search.role==='driver'||search.role==='owner')?search.role:undefined;
  return {query,after,examples,selection:selection??offering(),invalid:!selection,...(previewRole?{previewRole}:{})};
}
