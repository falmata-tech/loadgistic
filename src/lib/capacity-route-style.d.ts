export type CapacityRouteKind='current'|'leg'|'regular';
export function capacityRouteStyle(kind:CapacityRouteKind,index?:number):{color:string;width:number;dash:number[];label:string;number:number};
export function capacityLeafletPaint(kind:CapacityRouteKind,index?:number,matched?:boolean):{color:string;weight:number;dashArray:string|undefined};
export function routeBadgePoint(points:number[][],index:number):[number,number]|null;
