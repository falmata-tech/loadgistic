import type {TrackingSessionView} from './contracts';
import type {requestStatusMessages} from './requests';

export type TrackingRequestStatus={sessionId:string;revision:number;status:keyof typeof requestStatusMessages};

// The driver sees the shipment reference. Customer link codes are issued separately.
export function driverShipmentReference(session:TrackingSessionView){
 const {tracking,shipmentId}=session;
 if(session.state!=='CONNECTED'||!shipmentId||tracking?.shipmentId!==shipmentId)return null;
 const reference=tracking.code.trim();
 return reference&&reference!==session.reference&&reference!==session.brokerReference?reference:null;
}

// A session can be pending before a vehicle is chosen. Only the request
// response says whether a transporter has actually been invited.
export function trackingManagerStatusMessage(session:TrackingSessionView,request?:TrackingRequestStatus|null){
 if(session.state!=='PENDING_PROVIDER'||session.requestExpired)return trackingSessionStatusMessage(session);
 if(session.handoverState==='ISSUE')return 'Handover issue';
 if(session.handoverState==='WAITING')return 'Handover pending';
 if(!request||request.sessionId!==session.id||request.revision<session.revision)return 'Pending';
 switch(request.status){
  case 'NOT_REQUESTED':return 'Not assigned to a vehicle';
  case 'REQUESTED':return 'Request sent';
  case 'DECLINED':return 'Declined';
  case 'WITHDRAWN':return 'Withdrawn';
  case 'EXPIRED':return 'This tracking request has expired.';
 }
}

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
