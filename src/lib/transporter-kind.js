export const TRANSPORTER_KINDS = ['FLEET_TRANSPORTER', 'OWNER_OPERATOR', 'SELF_MANAGED_DRIVER'];

export function transporterKind(value) {
  switch (value) {
    case 'FLEET_TRANSPORTER':
    case 'COMPANY':
    case 'ORGANIZATION':
      return 'FLEET_TRANSPORTER';
    case 'OWNER_OPERATOR':
    case 'SELF_MANAGED_DRIVER':
      return value;
    default:
      return null;
  }
}

export function transporterKindLabel(value) {
  switch (value) {
    case 'COMPANY_DRIVER':
    case 'FLEET_DRIVER':
    case 'DRIVER':
      return 'Driver';
    default:
      switch (transporterKind(value)) {
        case 'FLEET_TRANSPORTER': return 'Multi Fleet Operator';
        case 'OWNER_OPERATOR': return 'Solo Owner Operator';
        case 'SELF_MANAGED_DRIVER': return 'Self-Managed Driver';
        default: return 'Transporter';
      }
  }
}

export function transporterKindMatches(value, filter) {
  if (!filter) return true;
  const kind = transporterKind(value);
  // Earlier filter links persisted display text. Preserve both old audiences.
  if (filter === 'Independent driver') return kind === 'OWNER_OPERATOR' || kind === 'SELF_MANAGED_DRIVER';
  if (filter === 'Single Owner Operator') return kind === 'OWNER_OPERATOR';
  if (filter === 'Fleet operator') return kind === 'FLEET_TRANSPORTER';
  return kind !== null && (kind === filter || transporterKindLabel(kind) === filter);
}
