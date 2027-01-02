export function commandStateLabel(state){return ({REQUESTED:'Waiting to send',DISPATCHING:'Sending…',DISPATCHED:'Sent · waiting for device',ACKNOWLEDGED:'Device confirmed',FAILED:'Failed',EXPIRED:'Expired',UNKNOWN:'Delivery not confirmed'})[state]||'Delivery not confirmed';}
const deviceAlerts = new Map([
 ['powerCut', 'GPS power disconnected'],
 ['tampering', 'GPS tamper alert'],
 ['powerOff', 'GPS power off'],
 ['gpsAntennaCut', 'GPS antenna alert'],
 ['removing', 'GPS removal alert'],
]);
export function gpsAlertLabel(value) { return deviceAlerts.get(value) || ''; }
export function telematicsAlarmLabel(value){
 return gpsAlertLabel(value) || ({sos:'SOS alert',overspeed:'Speed alert',vibration:'Vibration alert',lowBattery:'Low battery'})[value] || '';
}
