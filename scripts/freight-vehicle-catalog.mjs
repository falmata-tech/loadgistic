import {canonicalVehicleNumber} from '../src/lib/vehicle-number.js';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pilotUuid} from './production-pilot-policy.mjs';

const car='Courier car',motorcycle='Courier motorcycle',van='Cargo van',pickup='Pickup truck',dry='Tractor + Dry Van Trailer';
const container='Tractor + Container Trailer',equipment='Tractor + Heavy Equipment Trailer';
const retiredTrailers=[container,dry,equipment];
const cars=[
 ['owner-01','O01','Toyota','Vitz',van,'Ford','Transit'],
 ['owner-04','O04','Suzuki','Dzire',pickup,'Isuzu','D-Max'],
 ['owner-05','O05','Toyota','Corolla',van,'Nissan','NV200'],
 ['owner-09','O09','Toyota','Yaris',van,'Toyota','Hiace'],
 ['owner-10','O10','Suzuki','Swift',pickup,'Toyota','Hilux'],
 ['owner-11','O11','Honda','Fit',van,'Ford','Transit'],
 ['fleet-01-8','F0108','Toyota','Vitz',van,'Toyota','Hiace'],
 ['fleet-02-3','F0203','Suzuki','Dzire',pickup,'Isuzu','D-Max'],
 ['fleet-03-5','F0305','Toyota','Corolla',van,'Ford','Transit'],
 ['fleet-04-6','F0406','Toyota','Yaris',van,'Toyota','Hiace'],
 ['fleet-05-5','F0505','Suzuki','Swift',pickup,'Toyota','Hilux'],
 ['fleet-06-3','F0603','Honda','Fit',van,'Nissan','NV200']
];
const tractors=[
 ['owner-02','O02',container,'Sinotruk','HOWO'],['owner-03','O03',equipment,'Sinotruk','HOWO'],
 ['owner-08','O08',equipment,'FAW','J6P'],['owner-14','O14',container,'Sinotruk','HOWO'],
 ['owner-16','O16',dry,'FAW','J6P'],['owner-18','O18',dry,'FAW','J6P']
];
function identity(make,model,cargo_configuration,category=cargo_configuration,supported=[]){
 return {make,model,label:make+' '+model,category,cargo_configuration,trailer_interchangeable:supported.length>0,
  supported_trailer_configurations:supported};
}
function localUuid(key){
 const b=createHash('sha256').update('loadgistic-fixture:'+key).digest().subarray(0,16);b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
 const h=b.toString('hex');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
}
function entry(suffix,number,expected,next){
 const key='veh-public-'+suffix;
 return {key,platform_number:'LG-VEH-'+number,vehicle_ids:[localUuid(key),pilotUuid(key)],expected,next};
}
// Restore a small local parcel fleet without touching customer registrations,
// reviewer vehicles or hosted records. The previous van/pickup is the only
// accepted before-image when upgrading an existing local database.
const restoredLocal={
 'owner-01':identity('Toyota','Vitz',car),
 'owner-11':identity('Honda','Fit',car),
 'fleet-02-3':identity('Bajaj','Boxer',motorcycle),
 'fleet-06-3':identity('TVS','HLX 150',motorcycle)
};
const hostedTractors=[
 ['owner-02','O02',equipment,'Sinotruk','HOWO'], ['owner-03','O03',dry,'Sinotruk','HOWO'],
 ['owner-08','O08',dry,'FAW','J6P'], ['owner-13','O13',equipment,'FAW','J6P'],
 ['owner-16','O16',container,'FAW','J6P'], ['owner-18','O18',container,'FAW','J6P']
];
const exact=(scope,plan)=>({...plan,scope,vehicle_ids:[scope==='local'?localUuid(plan.key):pilotUuid(plan.key)]});
export const FREIGHT_EXAMPLE_REPLACEMENTS=Object.freeze([
 ...cars.map(([key,num,make,model,type,nextMake,nextModel])=>{
   const freight=identity(nextMake,nextModel,type);
   return exact('local',restoredLocal[key]?entry(key,num,freight,restoredLocal[key]):entry(key,num,identity(make,model,car),freight));
 }),
 ...tractors.map(([key,num,type,make,model])=>exact('local',entry(key,num,identity(make,model,type,'Tractor',retiredTrailers),identity(make,model,dry,'Tractor',[dry])))),
 ...hostedTractors.map(([key,num,type,make,model])=>exact('hosted',entry(key,num,identity(make,model,type,'Tractor',retiredTrailers),identity(make,model,dry,'Tractor',[dry]))))
]);

// Bind by deterministic fixture key and platform number. Human-readable vehicle
// names can repeat. They are evidence to check, never selection criteria.
export function freightExampleReplacement(vehicle){
 const binding=vehicle.vehicle_id??localUuid(vehicle.key);
 const plans=FREIGHT_EXAMPLE_REPLACEMENTS.filter(row=>row.key===vehicle.key&&row.vehicle_ids.includes(binding));
 const matches=state=>Object.entries(state).every(([key,value])=>JSON.stringify(vehicle[key])===JSON.stringify(value));
 const plan=plans.find(row=>row.platform_number===canonicalVehicleNumber(vehicle.platform_number)&&(matches(row.expected)||matches(row.next)));
 if(!plan){
   const retired=[container,equipment];
   if(plans.length||retired.includes(vehicle.cargo_configuration)||vehicle.supported_trailer_configurations?.some(value=>retired.includes(value)))
     throw Error('EXAMPLE_FREIGHT_IDENTITY_CHANGED:'+vehicle.key);
   return null;
 }
 return {expected:plan.expected,next:plan.next};
}
export function freightExampleReplacementSql(){
 const template=readFileSync(new URL('./freight-example-replacements.sql',import.meta.url),'utf8');
 const marker='/*FREIGHT_EXAMPLE_MANIFEST*/';
 if(template.split(marker).length!==2)throw Error('EXAMPLE_FREIGHT_TEMPLATE_CHANGED');
 return template.replace(marker,"'"+JSON.stringify(FREIGHT_EXAMPLE_REPLACEMENTS).replaceAll("'","''")+"'::jsonb");
}
