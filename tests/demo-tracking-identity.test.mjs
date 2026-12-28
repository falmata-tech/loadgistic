import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_TRACKING_SHIPMENT_ID,
  DEMO_TRACKING_LIVE_SHIPMENT_ID,
  demoTrackingLabel,
  isDemoTrackingShipment,
} from '../src/lib/demo-tracking-identity.js';

test('only the two reserved synthetic shipments carry an example marker', () => {
  assert.equal(isDemoTrackingShipment(DEMO_TRACKING_SHIPMENT_ID), true);
  assert.equal(isDemoTrackingShipment(DEMO_TRACKING_LIVE_SHIPMENT_ID), true);
  assert.equal(isDemoTrackingShipment('a641aca2-f550-4960-94a9-7c1de9e4cd56'), false);
  assert.equal(isDemoTrackingShipment(DEMO_TRACKING_SHIPMENT_ID.toUpperCase()), false);
  assert.equal(isDemoTrackingShipment(undefined), false);
});

test('shipment, event, proof and approval markers remain explicit', () => {
  assert.equal(demoTrackingLabel('shipment'), 'Example shipment');
  assert.equal(demoTrackingLabel('event'), 'Example update');
  assert.equal(demoTrackingLabel('proof'), 'Example proof');
  assert.equal(demoTrackingLabel('approval'), 'Example approval');
  assert.throws(() => demoTrackingLabel('truck'), /DEMO_TRACKING_LABEL_INVALID/);
});
