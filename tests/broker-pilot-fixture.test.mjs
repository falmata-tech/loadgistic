import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyLocalBrokerPilot} from '../scripts/fixture-broker-pilot.mjs';

const fixture = name => JSON.parse(readFileSync(new URL(`../resources/fixtures/${name}.json`, import.meta.url)));

test('local broker examples add dated offers and review exceptions to the selected synthetic records', () => {
  const {tables} = fixture('managed-market');
  const pilot = fixture('local-broker-pilot');
  const result = applyLocalBrokerPilot(tables, pilot);
  assert.equal(result.capacities.length, tables.capacities.length);
  assert.equal(result.capacities.filter(row => row.journey_start_at && row.journey_end_at).length, 2);
  assert.equal(tables.capacities.some(row => row.journey_start_at), false);
  assert.deepEqual(result.verification_requests.slice(-2).map(row => row.status), ['PENDING', 'APPROVED']);
  const expired = result.verification_requests.at(-1);
  assert.ok(Date.parse(expired.reviewed_at) < Date.parse(expired.expires_on));
  const driver = result.driver_permissions.find(row => row.user_id === pilot.driverAccess[0].userId);
  assert.equal(driver.can_manage_capacity, 0);
  assert.equal(driver.can_manage_tracking, 1);
  assert.throws(() => applyLocalBrokerPilot(tables, {
    ...pilot, journeys: [{...pilot.journeys[0], vehicle_id: 'unknown'}]
  }), /JOURNEY_DRIFT/);
  assert.throws(() => applyLocalBrokerPilot(tables, {
    ...pilot, driverAccess: [{...pilot.driverAccess[0], vehicleId: 'unknown'}]
  }), /ASSIGNMENT_DRIFT/);
});
