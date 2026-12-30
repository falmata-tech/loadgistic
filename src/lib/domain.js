export const USER_ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  SUPPORT: 'SUPPORT',
  SHIPPER: 'SHIPPER',
  RECEIVER: 'RECEIVER',
  TRANSPORTER: 'TRANSPORTER',
  DRIVER: 'DRIVER'
});

export const SUPPORT_CATEGORIES = Object.freeze({
  ACCOUNT: 'ACCOUNT',
  PAYMENT: 'PAYMENT',
  VERIFICATION: 'VERIFICATION',
  LOAD_TRACKING: 'LOAD_TRACKING',
  CAPACITY: 'CAPACITY',
  GPS_SETUP: 'GPS_SETUP',
  OTHER: 'OTHER'
});

export function validateSupportCategory(category) {
  const value=String(category||'').trim().toUpperCase();
  if (!Object.values(SUPPORT_CATEGORIES).includes(value)) throw new Error('INVALID_SUPPORT_CATEGORY');
  return value;
}

export function validateSupportMessage(body) {
  const value=String(body||'').trim();
  if (!value) throw new Error('SUPPORT_MESSAGE_REQUIRED');
  if (value.length>2000) throw new Error('SUPPORT_MESSAGE_TOO_LONG');
  return value;
}

export function normalizePrivateContactEmail(value) {
  const email=String(value||'').trim().toLowerCase();
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('INVALID_PRIVATE_CONTACT_EMAIL');
  return email;
}

export function normalizeOptionalCallbackPhone(value) {
  const phone=String(value||'').trim();
  if(!phone)return null;
  if(phone.length>30||!/^\+?[0-9][0-9 ()-]{6,28}$/.test(phone))throw new Error('INVALID_CALLBACK_PHONE');
  return phone;
}

export const SERVICE_MODES = Object.freeze({
  FREIGHT: 'FREIGHT'
});

export const DISTRIBUTION_MODES = Object.freeze({
  DIRECT_TO_PROVIDER: 'DIRECT_TO_PROVIDER',
  SAVED_PARTNERS: 'SAVED_PARTNERS',
  OPEN_MARKET: 'OPEN_MARKET'
});

export function isPendingDirectRequest({ distributionMode, commercialStatus, operationalStatus }) {
  return distributionMode === DISTRIBUTION_MODES.DIRECT_TO_PROVIDER
    && commercialStatus === 'SENT'
    && ['POSTED', 'SENT'].includes(operationalStatus);
}

export const PRICE_MODES = Object.freeze({
  FIXED_PRICE: 'FIXED_PRICE',
  QUOTE_REQUESTED: 'QUOTE_REQUESTED',
  TARGET_PRICE: 'TARGET_PRICE'
});

export const CAPACITY_STATUSES = Object.freeze({
  EMPTY: 'EMPTY',
  PARTIAL: 'PARTIAL',
  OFF_DUTY: 'OFF_DUTY'
});

export const MOVEMENT_SCOPES = Object.freeze({
  LOCAL: 'LOCAL',
  INTERCITY: 'INTERCITY',
  BOTH: 'BOTH'
});

export const FREIGHT_TRANSITIONS = Object.freeze({
  POSTED: ['CONTACTED', 'WITHDRAWN', 'CANCELLED'],
  SENT: ['CONTACTED', 'DECLINED', 'CANCELLED'],
  CONTACTED: ['AGREED', 'DECLINED', 'CANCELLED'],
  AGREED: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['IN_TRANSIT', 'ISSUE', 'ON_HOLD', 'CANCELLED'],
  IN_TRANSIT: ['DELIVERED', 'ISSUE', 'ON_HOLD'],
  DELIVERED: ['COMPLETED'],
  ON_HOLD: ['ASSIGNED', 'IN_TRANSIT', 'CANCELLED'],
  ISSUE: ['IN_TRANSIT', 'ON_HOLD', 'CANCELLED'],
  COMPLETED: [],
  DECLINED: [],
  WITHDRAWN: [],
  CANCELLED: []
});

export function normalizeEtb(value) {
  if (value === '' || value === null || value === undefined) return null;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) throw new Error('INVALID_ETB_AMOUNT');
  return Math.round(amount * 100);
}

export function formatEtb(minor) {
  if (minor === null || minor === undefined) return null;
  return `ETB ${(minor / 100).toLocaleString('en-US', { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function validatePriceMode({ priceMode, priceEtb, targetPriceEtb }) {
  if (!Object.values(PRICE_MODES).includes(priceMode)) throw new Error('INVALID_PRICE_MODE');
  if (priceMode === PRICE_MODES.FIXED_PRICE && normalizeEtb(priceEtb) === null) {
    throw new Error('FIXED_PRICE_REQUIRED');
  }
  if (priceMode === PRICE_MODES.TARGET_PRICE && normalizeEtb(targetPriceEtb) === null) {
    throw new Error('TARGET_PRICE_REQUIRED');
  }
  return {
    priceMinor: priceMode === PRICE_MODES.FIXED_PRICE ? normalizeEtb(priceEtb) : null,
    targetMinor: priceMode === PRICE_MODES.TARGET_PRICE ? normalizeEtb(targetPriceEtb) : null
  };
}

export function validateCapacity(status) {
  if (!Object.values(CAPACITY_STATUSES).includes(status)) throw new Error('INVALID_CAPACITY_STATUS');
  if (status === CAPACITY_STATUSES.EMPTY) return 100;
  if (status === CAPACITY_STATUSES.OFF_DUTY) return 0;
  // The current SQLite adapter still has a non-null legacy percentage column.
  // Partial is a categorical product signal; this private placeholder is never
  // requested from a Driver or exposed as remaining-space information.
  return 50;
}

export function validateAcceptedLoads(status, acceptedLoads) {
  if (status === CAPACITY_STATUSES.OFF_DUTY) return { acceptsFullLoad: false, acceptsPartialLoad: false };
  if (status === CAPACITY_STATUSES.PARTIAL) return { acceptsFullLoad: false, acceptsPartialLoad: true };
  if (acceptedLoads === 'FTL') return { acceptsFullLoad: true, acceptsPartialLoad: false };
  if (acceptedLoads === 'PTL') return { acceptsFullLoad: false, acceptsPartialLoad: true };
  if (acceptedLoads === 'BOTH') return { acceptsFullLoad: true, acceptsPartialLoad: true };
  throw new Error('ACCEPTED_LOADS_REQUIRED');
}

export function validateCapacityServiceRadius(value) {
  const radius=Number(value);
  if (!Number.isInteger(radius) || radius < 10 || radius > 50) throw new Error('INVALID_CAPACITY_RADIUS');
  return radius;
}

export function validateFreightLoadType(serviceMode, loadType) {
  if (serviceMode !== SERVICE_MODES.FREIGHT) throw new Error('INVALID_SERVICE_MODE');
  if (!['FTL','PTL'].includes(loadType)) throw new Error('FREIGHT_LOAD_TYPE_REQUIRED');
  return loadType;
}

export function validateMovementScope(value, { allowBoth = false } = {}) {
  const allowed = allowBoth
    ? [MOVEMENT_SCOPES.LOCAL, MOVEMENT_SCOPES.INTERCITY, MOVEMENT_SCOPES.BOTH]
    : [MOVEMENT_SCOPES.LOCAL, MOVEMENT_SCOPES.INTERCITY];
  if (!allowed.includes(value)) throw new Error('INVALID_MOVEMENT_SCOPE');
  return value;
}

export function validateServiceRadius(value) {
  const radius = Number(value);
  if (!Number.isInteger(radius) || radius < 5 || radius > 100) {
    throw new Error('INVALID_SERVICE_RADIUS');
  }
  return radius;
}

export function distanceBetweenKm(first, second) {
  const lat1 = Number(first?.lat);
  const lng1 = Number(first?.lng);
  const lat2 = Number(second?.lat);
  const lng2 = Number(second?.lng);
  if (![lat1,lng1,lat2,lng2].every(Number.isFinite)) return null;
  const toRadians = value => value * Math.PI / 180;
  const earthRadiusKm = 6371;
  const deltaLat = toRadians(lat2-lat1);
  const deltaLng = toRadians(lng2-lng1);
  const a = Math.sin(deltaLat/2) ** 2
    + Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(deltaLng/2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}

export function pointInServiceArea(point, area) {
  const distance = distanceBetweenKm(point,{lat:area?.center_lat,lng:area?.center_lng});
  return distance !== null && distance <= Number(area?.radius_km);
}

export function serviceAreasOverlap(first, second) {
  const distance = distanceBetweenKm(
    {lat:first?.center_lat,lng:first?.center_lng},
    {lat:second?.center_lat,lng:second?.center_lng}
  );
  return distance !== null && distance <= Number(first?.radius_km) + Number(second?.radius_km);
}

export function canTransition(serviceMode, currentStatus, nextStatus) {
  if (serviceMode !== SERVICE_MODES.FREIGHT) return false;
  return Boolean(FREIGHT_TRANSITIONS[currentStatus]?.includes(nextStatus));
}

export function assertTransition(serviceMode, currentStatus, nextStatus) {
  if (!canTransition(serviceMode, currentStatus, nextStatus)) {
    const error = new Error('INVALID_STATUS_TRANSITION');
    error.currentStatus = currentStatus;
    error.nextStatus = nextStatus;
    throw error;
  }
}

export function nextStatuses(serviceMode, currentStatus) {
  if (serviceMode !== SERVICE_MODES.FREIGHT) return [];
  return FREIGHT_TRANSITIONS[currentStatus] || [];
}

export function capacityFreshness(updatedAt, expiresAt, freshHours = 12) {
  const now = Date.now();
  const updated = new Date(updatedAt).getTime();
  const expires = expiresAt ? new Date(expiresAt).getTime() : Number.POSITIVE_INFINITY;
  if (Number.isFinite(expires) && now >= expires) return 'EXPIRED';
  if (now - updated <= freshHours * 60 * 60 * 1000) return 'FRESH';
  return 'UPDATE_NEEDED';
}

export function capacitySignalFreshness(status, updatedAt, availableAgainDate, freshHours = 12, todayDate = null) {
  return capacityFreshness(updatedAt,null,freshHours);
}

export const CAPACITY_UPDATE_STAGES = Object.freeze({
  TODAY:'TODAY',
  FEW_DAYS:'FEW_DAYS',
  WEEK:'WEEK',
  MONTH:'MONTH',
  OLDER:'OLDER',
  UNKNOWN:'UNKNOWN'
});

export function capacityUpdateStage(updatedAt, now = Date.now()) {
  if(updatedAt===null||updatedAt===undefined||String(updatedAt).trim()==='')return CAPACITY_UPDATE_STAGES.UNKNOWN;
  const updated=new Date(updatedAt).getTime();
  const current=now instanceof Date?now.getTime():new Date(now).getTime();
  if(!Number.isFinite(updated)||!Number.isFinite(current))return CAPACITY_UPDATE_STAGES.UNKNOWN;
  const age=Math.max(0,current-updated);
  const day=24*60*60*1000;
  if(age<day)return CAPACITY_UPDATE_STAGES.TODAY;
  if(age<4*day)return CAPACITY_UPDATE_STAGES.FEW_DAYS;
  if(age<8*day)return CAPACITY_UPDATE_STAGES.WEEK;
  if(age<31*day)return CAPACITY_UPDATE_STAGES.MONTH;
  return CAPACITY_UPDATE_STAGES.OLDER;
}

export function capacityUpdatePresentation(updatedAt,{kind='capacity',now=Date.now()}={}) {
  const stage=capacityUpdateStage(updatedAt,now);
  const subject=kind==='location'?'Location':'Capacity';
  const updated=updatedAt===null||updatedAt===undefined||String(updatedAt).trim()===''?Number.NaN:new Date(updatedAt).getTime();
  const current=now instanceof Date?now.getTime():new Date(now).getTime();
  const days=Number.isFinite(updated)&&Number.isFinite(current)?Math.max(0,Math.floor((current-updated)/(24*60*60*1000))):null;
  const label=stage===CAPACITY_UPDATE_STAGES.TODAY?`${subject} updated today`
    :stage===CAPACITY_UPDATE_STAGES.FEW_DAYS?`${subject} updated ${Math.max(1,days)} ${Math.max(1,days)===1?'day':'days'} ago`
    :stage===CAPACITY_UPDATE_STAGES.WEEK?`${subject} updated within the past week`
    :stage===CAPACITY_UPDATE_STAGES.MONTH?`${subject} updated within the past month`
    :stage===CAPACITY_UPDATE_STAGES.OLDER?`${subject} last updated over a month ago`
    :`${subject} update unavailable`;
  return {
    stage,
    label,
    confirmAvailability:kind==='capacity'&&[CAPACITY_UPDATE_STAGES.WEEK,CAPACITY_UPDATE_STAGES.MONTH,CAPACITY_UPDATE_STAGES.OLDER,CAPACITY_UPDATE_STAGES.UNKNOWN].includes(stage),
    lastReported:kind==='location'&&![CAPACITY_UPDATE_STAGES.TODAY,CAPACITY_UPDATE_STAGES.FEW_DAYS].includes(stage)
  };
}

// The reporting workspace knows the authorized observation time. Dispatch
// receives only the server's presentation. A missing time is unknown.
export function locationOutOfDate(updatedAt, now = Date.now()) {
  const report=capacityUpdatePresentation(updatedAt,{kind:'location',now});
  return report.stage!==CAPACITY_UPDATE_STAGES.UNKNOWN && report.lastReported;
}

export const CAPACITY_EXPIRY_WARNING_HOURS = 2;
export const LOAD_BOARD_GRACE_DAYS = 2;

export function capacityExpiryState(expiresAt, now = Date.now(), warningHours = CAPACITY_EXPIRY_WARNING_HOURS) {
  const expires = new Date(expiresAt).getTime();
  const current = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (!Number.isFinite(expires) || !Number.isFinite(current)) return 'UNKNOWN';
  if (current >= expires) return 'EXPIRED';
  return expires - current <= warningHours * 60 * 60 * 1000 ? 'EXPIRING' : 'CURRENT';
}

export function loadBoardDeadlineState(deliveryDate, todayDate, graceDays = LOAD_BOARD_GRACE_DAYS) {
  if (!deliveryDate) return 'CURRENT';
  const deadline = Date.parse(`${deliveryDate}T00:00:00.000Z`);
  const today = Date.parse(`${todayDate}T00:00:00.000Z`);
  if (!Number.isFinite(deadline) || !Number.isFinite(today)) return 'UNKNOWN';
  if (today <= deadline) return 'CURRENT';
  return today <= deadline + graceDays * 86_400_000 ? 'PAST_DUE' : 'EXPIRED';
}

export function capacityLabel(status) {
  if (status === CAPACITY_STATUSES.EMPTY) return 'Empty';
  if (status === CAPACITY_STATUSES.OFF_DUTY) return 'Off duty · Not shown';
  return 'Partial';
}

export function roleCanCreateShipment(role) {
  return role === USER_ROLES.SHIPPER || role === USER_ROLES.RECEIVER;
}

export function roleCanPublishCapacity(role) {
  return role === USER_ROLES.TRANSPORTER || role === USER_ROLES.DRIVER || role === USER_ROLES.ADMIN;
}

export function roleCanBrowseLoads(role) {
  return role === USER_ROLES.TRANSPORTER || role === USER_ROLES.DRIVER || role === USER_ROLES.ADMIN;
}

export function statusLabel(value) {
  const labels = {
    PROVIDER_PROFILE: 'Transporter profile',
    TO_PICKUP: 'Going to pickup',
    IN_TRANSIT: 'En route'
  };
  const normalized = String(value || '').toUpperCase();
  if (labels[normalized]) return labels[normalized];
  return String(value || '')
    .toLowerCase()
    .split('_')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Recovery never rewinds terminal Tracking or changes location consent. */
export function trackingRecoveryActions(status){
  return ['CREATED','TO_PICKUP','LOADING','IN_TRANSIT','UNLOADING','ISSUE'].includes(status)
    ?['CORRECT','REASSIGN','CANCEL']:[];
}

/** Four-field private callback request; this is not a shipment or public demand. */
export function validateTransportRequest(input) {
  if(!input||typeof input!=='object')throw new Error('INVALID_TRANSPORT_REQUEST');
  const field=(value,max)=>{
    if(typeof value!=='string'||value.length>max||/[\u0000-\u001f\u007f]/.test(value))throw new Error('INVALID_TRANSPORT_REQUEST');
    const text=value.trim();if(!text)throw new Error('INVALID_TRANSPORT_REQUEST');return text;
  };
  const name=field(input.name,100),origin=field(input.origin,160),destination=field(input.destination,160);
  const rawPhone=field(input.phone,30);
  if(!/^\+?[0-9 ()-]+$/.test(rawPhone))throw new Error('INVALID_TRANSPORT_REQUEST');
  const phone=rawPhone.replace(/[ ()-]/g,'');
  if(!/^\+?[0-9]{7,15}$/.test(phone))throw new Error('INVALID_TRANSPORT_REQUEST');
  if(typeof input.requestId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId))throw new Error('INVALID_TRANSPORT_REQUEST');
  return {requestId:input.requestId.toLowerCase(),name,origin,destination,phone};
}

export function validateTransportFollowUp(input) {
  const status=String(input.status||'');
  // Offline triage permits correcting or reopening any retained request.
  if(!['NEW','CONTACTED','CLOSED'].includes(status)||!Number.isSafeInteger(input.version)||input.version<1||input.version>2147483646)throw new Error('INVALID_TRANSPORT_FOLLOW_UP');
  const note=typeof input.note==='string'?input.note:'';
  if(note.length>1000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(note))throw new Error('INVALID_TRANSPORT_FOLLOW_UP');
  return {status,note:note.trim(),version:input.version};
}


export function validateTransportMessage(input) {
  const id=String(input?.messageId||'');
  const body=typeof input?.body==='string'?input.body.trim():'';
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||!body||body.length>2000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(body))throw new Error('INVALID_TRANSPORT_MESSAGE');
  return {messageId:id,body};
}
