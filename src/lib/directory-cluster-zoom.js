import {clusterZoom} from './map-cluster-expansion.js';

// City detail still leaves the published base or corridor point approximate.
const cityDetailZoom = 13;
const cityOverviewZoom = 11;

// Open the group in its own area, so screen offsets do not look like markers
// in different towns when the user came from the country overview.
export function directoryGroupFocusZoom(currentZoom,mapMaxZoom=cityDetailZoom){
 return Math.max(currentZoom,Math.min(cityOverviewZoom,mapMaxZoom));
}

/**
 * @param {number} currentZoom
 * @param {number} [mapMaxZoom]
 * @param {{points: number[][], viewport:number[]}} [frame] Screen pixels at the current zoom.
 */
export function directoryClusterZoom(currentZoom, mapMaxZoom = cityDetailZoom, frame) {
  return clusterZoom(currentZoom,Math.min(cityDetailZoom,mapMaxZoom),frame);
}
