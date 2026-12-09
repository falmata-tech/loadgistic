/**
 * Label a complete, already authorized plan. The stored RADIUS geometry
 * represents a town boundary here. A reported location radius is separate.
 * @param {'current' | 'planned' | 'preferred'} scope
 * @param {unknown} geometry
 * @param {unknown} points
 */
export function capacityCoverageLabel(scope, geometry, points) {
  if (!Array.isArray(points)) return null;
  if (geometry === 'ROUTE' && points.length >= 2) return scope === 'current' ? 'Current route' : scope === 'planned' ? 'Planned route' : 'Preferred route';
  if (scope === 'preferred' && geometry === 'RADIUS' && points.length >= 3) return 'Preferred area';
  return null;
}

/**
 * Keep the group name aligned between the web and mobile map cards.
 * @param {boolean} hasRoute
 * @param {boolean} hasArea
 */
export function preferredCoverageGroupLabel(hasRoute, hasArea) {
  if (hasArea) return hasRoute ? 'Preferred coverage' : 'Preferred area';
  return 'Preferred routes';
}
