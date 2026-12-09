const captureUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readPhotoCaptureId(value:unknown){
 if(!value||typeof value!=='object'||!('captureId' in value)||typeof value.captureId!=='string'||!captureUuid.test(value.captureId))throw new Error('Could not start the camera. Please try again.');
 return value.captureId;
}
