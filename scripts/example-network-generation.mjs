import {createHash} from 'node:crypto';
import market from '../resources/fixtures/managed-market.json' with {type:'json'};
import richExamples from '../resources/fixtures/example-network-operations.json' with {type:'json'};
import locationScenarios from '../resources/fixtures/example-location-scenarios.json' with {type:'json'};
import {demoPlanningSeed} from '../src/lib/demo-capacity-geography.js';
import {distanceBetweenKm} from '../src/lib/domain.js';
import {importableFixtureCapacity} from './fixture-capacity-plans.mjs';

// Private Play fixtures have their own owners, reports and grants. Their routes
// are authored separately and never enter the public example itinerary feed.
const reviewerRoutes = {
  'review-fleet': ['builtin:adama','builtin:bishoftu','builtin:addis ababa'],
  'review-independent': ['builtin:addis ababa','builtin:bishoftu','builtin:adama']
};
const reports = new Map(market.tables.capacities.map(report => [report.vehicle_id, report]));
const exampleSources = new Map(['GPS','MOBILE'].flatMap(type=>locationScenarios[type].map(key=>[key,type])));
if (locationScenarios.GPS.length+locationScenarios.MOBILE.length!==reports.size ||
    [...reports.keys()].some(key=>!exampleSources.has(key))) throw Error('EXAMPLE_LOCATION_SCENARIO_CATALOG_INVALID');
const named = new Map(richExamples.vehicles.map(example => [example.vehicle, example]));
const reservations = [0, 25, 50, 65, 80, 100];
const authoredLanes = market.tables.capacities
  .filter(report=>report.availability_geometry==='ROUTE')
  .map(report=>JSON.parse(report.current_route_points_json||'[]'))
  .filter(points=>points.length>=2 && points.length<=5 && points.every(p=>p.place_ref&&p.label&&Number.isFinite(p.lat)&&Number.isFinite(p.lng))
    && new Set(points.map(p=>p.place_ref)).size===points.length);
const lanes = [...authoredLanes, ...authoredLanes.map(points=>[...points].reverse())];

function routeRefs(points) {
  const stops = points.length > 5
    ? Array.from({length:5}, (_, index) => points[Math.round(index*(points.length-1)/4)])
    : points;
  return stops.map(point => point.place_ref);
}

function generateVehicle(row) {
  const key = row.key;
  const reviewer = Object.hasOwn(reviewerRoutes, key);
  const report = reports.get(key);
  if (!report && !reviewer) throw Error('UNKNOWN_EXAMPLE_VEHICLE '+key);
  if (!['EMPTY','PARTIAL','FULL','OFF_DUTY'].includes(row.status)) throw Error('UNKNOWN_EXAMPLE_STATUS '+key);
  if (row.active === false || row.status === 'OFF_DUTY') {
    return {vehicle:key, current:null, position:null, plans:[], preview:false};
  }
  const featured = named.get(key);
  const planned = report && importableFixtureCapacity(report);
  const points = planned ? JSON.parse(planned.current_route_points_json) : [];
  const refs = featured?.current ?? (reviewer ? reviewerRoutes[key] : routeRefs(points));
  const position = featured?.position ?? {
    lat:points[0]?.lat ?? 9.03, lng:points[0]?.lng ?? 38.74, radiusKm:report?.location_precision_km ?? 20
  };
  const authored = (featured?.plans ?? []).map(leg => ({...leg}));
  if (authored.length > 1 || authored.some(leg => !Number.isInteger(leg.day))) throw Error('INVALID_NAMED_EXAMPLE_TRIPS '+key);
  // Select from the existing city/corridor catalog. No interpolated road
  // position or implied movement is generated from an ordered list of stops.
  const destination = points.at(-1) ?? position;
  const choices = lanes.map(points=>({points,distance:distanceBetweenKm(destination,points[0])}))
    .sort((a,b)=>a.distance-b.distance||a.points[0].place_ref.localeCompare(b.points[0].place_ref));
  const index = demoPlanningSeed({id:key});
  for (const choice of choices) {
    if (authored.length === 1) break;
    const stops = [...new Set(routeRefs(choice.points))];
    if (new Set(stops).size !== stops.length || stops.length < 2 ||
        [refs,...authored.map(leg=>leg.stops)].some(existing=>existing.join('|')===stops.join('|'))) continue;
    const reserved = reservations[(index+authored.length*3)%reservations.length];
    const lastDay = authored.at(-1)?.day ?? 0;
    authored.push({stops, day:lastDay+1+index%2, reserved, inquiries:reserved<100});
  }
  if (authored.length !== 1) throw Error('MISSING_EXAMPLE_TRIPS '+key);
  const space = row.status==='FULL'?0:row.status==='EMPTY'?100:
    (row.available_percent ?? (featured?.space>0&&featured.space<100?featured.space:null) ?? report?.available_percent ?? 45);
  const plans=authored.map((leg,index)=>{
    const seed=createHash('sha256').update(key+'/'+index).digest();
    return {...leg,departureHour:4+seed[0]%5,arrivalHour:11+seed[1]%7};
  });
  return {vehicle:key, current:{stops:refs,position,status:row.status,space}, position,plans,preview:!reviewer,exampleLocationSource:exampleSources.get(key)??null};
}

export function buildExampleNetworkGeneration({asOf,releaseId,inventory}) {
  if (!Array.isArray(inventory) || !inventory.length || new Set(inventory.map(row=>row.key)).size!==inventory.length)
    throw Error('UNIQUE_EXAMPLE_INVENTORY_REQUIRED');
  if (typeof asOf!=='string' || !/^\d{4}-\d{2}-\d{2}T/.test(asOf) || !/(Z|[+-]\d\d:\d\d)$/.test(asOf) ||
      !Number.isFinite(Date.parse(asOf)) || typeof releaseId!=='string' || !/^[A-Za-z0-9][A-Za-z0-9:._-]{0,119}$/.test(releaseId))
    throw Error('EXACT_EXAMPLE_GENERATION_REQUIRED');
  return {version:2,asOf:new Date(asOf).toISOString(),releaseId,vehicles:inventory.map(generateVehicle)};
}
