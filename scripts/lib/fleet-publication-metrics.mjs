// Fixed diagnostic phases and scalars only; never emit request URLs or identities.
const phases=new Set(['SIGNUP','FIRST_TRUCK','EMPLOYEE_ASSIGNMENT','FIRST_CAPACITY','REASSIGNMENT','DRIVER_OFFBOARD','COMPLETE','DRAFT_READY','DRAFT_CLICK_STARTED','DRAFT_CLICK_RESOLVED','DRAFT_ACK','DRAFT_UI','DRAFT_DB','DRAFT_FINALLY']);
const bounded=(value,max)=>Number.isSafeInteger(value)&&value>=0&&value<=max?value:null;
export function parseFleetPublicationMetrics(value){
 if(!value||!phases.has(value.phase))return null;
 if(value.project!==undefined&&!['desktop-chromium','mobile-chromium'].includes(value.project))return null;
 const result={...(value.project?{project:value.project}:{}),phase:value.phase,elapsedMs:bounded(value.elapsedMs,600000),phaseElapsedMs:bounded(value.phaseElapsedMs,600000),requestCount:bounded(value.requestCount,10),responseCount:bounded(value.responseCount,10),responseStatus:Number.isInteger(value.responseStatus)&&value.responseStatus>=100&&value.responseStatus<=599?value.responseStatus:null};
 for(const field of ['transportFailed','buttonVisible','buttonEnabled'])result[field]=typeof value[field]==='boolean'?value[field]:null;
 result.publication=['LIVE','DRAFT','UNAVAILABLE'].includes(value.publication)?value.publication:'UNAVAILABLE';
 return result;
}
