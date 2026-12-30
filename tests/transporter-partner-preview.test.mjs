import assert from 'node:assert/strict';
import test from 'node:test';
import {previewPartnerAccess,previewPartners,previewPartnerStatus,previewRole,previewShareCount,transporterPreviewVehicles} from '../src/lib/transporter-preview.ts';
import {directoryCriteria,logisticsDirectoryFilters,logisticsDirectoryHref} from '../src/lib/logistics-directory-links.ts';

test('each partner sees the same vehicles as the corresponding sharing controls',()=>{
  for(const [role,counts] of Object.entries({fleet:[2,1,0],owner:[1,0,0],driver:[1,1,0]})){
    const partners=previewPartnerAccess(role);
    assert.deepEqual(partners.map(row=>row.name),previewPartners);
    assert.deepEqual(partners.map(row=>row.vehicleCount),counts);
    for(const vehicle of transporterPreviewVehicles[role]){
      const states=partners.map((partner,index)=>{
        const row=partner.vehicles.find(item=>item.vehicle.number===vehicle.number);
        assert.equal(row.vehicle,vehicle);
        assert.equal(row.status,previewPartnerStatus(vehicle,index));
        return row.status;
      });
      assert.equal(states.filter(status=>status!=='Not shared').length,previewShareCount(vehicle));
      assert.equal(states.filter(status=>status==='Exclusive share').length,vehicle.sharing==='exclusive'?1:0);
    }
  }
  assert.deepEqual(previewPartnerAccess('fleet')[0].vehicles.map(row=>row.status),['Can see capacity','Exclusive share','Not shared']);
});

test('only valid preview roles survive directory navigation and never participate in matching',()=>{
  for(const role of ['owner','driver']){
    const query={role,q:'Freight',services:'Freight brokerage'};
    const filters=logisticsDirectoryFilters(query,{preview:true});
    const path=logisticsDirectoryHref('/for-transporters/logistics-providers',filters);
    const next=new URL(path,'https://loadgistic.com');
    assert.equal(previewRole(next.searchParams.get('role')),role);
    assert.equal(next.searchParams.get('q'),query.q);
    assert.deepEqual(directoryCriteria(filters.selection),{services:['Freight brokerage']});
    assert.deepEqual(logisticsDirectoryFilters(query),logisticsDirectoryFilters({...query,role:undefined}));
  }
  for(const role of ['admin','fleet',null,['driver','owner'],'','__proto__']){
    assert.equal(previewRole(role),'fleet');
    assert.equal(logisticsDirectoryFilters({role},{preview:true}).previewRole,undefined);
  }
});
