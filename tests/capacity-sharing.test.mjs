import test from 'node:test';
import assert from 'node:assert/strict';
import {CAPACITY_SHARING_CHOICES,capacitySharingMode,capacitySharingLabel,partnerVehicleAccessLabel} from '../src/lib/capacity-sharing.js';

test('retired email-only sharing is displayed as private and cannot be chosen again',()=>{
 assert.deepEqual(CAPACITY_SHARING_CHOICES.map(([mode])=>mode),['PRIVATE']);
 assert.equal(capacitySharingMode('EXCLUSIVE','OPEN'),'PRIVATE');
 assert.equal(capacitySharingMode('EXCLUSIVE','PRIVATE'),'PRIVATE');
 assert.equal(capacitySharingLabel('EXCLUSIVE'),'Selected partners only');
 assert.equal(capacitySharingLabel('UNSHARED'),'Not shared');
 assert.equal(capacitySharingMode('UNSHARED','OPEN'),'UNSHARED');
 for(const mode of ['PRIVATE','PUBLIC','BOTH'])assert.equal(capacitySharingLabel(mode),'Selected partners only');
});

test('the partner picker reports effective grants and distinguishes paused exclusivity',()=>{
 const active={effective:true,exclusive:true};
 assert.equal(partnerVehicleAccessLabel(undefined,true),'Not shared');
 assert.equal(partnerVehicleAccessLabel(undefined,true,true),null);
 assert.equal(partnerVehicleAccessLabel({effective:false},true,true),null);
 assert.equal(partnerVehicleAccessLabel({effective:true},true,true),'Can see capacity');
 assert.equal(partnerVehicleAccessLabel({},true),'Not shared');
 assert.equal(partnerVehicleAccessLabel({...active,revoked_at:'2026-12-24'},true),'Not shared');
 assert.equal(partnerVehicleAccessLabel({...active,connection_accepted:false},true),'Not shared');
 assert.equal(partnerVehicleAccessLabel({effective:true},false),'Not shared');
 assert.equal(partnerVehicleAccessLabel({effective:true},true),'Can see capacity');
 assert.equal(partnerVehicleAccessLabel(active,true),'Exclusive share');
 assert.equal(partnerVehicleAccessLabel(active,false),'Exclusive share paused');
 assert.equal(partnerVehicleAccessLabel({...active,effective:false},true),'Exclusive share paused');
});
