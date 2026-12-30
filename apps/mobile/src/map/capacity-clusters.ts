import type {Feature, FeatureCollection, Point} from 'geojson';
import type {CapacitySignal} from '../api/public-capacity.ts';
import {markerCallout, markerCalloutOffsets} from '../../../../src/lib/map-marker-callout.js';
import {markerLocation, project, separateMarkers, type LngLat} from './capacity-geometry.ts';
import type {MapPoint} from './focused-markers.ts';
import {capacityStatusPresentation} from '../theme/capacity-status-presentation.ts';

export type CapacityStatus = 'EMPTY' | 'PARTIAL' | 'FULL';
export const capacityStatuses: CapacityStatus[] = ['EMPTY', 'PARTIAL', 'FULL'];
export const capacityColors = {EMPTY: capacityStatusPresentation.EMPTY.color, PARTIAL: capacityStatusPresentation.PARTIAL.color,FULL:capacityStatusPresentation.FULL.color};
export const capacitySourceIds = {EMPTY: 'capacity-empty', PARTIAL: 'capacity-partial',FULL:'capacity-full'};
export const capacityLayerIds = (status: CapacityStatus) => [
  `${capacitySourceIds[status]}-clusters`, `${capacitySourceIds[status]}-trucks`,
];

/** Filtering layers after clustering cannot undo a mixed cluster. Partition first. */
export function capacityMapData(items: CapacitySignal[]): Record<CapacityStatus, FeatureCollection<Point>> {
  const result: Record<CapacityStatus, FeatureCollection<Point>> = {
    EMPTY: {type: 'FeatureCollection', features: []},
    PARTIAL: {type: 'FeatureCollection', features: []},
    FULL: {type:'FeatureCollection', features: []},
  };
  for (const item of items) {
    const coordinate = markerLocation(item);
    const status=item.matchedPreferred?'EMPTY':item.status;
    if (coordinate) result[status].features.push({type: 'Feature', id: item.id,
      properties: {id: item.id, status}, geometry: {type: 'Point', coordinates: coordinate}});
  }
  return result;
}

/** A refresh of capacity text cannot change cluster IDs or marker positions.
 * Source order is significant for MapLibre's cluster membership. */
export function sameCapacityProjection(before:ReturnType<typeof capacityMapData>,next:ReturnType<typeof capacityMapData>){
  return before===next||capacityStatuses.every(status=>{
    const a=before[status].features,b=next[status].features;
    return a.length===b.length&&a.every(({id,geometry},i)=>id===b[i].id
      && geometry.coordinates[0]===b[i].geometry.coordinates[0]
      && geometry.coordinates[1]===b[i].geometry.coordinates[1]);
  });
}

export function renderedCapacityPoints(features: Feature[], status: CapacityStatus, mine=false): MapPoint[] {
  const unique = new Map<string, MapPoint>();
  for (const feature of features) {
    if (feature.geometry?.type !== 'Point') continue;
    const coordinate = feature.geometry.coordinates;
    if (coordinate.length !== 2 || !coordinate.every(Number.isFinite)
      || Math.abs(coordinate[0]) > 180 || Math.abs(coordinate[1]) > 90) continue;
    const properties = feature.properties || {};
    const clustered = properties.cluster === true || properties.cluster === 1;
    const cluster = clustered ? Number(properties.cluster_id) : null;
    const count = clustered ? Number(properties.point_count) : 1;
    const itemId = typeof properties.id === 'string' ? properties.id : '';
    if (clustered ? !Number.isInteger(cluster) || cluster! < 0 || !Number.isInteger(count) || count < 2 : !itemId) continue;
    const key = cluster === null ? `truck:${itemId}` : `cluster:${mine?'own:':''}${status}:${cluster}`;
    unique.set(key, {key, status, cluster, count, itemId, coordinate: coordinate as LngLat,mine});
  }
  return [...unique.values()];
}

type PinViewport={
  anchors:[number,number][];size:[number,number];top:number;bottom:number;
  legend?:{left:number;right:number;top:number;bottom:number};
};
/** Displace only touch targets; source coordinates and cluster membership stay real. */
export function capacityMarkerOffsets(points: MapPoint[], zoom: number, viewport?:PinViewport) {
  const offsets = separateMarkers(points.map(point => ({id: point.key, coordinate: point.coordinate})), zoom, 96);
  if (points.length < 2) return offsets;

  // Cluster membership is per status. Two different groups can end up facing
  // each other. Try the other three pointer directions before covering a pin.
  const pins = points.map((point,i) => {
    const diameter = point.cluster !== null ? 58 : point.mine ? 64 : 54;
    const size: [number, number] = [diameter, diameter];
    const anchor=viewport?.anchors[i];
    const {x,y}=anchor?{x:anchor[0],y:anchor[1]}:project(point.coordinate, zoom);
    // Resolve each pin inside the visible rectangle before measuring overlaps.
    // Flipping one pin in isolation can put a cluster directly behind a truck.
    const radius=diameter/2+(point.cluster===null?8:2);
    const fit=(dx:number,dy:number):LngLat=>viewport?[
      Math.min(viewport.size[0]-radius,Math.max(radius,x+dx))-x,
      Math.min(viewport.size[1]-viewport.bottom-radius,Math.max(viewport.top+radius,y+dy))-y,
    ]:[dx,dy];
    const {offset} = markerCallout({size,point:anchor,viewport:viewport?.size,spread:offsets[point.key],offset:undefined});
    const [dx,dy]=fit(offset[0],offset[1]);
    if(viewport)offsets[point.key]=[dx,dy];
    return {key:point.key,x,y,size,radius,fit,cx:x+dx,cy:y+dy};
  }).sort((a,b) => a.x - b.x || a.key.localeCompare(b.key));
  // Only anchors within two pointer offsets + two badge radii can collide.
  // Two passes let a neighbour move out of the way, without layout loops.
  const reach=viewport?230:180;
  for (let pass = 0; pass < 2; pass++) {
    let start = 0, moved = false;
    for (const pin of pins) {
      while (pins[start].x < pin.x - reach) start++;
      const overlap = (cx:number, cy:number) => {
        let score = 0;
        const box=viewport?.legend;
        if(box){
          const dx=Math.max(0,box.left-cx,cx-box.right),dy=Math.max(0,box.top-cy,cy-box.bottom);
          score+=Math.max(0,pin.radius-Math.hypot(dx,dy))**2;
        }
        for (let i = start; i < pins.length && pins[i].x < pin.x + reach; i++) {
          const other = pins[i];
          if (other === pin || Math.abs(other.cy - cy) > 80) continue;
          const distance = Math.hypot(other.cx - cx, other.cy - cy);
          score += Math.max(0, pin.radius + other.radius - distance) ** 2;
        }
        return score;
      };
      let best = overlap(pin.cx, pin.cy);
      if (!best) continue;
      const choices=Object.values(markerCalloutOffsets(pin.size));
      if(viewport){
        choices.push([-32,-32],[32,-32],[-32,32],[32,32],[-68,0],[68,0],[0,-68],[0,68]);
        // At a toolbar or screen edge, several raw directions can clamp to
        // exactly the same slot. Test one row from the visible edge as well.
        const [x,y]=pin.fit(0,0);
        if(x||y)choices.push([x-68,y],[x+68,y],[x,y-68],[x,y+68]);
        choices.push([x-49,y-49],[x+49,y-49],[x-49,y+49],[x+49,y+49]);
      }
      for (const [rawX,rawY] of choices) {
        const [dx,dy]=pin.fit(rawX,rawY);
        const score = overlap(pin.x + dx, pin.y + dy);
        if (score >= best) continue;
        best = score;
        pin.cx = pin.x + dx;
        pin.cy = pin.y + dy;
        offsets[pin.key] = [dx,dy];
        moved = true;
        if (!best) break;
      }
    }
    if (!moved) break;
  }
  return offsets;
}

/** Cluster leaves can finish loading after their source or access has changed. */
export function capacityClusterVehicles(
  leaves: Feature[],
  point: MapPoint,
  items: CapacitySignal[],
  ownIds: Set<string>,
) {
  if (leaves.length !== point.count) throw Error('Cluster changed');
  const byId = new Map(items.map(item => [item.id, item]));
  const vehicles = new Map<string, {item: CapacitySignal; point: MapPoint}>();
  for (const leaf of leaves) {
    const id = leaf.properties?.id;
    const item = typeof id === 'string' ? byId.get(id) : undefined;
    const coordinate = item && markerLocation(item);
    const sourcePoint = leaf.geometry.type === 'Point' ? leaf.geometry.coordinates : null;
    if (!item || (item.matchedPreferred ? 'EMPTY' : item.status) !== point.status
      || ownIds.has(item.id) !== Boolean(point.mine) || !coordinate || sourcePoint?.length !== 2
      || !sourcePoint.every(Number.isFinite) || Math.abs(sourcePoint[0] - coordinate[0]) > 1e-6
      || Math.abs(sourcePoint[1] - coordinate[1]) > 1e-6) throw Error('Cluster changed');
    vehicles.set(item.id, {item, point: {
      key: `truck:${item.id}`, coordinate, cluster: null, count: 1, itemId: item.id,
      status: point.status, mine: point.mine,
    }});
  }
  if (vehicles.size !== point.count) throw Error('Cluster changed');
  return [...vehicles.values()].sort((a,b) => a.item.id.localeCompare(b.item.id));
}
