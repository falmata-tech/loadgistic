export const partialLoadOwnerStates=['VERIFIED','UNVERIFIED','UNCONFIRMED'];
export const partialLoadTrustMessage='Use shared space only with a transporter you trust.';

function partialLoadEvidenceState(value,example){
 // Verification describes saved Tracking evidence, including in the preview.
 return example&&!partialLoadOwnerStates.includes(value)?'UNCONFIRMED':value;
}

export function partialLoadOwnerMessage(value,example=false){
 value=partialLoadEvidenceState(value,example);
 if(value==='VERIFIED')return 'The logistics teams responsible for other tracked loads on this vehicle have verified business licenses.';
 if(value==='UNVERIFIED')return 'One or more other loads have unverified shipment owners. Use this capacity at your own risk.';
 if(value==='UNCONFIRMED')return 'Loadgistic has no verified Tracking records for the other loads on this vehicle.';
 return '';
}

export function partialLoadOwnerSummary(value,example=false){
 value=partialLoadEvidenceState(value,example);
 if(value==='VERIFIED')return 'Other loads · business licenses verified';
 if(value==='UNVERIFIED')return 'Other loads include unverified owners';
 if(value==='UNCONFIRMED')return 'Other loads not verified in Tracking';
 return '';
}
