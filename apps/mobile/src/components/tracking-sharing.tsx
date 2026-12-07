import {TrackingShipmentLinks} from './tracking-session-manager';
import {TrackingTeamAccess} from './tracking-team-access';
export function TrackingSharing({shipmentId,workspaceId,autoOpen=false,onBusyChange}:{shipmentId:string;workspaceId?:string;autoOpen?:boolean;onBusyChange?:(busy:boolean)=>void}){
 return <><TrackingShipmentLinks shipmentId={shipmentId} workspaceId={workspaceId} autoOpen={autoOpen} onBusyChange={onBusyChange}/>{workspaceId&&<TrackingTeamAccess shipmentId={shipmentId} workspaceId={workspaceId}/>}</>;
}
