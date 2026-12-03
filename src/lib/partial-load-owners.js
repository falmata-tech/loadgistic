export const partialLoadOwnerStates=['VERIFIED','UNVERIFIED','UNCONFIRMED'];
export const partialLoadTrustMessage='Use shared space only with a driver or transport provider you trust.';

export function partialLoadOwnerMessage(value,example=false){
 if(example&&!partialLoadOwnerStates.includes(value))return 'Example scenario. Other loads on this truck have verified shipment owners.';
 if(value==='VERIFIED')return 'Other tracked loads on this truck have verified shipment owners.';
 if(value==='UNVERIFIED')return 'One or more other loads have unverified shipment owners. Use this capacity at your own risk.';
 if(value==='UNCONFIRMED')return 'Loadgistic has no verified Tracking records for the other loads on this truck.';
 return '';
}
