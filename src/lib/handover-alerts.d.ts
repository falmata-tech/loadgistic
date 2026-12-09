export type HandoverAlert={id:string;approvedAt:string;approvalKind:'OWNER'|'STAFF'|'CAPACITY'|'MISSING_REPORT'|'MISSING_PLAN'|'STALE_SPACE'|'ENDED_PLAN'|'DIRECTORY_BASE';truck?:string;unread:boolean};
export type HandoverAlertSnapshot={unreadCount:number;items:HandoverAlert[];reminderEmail?:boolean};
export function handoverAlertInput(value:unknown):{id:string;approvedAt:string};
export function handoverAlertSnapshot(value:unknown):HandoverAlertSnapshot;
export function handoverAlertCopy(item:HandoverAlert):string;
export function handoverAlertHref(item:HandoverAlert):string;
export function mobileProviderUpdateHref(item:HandoverAlert):string;
export function createHandoverAlertTracker():{reset():void;next(snapshot:HandoverAlertSnapshot):HandoverAlert[]};

export function providerUpdateAction(item:HandoverAlert):string;
export function isTrackingApproval(item:HandoverAlert):boolean;
export function visibilityReminder(item:HandoverAlert):boolean;
export type ShipmentApprovalRefresh={actorId:string;shipmentId:string;approvedAt:string};
export const SHIPMENT_APPROVAL_REFRESH_EVENT:string;
export function shipmentApprovalRefreshMatches(value:unknown,actorId:string,shipmentId:string):boolean;
export function createShipmentApprovalPublisher(actorId:string,emit:(value:ShipmentApprovalRefresh)=>void):(snapshot:HandoverAlertSnapshot)=>void;
