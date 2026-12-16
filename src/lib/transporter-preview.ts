// Public illustration only. These records have no account IDs, contact details,
// telemetry or relationship to the signed-in fleet and partner APIs.
export const transporterPreviewRoles = [
  { id: 'fleet', label: 'Multi Fleet Operator' },
  { id: 'owner', label: 'Single Owner Operator' },
  { id: 'driver', label: 'Self-Managed Driver' },
] as const;

export type PreviewRole = typeof transporterPreviewRoles[number]['id'];
export type PreviewVehicle = {
  number: string;
  model: string;
  configuration: string;
  driver: string;
  source: 'GPS' | 'MOBILE';
  sharing: 'multiple' | 'exclusive' | 'private';
  driverReports: boolean;
  space: number;
};

const fleet: PreviewVehicle[] = [
  { number: 'VEH-014', model: 'Isuzu FSR', configuration: 'Medium Box Truck', driver: 'Selam Bekele', source: 'GPS', sharing: 'multiple', driverReports: true, space: 45 },
  { number: 'VEH-018', model: 'Hino 500', configuration: 'Medium Stake Body Truck', driver: 'Abdi Yusuf', source: 'MOBILE', sharing: 'exclusive', driverReports: true, space: 25 },
  { number: 'VEH-021', model: 'Toyota Hiace', configuration: 'Cargo Van', driver: 'Muna Ali', source: 'MOBILE', sharing: 'private', driverReports: false, space: 100 },
];

export const transporterPreviewVehicles: Record<PreviewRole, PreviewVehicle[]> = {
  fleet,
  owner: [{ ...fleet[1], number: 'VEH-031', driver: 'Dawit Alemu' }],
  driver: [{ ...fleet[2], number: 'VEH-042', driver: 'Hana Tadesse', sharing: 'multiple', driverReports: true, space: 60 }],
};

const addis = { place_ref: 'preview-addis', label: 'Addis Ababa', lat: 9.03, lng: 38.74 };
const bishoftu = { place_ref: 'preview-bishoftu', label: 'Bishoftu', lat: 8.75, lng: 38.98 };
const mojo = { place_ref: 'preview-mojo', label: 'Mojo', lat: 8.59, lng: 39.12 };
const adama = { place_ref: 'preview-adama', label: 'Adama', lat: 8.54, lng: 39.27 };
const batu = { place_ref: 'preview-batu', label: 'Batu', lat: 7.94, lng: 38.72 };
const hawassa = { place_ref: 'preview-hawassa', label: 'Hawassa', lat: 7.05, lng: 38.49 };

const cityRuns = [
  { location: bishoftu, route: [addis, bishoftu, adama], planned: [adama, mojo, batu], preferred: [addis, mojo, hawassa], radius: 10 },
  { location: adama, route: [mojo, adama], planned: [adama, bishoftu, addis], preferred: [addis, bishoftu, adama], radius: 15 },
  { location: addis, route: [addis, mojo], planned: [mojo, bishoftu, addis], preferred: [addis, mojo, batu], radius: 10 },
];

export function previewCoverage(role: PreviewRole, vehicleIndex: number) {
  return cityRuns[role === 'driver' ? 2 : role === 'owner' ? 1 : vehicleIndex] ?? cityRuns[0];
}

export const previewPartners = ['Riftline Logistics', 'Meridian Freight Partners', 'Waymark Logistics'];

export const transporterPreviewCopy = {
  title: 'Fleet management and capacity sharing for transporters',
  description: 'Manage vehicles and drivers, report available cargo space, and choose which logistics partners see your routes and approximate locations.',
  headline: 'Manage your vehicles and share available space.',
  introduction: 'Assign drivers, report available cargo space, and keep your logistics partners up to date from one workspace.',
};
