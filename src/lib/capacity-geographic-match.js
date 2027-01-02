import {localOffer} from './local-availability.js';
import {distanceBetweenKm} from './domain.js';
import {capacityJourneyWindow} from './capacity-journey.js';
import {capacityRouteAlignmentMatch,capacityRoutePointMatch} from './route-matching.js';

const noMatch=()=>({matched:false,label:null});
const coordinate=place=>({lat:place.center_lat,lng:place.center_lng});

function routeLabels(points,filters,origin,destination,area,source){
  const labels=[];
  if(origin&&destination){
    const query={origin_lat:origin.center_lat,origin_lng:origin.center_lng,destination_lat:destination.center_lat,destination_lng:destination.center_lng};
    const match=capacityRouteAlignmentMatch(query,points,{originRadiusKm:filters.originRadiusKm,destinationRadiusKm:filters.destinationRadiusKm,directionMode:filters.directionMode==='EITHER'?'EITHER':'DIRECT'});
    if(!match.matched)return null;
    labels.push(`${source} aligns · ${Math.round(match.origin_distance_km)} km / ${Math.round(match.destination_distance_km)} km`);
  }
  const single=origin&&destination?null:origin||destination;
  for(const [place,radiusKm] of [[single,origin?filters.originRadiusKm:filters.destinationRadiusKm],[area,filters.currentAreaRadiusKm]]){
    if(!place)continue;
    const match=capacityRoutePointMatch(coordinate(place),points,{radiusKm});
    if(!match.matched)return null;
    labels.push(`${source} passes within ${Math.round(match.distance_km)} km of ${place.place_label}`);
  }
  return labels;
}

export function capacityGeographicMatch(item,filters={},originPlace=null,destinationPlace=null,areaPlace=null){
  if(filters.routeScope==='PREFERRED'){
    // The authorized business projection already matched and narrowed this coverage.
    if(item.matched_preferred!==true||!item.recurring_corridors?.length)return noMatch();
    return {matched:true,label:null,sources:[filters.geometry==='RADIUS'?'Preferred area':'Preferred route']};
  }
  const local=localOffer(item);
  if(local&&Date.parse(local.until)<=Date.now())return noMatch();
  if(!local&&(item.current_signal_geometry_visible===false||item.availability_geometry!=='ROUTE'||item.current_route_points?.length<2||!Array.isArray(item.current_route_points)||filters.geometry==='RADIUS'))return noMatch();
  const window=capacityJourneyWindow(filters.departAfter,filters.arriveBy);
  const statuses=String(filters.status||'').split(',').filter(Boolean);
  if(local&&filters.routeScope!=='PLANNED'&&filters.geometry!=='ROUTE'&&!window.start&&!window.end
   &&(!statuses.length||statuses.includes(item.status))
   &&(!filters.minAvailablePercent||item.available_percent>=Number(filters.minAvailablePercent))
   &&(!Array.isArray(item.matched_routes)||item.matched_routes.includes('current'))
   &&[originPlace,destinationPlace,areaPlace].every(place=>!place||distanceBetweenKm(local,coordinate(place))<=local.km)){
    return {matched:true,label:null,sources:['Local availability']};
  }
  const routes=[];
  if(!local&&filters.routeScope!=='PLANNED')routes.push({id:'current',points:item.current_route_points,status:item.status,free:item.available_percent,starts:item.journey_start_at,ends:item.journey_end_at});
  const leg=item.planned_legs?.[0];
  if(filters.routeScope!=='CURRENT'&&leg){
    const free=leg.reserved==null?null:100-leg.reserved;
    routes.push({id:leg.route_id,points:leg.route_points,free,status:free===null?'UNKNOWN':free===0?'FULL':free===100?'EMPTY':'PARTIAL',starts:leg.starts,ends:leg.ends});
  }
  for(const route of routes){
    if(!Array.isArray(route.points)||route.points.length<2)continue;
    if(Array.isArray(item.matched_routes)&&!item.matched_routes.includes(route.id))continue;
    if(window.start&&!(Date.parse(route.starts)>=Date.parse(window.start)))continue;
    if(window.end&&!(Date.parse(route.ends)<=Date.parse(window.end)))continue;
    if(statuses.length&&!statuses.includes(route.status))continue;
    if(filters.minAvailablePercent&&(route.free==null||route.free<Number(filters.minAvailablePercent)))continue;
    const source=route.id==='current'?'Current route':'Planned route';
    const labels=routeLabels(route.points,filters,originPlace,destinationPlace,areaPlace,source);
    if(labels)return {matched:true,label:labels.length?labels.join(' · '):null,...(labels.length?{sources:[source]}:{})};
  }
  return noMatch();
}
