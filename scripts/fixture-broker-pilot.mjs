export function applyLocalBrokerPilot(tables, pilot) {
  if (pilot.version !== 1 || pilot.scope !== 'LOCAL_FIXTURES') {
    throw new Error('LOCAL_BROKER_PILOT_VERSION_INVALID');
  }

  const journeys = new Map();
  for (const journey of pilot.journeys) {
    const capacity = tables.capacities.find(row => row.id === journey.id);
    if (!capacity || capacity.vehicle_id !== journey.vehicle_id || capacity.availability_geometry !== 'ROUTE' ||
      !(Date.parse(journey.journey_start_at) < Date.parse(journey.journey_end_at))) {
      throw new Error('LOCAL_BROKER_PILOT_JOURNEY_DRIFT');
    }
    journeys.set(journey.id, {
      journey_start_at: journey.journey_start_at,
      journey_end_at: journey.journey_end_at
    });
  }

  const requestIds = new Set(tables.verification_requests.map(row => row.id));
  for (const request of pilot.documents) {
    const vehicle = tables.vehicles.find(row => row.id === request.subject_id);
    const isOwner = vehicle && tables.memberships.some(member => member.organization_id === vehicle.organization_id &&
      member.user_id === request.submitted_by && member.membership_role === 'OWNER');
    if (requestIds.has(request.id) || request.subject_type !== 'VEHICLE' || !isOwner) {
      throw new Error('LOCAL_BROKER_PILOT_DOCUMENT_DRIFT');
    }
    requestIds.add(request.id);
  }

  const access = new Map();
  for (const driver of pilot.driverAccess) {
    if (!tables.driver_vehicle_assignments.some(row => row.active && row.driver_user_id === driver.userId &&
      row.vehicle_id === driver.vehicleId) || !tables.driver_permissions.some(row => row.user_id === driver.userId)) {
      throw new Error('LOCAL_BROKER_PILOT_ASSIGNMENT_DRIFT');
    }
    access.set(driver.userId, {can_manage_capacity: driver.canManageCapacity, can_manage_tracking: driver.canManageTracking});
  }

  return {
    ...tables,
    capacities: tables.capacities.map(row => journeys.has(row.id) ? {...row, ...journeys.get(row.id)} : row),
    verification_requests: [...tables.verification_requests, ...pilot.documents],
    driver_permissions: tables.driver_permissions.map(row => access.has(row.user_id) ? {...row, ...access.get(row.user_id)} : row)
  };
}
