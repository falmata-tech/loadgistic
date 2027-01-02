export const LOCAL_WORK_RADII: number[];
export const LOCAL_OFFER_HOURS: number[];
export type LocalOffer = {label:string;lat:number;lng:number;km:number;until:string};
export function localOffer(item:unknown): LocalOffer|null;
export function localCapacityFields(input:unknown): Record<string,string|number>;
