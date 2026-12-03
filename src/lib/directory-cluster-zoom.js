// City detail still leaves the published base or corridor point approximate.
// A second tap at this scale inspects providers that remain under one pin.
const cityDetailZoom = 13;

/**
 * @param {number} currentZoom
 * @param {number} [mapMaxZoom]
 * @param {{points: number[][], viewport:number[]}} [frame] Screen pixels at the current zoom.
 */
export function directoryClusterZoom(currentZoom, mapMaxZoom = cityDetailZoom, frame) {
  if (!Number.isFinite(currentZoom) || !Number.isFinite(mapMaxZoom)) return null;
  const ceiling = Math.min(cityDetailZoom, mapMaxZoom);
  if (currentZoom >= ceiling - 0.01) return null;
  const next = Math.min(currentZoom + 2, ceiling);
  if (!frame || frame.points.length < 2) return next;
  const [width,height] = frame.viewport;
  const xs = frame.points.map(point => point[0]), ys = frame.points.map(point => point[1]);
  const scale = 2 ** (next - currentZoom);
  // Keep a grouped city's published points in the area between the toolbar
  // and footer after recentering. A narrower step lets nearby towns separate.
  const roomX = Math.max(44, width - 100), roomY = Math.max(44, height - 160);
  const fits = (Math.max(...xs)-Math.min(...xs))*scale <= roomX &&
    (Math.max(...ys)-Math.min(...ys))*scale <= roomY;
  return fits ? next : Math.min(currentZoom+1,ceiling);
}
