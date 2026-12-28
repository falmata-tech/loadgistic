// Public illustration only. These records have no account IDs, contact details,
// telemetry or relationship to the signed-in fleet and partner APIs.
export const transporterPreviewRoles = [
  { id: 'fleet', label: 'Multi Fleet Operator' },
  { id: 'owner', label: 'Solo Owner Operator' },
  { id: 'driver', label: 'Self-Managed Driver' },
] as const;

export type PreviewRole = typeof transporterPreviewRoles[number]['id'];
export type PreviewVehicle = {
  number: string;
  model: string;
  configuration: string;
  driver: string;
  source: 'GPS' | 'MOBILE';
  gpsLabel?: string;
  sharing: 'multiple' | 'exclusive' | 'private';
  driverReports: boolean;
  space: number;
};

const fleet: PreviewVehicle[] = [
  { number: 'VEH-014', model: 'Isuzu FSR', configuration: 'Medium Box Truck', driver: 'Selam Bekele', source: 'GPS', gpsLabel: 'Fleet GPS 01', sharing: 'multiple', driverReports: true, space: 45 },
  { number: 'VEH-018', model: 'Hino 500', configuration: 'Medium Stake Body Truck', driver: 'Abdi Yusuf', source: 'MOBILE', sharing: 'exclusive', driverReports: true, space: 25 },
  { number: 'VEH-021', model: 'Toyota Hiace', configuration: 'Cargo van', driver: 'Muna Ali', source: 'MOBILE', sharing: 'private', driverReports: false, space: 100 },
];

export const transporterPreviewVehicles: Record<PreviewRole, PreviewVehicle[]> = {
  fleet,
  owner: [{ ...fleet[1], number: 'VEH-031', configuration:'Medium Box Truck', space:65, driver: 'Dawit Alemu' }],
  driver: [{ ...fleet[2], number: 'VEH-042', driver: 'Hana Tadesse', sharing: 'multiple', driverReports: true, space: 60 }],
};

const addis = { place_ref: 'preview-addis', label: 'Addis Ababa', lat: 9.03, lng: 38.74 };
const bishoftu = { place_ref: 'preview-bishoftu', label: 'Bishoftu', lat: 8.75, lng: 38.98 };
const mojo = { place_ref: 'preview-mojo', label: 'Mojo', lat: 8.59, lng: 39.12 };
const adama = { place_ref: 'preview-adama', label: 'Adama', lat: 8.54, lng: 39.27 };
const batu = { place_ref: 'preview-batu', label: 'Batu', lat: 7.94, lng: 38.72 };
const hawassa = { place_ref: 'preview-hawassa', label: 'Hawassa', lat: 7.05, lng: 38.49 };

const assela = { place_ref:'preview-assela', label:'Asella', lat:7.95, lng:39.14 };
const driverArea = [
  { place_ref:'preview-holeta', label:'Holeta', lat:9.06, lng:38.50 },
  { place_ref:'preview-sululta', label:'Sululta', lat:9.18, lng:38.75 },
  { place_ref:'preview-sendafa', label:'Sendafa', lat:9.15, lng:39.03 },
  bishoftu,
  { place_ref:'preview-sebeta', label:'Sebeta', lat:8.91, lng:38.62 },
];

const cityRuns = [
  { location: bishoftu, route: [addis, bishoftu, adama], planned: [adama, mojo, batu], preferred: [addis, mojo, hawassa], radius: 10 },
  { location: adama, route: [mojo, adama, assela], planned: [assela, adama, bishoftu, addis], preferred: [addis, bishoftu, adama], radius: 20 },
  { location: addis, route: [addis, bishoftu, mojo], planned: [mojo, bishoftu, addis], preferred: [addis, mojo, batu], radius: 10 },
];

export function previewCoverage(role: PreviewRole, vehicleIndex: number) {
  if(role==='driver')return {...cityRuns[2],preferred:driverArea};
  return cityRuns[role==='owner'?1:vehicleIndex] ?? cityRuns[0];
}

// Use the next calendar day in EAT, including when the device uses another zone.
export function previewSchedule(now:number, index:number) {
  const hour = 3_600_000;
  const tomorrow = new Date(now + 27 * hour).toISOString().slice(0,10);
  return {
    starts:new Date(now-hour).toISOString(),
    ends:new Date(now+hour).toISOString(),
    plannedStarts:tomorrow+'T08:30:00+03:00',
    plannedEnds:tomorrow+'T12:30:00+03:00',
    updated:new Date(now - (index + 1) * 5 * 60_000).toISOString(),
  };
}

export const previewReservedPercent = 40;
export function previewSpaceStatus(space:number) {
  return space===100?'EMPTY':space===0?'FULL':'PARTIAL';
}
export function previewShareCount(vehicle:PreviewVehicle) {
  return vehicle.sharing==='multiple'?2:vehicle.sharing==='exclusive'?1:0;
}
export const previewPartners = ['Riftline Logistics', 'Meridian Freight Partners', 'Waymark Logistics'];

export function previewRole(value: unknown): PreviewRole {
  return transporterPreviewRoles.find(role => role.id === value)?.id ?? 'fleet';
}

// Both directions of the preview use the same recipients, in fixture order.
export function previewPartnerStatus(vehicle: PreviewVehicle, partnerIndex: number) {
  const count = previewShareCount(vehicle);
  if (partnerIndex < 0 || partnerIndex >= count) return 'Not shared' as const;
  return count === 1 ? 'Exclusive share' as const : 'Can see capacity' as const;
}

export function previewPartnerAccess(role: PreviewRole) {
  return previewPartners.map((name, index) => {
    const vehicles = transporterPreviewVehicles[role].map(vehicle => ({
      vehicle,
      status: previewPartnerStatus(vehicle, index),
    }));
    return { name, vehicleCount: vehicles.filter(row => row.status !== 'Not shared').length, vehicles };
  });
}

export const transporterPreviewCopy = {
  title: 'Fleet management and capacity sharing for transporters',
  description: 'Manage vehicles and drivers, report available cargo space, and choose which logistics partners see your routes and approximate locations.',
  headline: 'Manage your fleet on one map',
  introduction: 'Select a vehicle to check its driver, update available space and choose who sees it.',
  driverHeadline: 'Share available space on your route',
  driverIntroduction: 'Report available space, plan your next trip and choose which partners see your updates.',
  directoryHeadline: 'Discover logistics providers on your routes',
  directoryIntroduction: 'Search by city, route or service to find freight brokers, forwarders and third-party logistics providers.',
};
