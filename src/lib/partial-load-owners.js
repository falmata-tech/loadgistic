export const partialLoadOwnerStates=['VERIFIED','UNVERIFIED','UNCONFIRMED'];
export const partialLoadTrustMessage='Use shared space only with a driver or transport provider you trust.';

export function partialLoadOwnerMessage(value,example=false){
 // Verification describes saved Tracking evidence, including in the preview.
 if(example&&!partialLoadOwnerStates.includes(value))value='UNCONFIRMED';
 if(value==='VERIFIED')return 'Other tracked loads on this vehicle have verified shipment owners.';
 if(value==='UNVERIFIED')return 'One or more other loads have unverified shipment owners. Use this capacity at your own risk.';
 if(value==='UNCONFIRMED')return 'Loadgistic has no verified Tracking records for the other loads on this vehicle.';
 return '';
}
