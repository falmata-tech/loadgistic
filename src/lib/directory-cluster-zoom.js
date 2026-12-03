// City detail still leaves the published base or corridor point approximate.
// A second tap at this scale inspects providers that remain under one pin.
const cityDetailZoom = 13;

export function directoryClusterZoom(currentZoom, mapMaxZoom = cityDetailZoom) {
  if (!Number.isFinite(currentZoom) || !Number.isFinite(mapMaxZoom)) return null;
  const ceiling = Math.min(cityDetailZoom, mapMaxZoom);
  return currentZoom >= ceiling - 0.01 ? null : Math.min(currentZoom + 2, ceiling);
}
