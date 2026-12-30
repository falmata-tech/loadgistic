export type PartnerWorkspace={id:string;name:string;example?:boolean;membershipRevision:number;permissions:{capacity:boolean;team:boolean;tracking:boolean;owner?:boolean}};
export function privatePartnersHref(view?:'find'|'connections',query?:string,workspaceId?:string):string;
export function managePartnersHref(view?:'find'|'connections',query?:string,workspaceId?:string):string;
export function partnerApiPath(path:string,workspace?:Pick<PartnerWorkspace,'id'|'membershipRevision'>|null):string;
