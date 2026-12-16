import type {TrackingSessionView} from './contracts';

const shipmentStatus:Record<string,string>={
 CREATED:'Tracking started',TO_PICKUP:'Going to pickup',LOADING:'Loading',
 IN_TRANSIT:'En route',UNLOADING:'Unloading',COMPLETED:'Completed',
 CANCELLED:'Tracking cancelled',ISSUE:'Problem',
};

export function trackingSessionStatusMessage(session:TrackingSessionView){
 if(session.state==='CANCELLED')return shipmentStatus.CANCELLED;
 if(session.state==='PENDING_PROVIDER')return session.requestExpired?'This tracking request has expired.':'Waiting for the transporter to connect.';
 return session.tracking&&Object.hasOwn(shipmentStatus,session.tracking.status)
  ?shipmentStatus[session.tracking.status]:'Transporter connected';
}

export function newestTrackingSession(current:TrackingSessionView,row:TrackingSessionView){
 if(current.id!==row.id||current.workspaceId!==row.workspaceId)return row;
 if(current.revision!==row.revision)return current.revision>row.revision?current:row;
 const displayedAt=Date.parse(current.tracking?.updatedAt??''),incomingAt=Date.parse(row.tracking?.updatedAt??'');
 return Number.isFinite(displayedAt)&&(!Number.isFinite(incomingAt)||displayedAt>incomingAt)?current:row;
}
