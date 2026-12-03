export function nextCapacitySetup({assigned,source,reported,hasOffer,canPublish,ownsVehicle,drives}){
  if(!assigned)return ownsVehicle?'Choose who will drive this vehicle':'Waiting for your vehicle assignment';
  if(!source)return ownsVehicle?'Choose Phone or GPS for this vehicle':'Waiting for the vehicle’s location source';
  if(!reported)return source==='GPS'?'Waiting for the first GPS report':drives?'Share your vehicle’s location from your phone':'Waiting for the assigned driver’s first Phone report';
  if(!hasOffer&&canPublish)return 'Publish available space and a Planned route';
  if(!hasOffer)return 'Waiting for the fleet owner to publish available space';
  return null;
}

export function capacitySetupSteps({assigned,source,reported,hasOffer}){
  return [
    {label:'Driver assigned',done:Boolean(assigned)},
    {label:'Location source selected',done:Boolean(source)},
    {label:'First location received',done:Boolean(reported)},
    {label:'Available space published',done:Boolean(hasOffer)},
  ];
}
