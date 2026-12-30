// Shared copy only. The database resolves the actual documents and permissions.
export const customerLinkChecklist = {
  NATIONAL_ID: 'National ID',
  BUSINESS_LICENSE: 'Business license',
  BUSINESS_ADDRESS: 'Proof of business address',
  VEHICLE_AUTHORITY: 'Ownership or permission for this vehicle',
  FLEET_MINIMUM: 'At least 3 active vehicles with verified ownership or permission'
} as const;

export const customerLinkGuide = {
  location: 'Include the vehicle’s approximate location.',
  individual: 'Only Multi Fleet Operators can send customer links directly.',
  partner: 'Add a verified logistics team as the shipment owner to share tracking with your customer.',
  team: 'New customer links require approval of the owner’s national ID, business license and business address.',
  requirements: 'Direct links require a verified national ID, business license and business address, plus at least 3 verified active vehicles, including this one.',
  fleetDocuments: 'To send customer links, verify your national ID, business license, business address and at least 3 active vehicles.',
  soloVehicle: 'You can share your first vehicle while you drive it. Other vehicles need verified ownership or permission.',
  selfManaged: 'Verification is optional for your profile and vehicle.',
  vehicle: 'Verify ownership or permission to use this vehicle before sharing it with partners.',
  missing: 'Still needed for customer links',
  unavailable: 'Customer links are unavailable for this shipment. Refresh the shipment to check who manages tracking.',
  unloading: 'The assigned driver can ask Support to review the delivery photos if there is no shipment owner on Loadgistic.'
} as const;
