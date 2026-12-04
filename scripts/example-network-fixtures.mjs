import {createHash} from 'node:crypto';
import market from '../resources/fixtures/managed-market.json' with {type:'json'};
import scenarios from '../resources/fixtures/example-network-operations.json' with {type:'json'};
import {importableFixtureCapacity} from './fixture-capacity-plans.mjs';

export const localExampleUuid=key=>{
  const bytes=createHash('sha256').update('loadgistic-fixture:'+key).digest().subarray(0,16);
  bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
  const hex=bytes.toString('hex');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
};

export function exampleNetworkManifest(){
  const {vehicles,capacities}=market.tables;
  const repairs=[];
  for(const capacity of capacities){
    const planned=importableFixtureCapacity(capacity);
    if(capacity===planned)continue;
    const vehicle=vehicles.find(row=>row.id===capacity.vehicle_id);
    repairs.push({vehicle:vehicle.id,report:capacity.id,organization:vehicle.organization_id,profile:vehicle.provider_profile_id,
      status:capacity.market_status||capacity.status,stops:JSON.parse(planned.current_route_points_json).map(p=>p.place_ref),
      movement:planned.movement_scope});
  }
  const operations=scenarios.vehicles.map(scenario=>{
    const vehicle=vehicles.find(row=>row.id===scenario.vehicle);
    const report=capacities.find(row=>row.vehicle_id===vehicle.id);
    const scopeVehicles=vehicles.filter(v=>vehicle.organization_id?v.organization_id===vehicle.organization_id:v.provider_profile_id===vehicle.provider_profile_id).map(v=>v.id);
    return {...scenario,profile:vehicle.provider_profile_id,organization:vehicle.organization_id,report:report.id,scopeVehicles};
  });
  return {version:scenarios.version,repairs,operations};
}

export function exampleFleetPreferences(){
  const {organizations,vehicles,capacities}=market.tables;
  const demoFleets=new Set(organizations.filter(row=>/^org-public-fleet-0[1-8]$/.test(row.id)).map(row=>row.id));
  const authored=new Set(scenarios.vehicles.filter(row=>row.preferred.some(route=>route.scope==='TRUCK')).map(row=>row.vehicle));
  const reports=new Map(capacities.map(report=>[report.vehicle_id,report]));
  return new Map(vehicles.filter(row=>demoFleets.has(row.organization_id)&&!authored.has(row.id)).map(vehicle=>{
    // Copy the archived example's vetted corridor into separate service preferences.
    // Later capacity, location and planned-trip updates never change this choice.
    const saved=importableFixtureCapacity(reports.get(vehicle.id));
    const stops=JSON.parse(saved.current_route_points_json).map(point=>point.place_ref);
    if(stops.length<2||stops.length>5||stops.some(stop=>!stop)||new Set(stops).size!==stops.length)
      throw Error('Invalid preferred demo corridor '+vehicle.id);
    return [vehicle.id,[{key:'fleet-service-corridor',scope:'TRUCK',stops}]];
  }));
}

// A caller must explicitly bind each source key. A hosted adapter can select a smaller
// reviewed allowlist before binding. Missing IDs must never fall back to local IDs.
export function bindExampleNetwork(rows,resolve){
  return rows.map(row=>{
    const ids={};
    for(const key of ['vehicle','report','organization','profile','owner','driver']){
      const source=row[key];
      if(source==null){ids[key]=null;continue;}
      const id=resolve(source);
      if(typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)){
        throw new Error('Missing example binding for '+source);
      }
      ids[key]=id;
    }
    return {...row,ids};
  });
}
