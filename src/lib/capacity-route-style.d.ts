export type CapacityRouteKind='current'|'leg'|'regular'|'area';
export function capacityRouteStyle(kind:CapacityRouteKind,index?:number):{color:string;width:number;dash:number[];label:string};
export function capacityLeafletPaint(kind:CapacityRouteKind,index?:number,matched?:boolean):{color:string;weight:number;dashArray:string|undefined};
