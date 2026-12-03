import {formatWeekdayDate} from '../../../../src/lib/date-calendar.js';

// Tracking events, fleet telemetry and messages are displayed in the viewer's local clock.
export function formatDeviceDate(value:string,locale:string,time=true) {
 const timeZone=new Intl.DateTimeFormat().resolvedOptions().timeZone;
 return formatWeekdayDate(value,locale,{time,seconds:time,timeZone});
}
