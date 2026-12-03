export type CorridorWorkspace={vehicles:{id:string;label:string}[];corridors:ProviderCorridor[]};
export type ProviderCorridor={id:string;revision:number;points:{place_ref:string;label:string;lat:number;lng:number}[];vehicles:string[]|null};
export const corridorPath='/api/mobile/profile/corridors';
