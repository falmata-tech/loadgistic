// Illustrative shortlists for the signed-out map only. A real team's groups
// are explicit memberships, never inferred from a vehicle's body.
export const exampleDispatchGroups = [
  {id:'',label:'All vehicles'},
  {id:'express',label:'Express parcels'},
  {id:'freight',label:'Direct freight'},
  {id:'depot',label:'Depot transfers'},
];

export const exampleGroupVehicles = {
  '':[],
  express:['Courier motorcycle','Courier car','Cargo van'],
  freight:['Pickup trucks','Cargo vans','Trucks'],
  depot:['Cargo vans','Box trucks','Dry van trailers'],
};

export function isExampleDispatchGroup(value) {
  return exampleDispatchGroups.some(row=>row.id===value);
}

// A van can take a parcel directly, make a depot transfer or carry a complete
// delivery run. Shortlists overlap by design. They never reserve vehicles.
export function matchesExampleDispatchGroup(group,configuration) {
  if(group==='')return true;
  if(typeof configuration!=='string'||!configuration)return false;
  const van=configuration==='Cargo van';
  switch(group){
    case 'express':return van||configuration==='Courier motorcycle'||configuration==='Courier car';
    case 'depot':return van||configuration.endsWith(' Box Truck')||configuration==='Tractor + Dry Van Trailer';
    case 'freight':return van||configuration==='Pickup truck'||configuration==='Pickup stake body'
      ||configuration.endsWith(' Truck')||configuration==='Heavy Rigid Stake Body Truck + Trailer'
      ||configuration==='Tractor + Dry Van Trailer';
    default:return false;
  }
}

export function filterExampleDispatchGroup(rows,group) {
  return rows.filter(row=>matchesExampleDispatchGroup(group,row.cargo_configuration??row.configuration));
}

// The preview uses the selected vehicle's report. A shortlist can suggest
// what to check, but it cannot make a commitment on behalf of a driver.
export function previewAssignmentCheck(group,use,partial=false) {
  if (use==='EXCLUSIVE' && partial) return 'Confirm full-load availability before assigning.';
  if (group==='depot') return 'Check the depot, handover time and next leg.';
  if (group==='express') return 'Confirm parcel size and weight with the driver.';
  if (use==='EXCLUSIVE') return 'Confirm the pickup time and the full route.';
  if (use==='SHARED') return 'Check remaining space and delivery order.';
  return 'Check space and pickup time.';
}

// Describe the work before the equipment. These are sample handoff points
// scoped to the selected demo city, never a saved stop or a real address.
export const exampleWorkflowDescriptions = {
  '': '',
  express: 'Check pickup slots and pin the delivery stop.',
  depot: 'Check depot status and plan the handover.',
  freight: 'Match the route and choose shared or exclusive use.',
};
export function previewStopChoices(group) {
  if (group === 'express') return ['Market entrance', 'Customer reception'];
  if (group === 'depot') return ['Main depot', 'Consolidation point'];
  return [];
}
