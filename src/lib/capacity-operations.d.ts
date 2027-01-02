export const MAX_PICKUP_SLOTS: 50;
export const DEPOT_STAGES: readonly ['TO_DEPOT', 'WAITING', 'READY', 'DEPARTED'];
export type DepotStage = (typeof DEPOT_STAGES)[number];
export const DEPOT_STAGE_LABELS: Readonly<Record<DepotStage, string>>;
export type OperationSignals = {pickupSlots?:number;depotStage?:DepotStage;operationsUntil:string};
export type OperationFields = {pickup_slots?:number;depot_stage?:DepotStage;operations_until?:string};
export function operationFields(input:unknown): Omit<OperationFields,'operations_until'>;
export function operationSignals(item:unknown,now?:number): OperationSignals|null;
