export type TransporterKind = 'FLEET_TRANSPORTER' | 'OWNER_OPERATOR' | 'SELF_MANAGED_DRIVER';
export const TRANSPORTER_KINDS: readonly ['FLEET_TRANSPORTER', 'OWNER_OPERATOR', 'SELF_MANAGED_DRIVER'];
export function transporterKind(value: unknown): TransporterKind | null;
export function transporterKindLabel(value: unknown): 'Multi Fleet Operator' | 'Single Owner Operator' | 'Self-Managed Driver' | 'Driver' | 'Transporter';
export function transporterKindMatches(value: unknown, filter: string): boolean;
