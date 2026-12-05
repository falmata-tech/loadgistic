import test from 'node:test';
import assert from 'node:assert/strict';
import {CAPACITY_SHARING_CHOICES,capacitySharingMode,capacitySharingLabel} from '../src/lib/capacity-sharing.js';

test('retired email-only sharing is displayed as private and cannot be chosen again',()=>{
 assert.deepEqual(CAPACITY_SHARING_CHOICES.map(([mode])=>mode),['PRIVATE']);
 assert.equal(capacitySharingMode('EXCLUSIVE','OPEN'),'PRIVATE');
 assert.equal(capacitySharingMode('EXCLUSIVE','PRIVATE'),'PRIVATE');
 assert.equal(capacitySharingLabel('EXCLUSIVE'),'Your Dispatch Network');
 assert.equal(capacitySharingLabel('UNSHARED'),'Not shared');
 assert.equal(capacitySharingMode('UNSHARED','OPEN'),'UNSHARED');
 for(const mode of ['PUBLIC','BOTH'])assert.equal(capacitySharingLabel(mode),'Your Dispatch Network');
});
