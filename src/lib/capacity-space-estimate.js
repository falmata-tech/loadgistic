import {dateOnly,formatClockTime,formatWeekdayDate,todayDate} from './date-calendar.js';
import {capacityLoadLabel} from './capacity-load-preferences.js';

/**
 * A Partial percentage is an estimate only when a report exists.
 * @param {string | null | undefined} status
 * @param {number | null | undefined} percent
 * @param {string | null | undefined} reportedAt
 */
export function reportedSpacePercent(status,percent,reportedAt){
 return status==='PARTIAL'&&reportedAt&&typeof percent==='number'&&Number.isInteger(percent)&&percent>=1&&percent<=99?percent:null;
}

/** @param {string | null | undefined} status
 * @param {number | null | undefined} percent
 * @param {string | null | undefined} reportedAt
 */
export function availableSpacePercent(status,percent,reportedAt){
 return status==='FULL'?0:status==='EMPTY'?100:reportedSpacePercent(status,percent,reportedAt);
}

/** @param {number | null} percent
 * @param {string | null | undefined} preference
 */
export function emptyShipmentPreferenceLabel(percent,preference){
 return percent===100?capacityLoadLabel(preference):null;
}

/** Future space is a transporter estimate, not a confirmed Loadgistic booking. */
export function plannedSpaceSummary(reserved,t){
 if(!Number.isInteger(reserved)||reserved<0||reserved>100)return t('Future space estimate not reported');
 return t('Estimated space available: {percent}%',{percent:100-reserved});
}

export function routeReportTime(timestamp,locale){
 if(typeof timestamp!=='string'||!Number.isFinite(Date.parse(timestamp)))return '';
 return formatWeekdayDate(timestamp,locale,{time:true});
}

export function currentRouteSchedule(starts,ends,locale){
 const departure=routeReportTime(starts,locale),arrival=routeReportTime(ends,locale);
 if(!departure||!arrival||dateOnly(starts)||dateOnly(ends))return {sharedDate:'',departure,arrival};
 const zone='Africa/Addis_Ababa',start=new Date(starts),end=new Date(ends);
 if(todayDate(start,zone)!==todayDate(end,zone))return {sharedDate:'',departure,arrival};
 return {
  sharedDate:formatWeekdayDate(start,locale,{timeZone:zone}),
  departure:formatClockTime(start,locale,zone),
  arrival:formatClockTime(end,locale,zone),
 };
}
