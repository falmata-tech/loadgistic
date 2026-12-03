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

/** A transporter can update reserved space independently for each planned route. */
export function plannedSpaceSummary(reserved,t){
 if(!Number.isInteger(reserved)||reserved<0||reserved>100)return t('Reserved space not reported');
 if(reserved===100)return t('Fully reserved');
 return t('About {reserved}% reserved · {free}% available',{reserved,free:100-reserved});
}

export function routeReportTime(timestamp,locale){
 if(typeof timestamp!=='string'||!Number.isFinite(Date.parse(timestamp)))return '';
 return new Intl.DateTimeFormat(locale,{timeZone:'Africa/Addis_Ababa',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(timestamp));
}
