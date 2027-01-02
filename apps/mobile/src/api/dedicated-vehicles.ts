import {agreementList,gpsHours,type AgreementList,type GPSHours} from '../../../../src/lib/vehicle-agreements.ts';

export type DedicatedVehicle = AgreementList['items'][number];
export type AgreementAction='PROPOSE'|'ACCEPT'|'DECLINE'|'CANCEL'|'END'|'REPORT';

export function reportingReady(vehicle:DedicatedVehicle, hours:GPSHours){
  return !!vehicle.gpsEnabled && (hours.source==='PHONE'?!!vehicle.phoneReady:!!vehicle.gpsReady);
}

export function workHoursSource(hours:GPSHours, source:'GPS'|'PHONE'):GPSHours {
  // The absence of a source is the existing hardware agreement format.
  const {schedule,start,end,minutes}=hours;
  return {schedule,start,end,minutes,...(source==='PHONE'?{source} : {})};
}

export function readVehicles(value: unknown, requestedPage: number) {
  const result = agreementList.safeParse(value);
  if (!result.success) return null;
  return result.data.page === Math.min(requestedPage, result.data.pageCount) ? result.data : null;
}

export function agreementCommand(vehicle: DedicatedVehicle, action: AgreementAction, days: 1 | 7 | 30, requested: GPSHours | null = null) {
  const current = vehicle.agreement;
  if(action==='REPORT'){
    return current?.status==='ACTIVE'&&current.gps&&current.gpsCase?.state==='RECORDED'
      ?{action,agreementId:current.id,caseId:current.gpsCase.id}:null;
  }
  const gps = current ? (action === 'ACCEPT' ? current.gps : null) : requested;
  if (gps && (!reportingReady(vehicle,gps) || !gpsHours.safeParse(gps).success)) return null;
  if (!current) return action === 'PROPOSE' ? {
    action, vehicleId: vehicle.vehicleId, days, ...(gps ? {gps} : {}),
  } : null;
  const allowed = current.status === 'ACTIVE' ? action === 'END' :
    current.status === 'OUTGOING' ? action === 'CANCEL' : action === 'ACCEPT' || action === 'DECLINE';
  return allowed ? { action, agreementId: current.id, ...(gps ? {gps} : {}) } : null;
}
