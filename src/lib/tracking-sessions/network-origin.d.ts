type NetworkVehicleTarget={workspace:string;vehicle?:string;report?:string;vehicleId:string};
export type NetworkTrackingOrigin={kind:'invalid'}|{kind:'partner';workspace:string;connection:string}|({kind:'vehicle'}&NetworkVehicleTarget)|({kind:'route';route:string}&NetworkVehicleTarget);
type TrackingDraftPlace={label:string;placeRef:string};
export type TrackingTripDraft={vehicleId:string;vehicleNumber:string;pickup?:TrackingDraftPlace;delivery?:TrackingDraftPlace;passing?:TrackingDraftPlace;extraStops:boolean};
export type TrackingSuggestion={label:string;query:string;stops:string[];trip?:TrackingTripDraft};
export function networkTrackingOrigin(values:Record<string,unknown>):NetworkTrackingOrigin|null;
export function networkTrackingHref(native:boolean,fields:Record<string,unknown>):string;
export function businessTrackingListQuery(values:Record<string,unknown>,workspaceId:string):Record<string,string>;
export function resolveNetworkTracking(origin:NetworkTrackingOrigin|null,workspace:{id:string;permissions:{tracking:boolean;capacity:boolean}},payload:unknown):TrackingSuggestion|null;
