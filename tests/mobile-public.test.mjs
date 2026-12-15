import test from 'node:test';
import assert from 'node:assert/strict';
import { nativePublicProvider,nativeFeatured,publicAsset,publicWebsite } from '../src/lib/mobile/public-contract.js';

test('native public and Featured DTOs carry the saved transporter category without using a vehicle count',()=>{
 const types=['OWNER_OPERATOR','SELF_MANAGED_DRIVER','FLEET_TRANSPORTER'];
 for(const kind of types){
  const source={provider_kind:kind,name:'Test transporter',handle:'test-transporter',fleet_size:0};
  assert.equal(nativePublicProvider(source).operatingModel,kind);
  assert.equal(nativeFeatured({providers:[source]}).trucks[0].operatingModel,kind);
 }
 for(const value of ['COMPANY_DRIVER','ADMIN',null])assert.equal(nativePublicProvider({provider_kind:value}).operatingModel,null);
});
test('the public provider projection never inherits capacity, route labels, employee details or review text',()=>{
 const secret='never publish';
 for(const status of ['EMPTY','PARTIAL','FULL']){
  const truck={make:'Model',platform_number:'LG-VEH-123',assigned_driver_first_name:secret,assigned_driver_phone:'+12025550000',assigned_driver_portrait_url:secret,capacity:{id:secret,status,origin:secret,current_route_points:[{label:secret}],recurring_corridors:[{geometry:'ROUTE',route_points:[{label:secret},{label:'Other'}]}]}};
  const profile=nativePublicProvider({account_is_demo:true,trucks:[truck],review_count:2,average_rating:4.5,reviews:[{id:secret,note:secret,reviewer_name:secret}]});
  assert.equal(profile.trucks[0].number,'LG-VEH-123');assert.equal(profile.trucks[0].capacity,null);assert.equal(profile.trucks[0].regular,null);
  assert.equal(profile.trucks[0].phone,'');assert.deepEqual(profile.reviews,[]);assert.equal(profile.averageRating,4.5);
  assert.equal(JSON.stringify(profile).includes(secret),false);
 }
});
test('native public profile exposes only explicitly public entity fields and preserves review scope',()=>{
 const secret={file_path:'private/proof',actor_id:'private-user',contact_private:'private-contact',lat:9.001,notes:'private-note'};
 const projected=nativePublicProvider({...secret,name:'Fleet',handle:'fleet',contact_phone:null,verification_badges:[{...secret,type:'IDENTITY',verified:true,expired:true,reviewedAt:'2026-01-01'}],trucks:[{...secret,platform_number:'LG-TRK-TEST',assigned_driver_first_name:'Driver',truck_verification_badges:[{...secret,type:'VEHICLE_AUTHORIZATION',verified:true}],capacity:{...secret,status:'PARTIAL',capacity_updated_label:'Updated today'}}],reviews:[{...secret,rating:4,note:'Good service',dispute_status:'OPEN'}],fleet_page:{page:2,pageCount:3,total:28}});
 for(const key of Object.keys(secret))assert.equal(JSON.stringify(projected).includes(key),false);
 assert.equal(projected.contacts.phone,'');assert.equal(projected.badges[0].reviewed,false);assert.equal(projected.badges[0].expired,true);assert.equal(projected.trucks[0].truckBadges[0].type,'VEHICLE_AUTHORIZATION');assert.deepEqual(projected.reviews,[]);assert.deepEqual(projected.fleet,{page:2,pages:3,total:28});assert.equal(nativePublicProvider(null),null);
});
test('Featured preserves real schedule and TikTok Live state without database identifiers',()=>{
 const result=nativeFeatured({feature_date:'2026-10-05',published:true,tiktok_url:'https://www.tiktok.com/@loadgistic/live',tiktok_broadcast_status:'LIVE',broadcast_start_time:'08:30',providers:[{truck_key:'vehicle:private-id',driver_user_id:'private-user',name:'Fleet',handle:'fleet',driver_first_name:'Abebe',public_capacity_available:true}],schedule:{entries:[{type:'PROVIDER',provider_key:'vehicle:private-id',starts_at:'2026-10-05T05:30:00Z',ends_at:'2026-10-05T06:00:00Z'},{type:'PROGRAMME_BREAK',label:'Sponsor · Example'}]},sponsored_providers:[{sponsor_kind:'ADVERTISER',name:'Example',website_url:'javascript:alert(1)',phone:'+251900000000'}]});
 assert.equal(result.programme[0].slot,result.trucks[0].slot);assert.equal(result.programme[1].kind,'BREAK');assert.equal(result.sponsors[0].website,'');assert.equal(result.tiktokUrl,'https://www.tiktok.com/@loadgistic/live');assert.equal(result.tiktokStatus,'LIVE');assert.equal(result.start,'08:30');assert.equal(JSON.stringify(result).includes('private-'),false);assert.equal(nativeFeatured({published:false,providers:[]}).trucks.length,0);
});
test('public assets and contact destinations reject private paths and executable schemes',()=>{
 for(const value of ['//evil.test/a.jpg','/private/proof.jpg','/marketing/../private.jpg','https://evil.test/image','/api/mobile/files/a','/api/public/providers/fleet/image?token=private'])assert.equal(publicAsset(value),'');
 assert.equal(publicAsset('/api/public/providers/fleet/image?v=2026-10-05T00%3A00'),'/api/public/providers/fleet/image?v=2026-10-05T00%3A00');assert.equal(publicAsset('/vehicle-configurations/cargo-van.jpg'),'/vehicle-configurations/cargo-van.jpg');
 for(const value of ['javascript:alert(1)','file:///tmp/a','intent://app','https://user:pass@example.test'])assert.equal(publicWebsite(value),'');
 assert.equal(publicWebsite('https://example.test/'),'https://example.test/');
});
test('retired provider Services and Regular never reappear or vehicle routes from the capacity feed',()=>{
 const projected=nativePublicProvider({services:'RETIRED-PRIVATE-SERVICE',regular_service:{geometry:'ROUTE',route_labels:['RETIRED-PROVIDER-ROUTE']},trucks:[{capacity:{status:'EMPTY',recurring_corridors:[{id:'private-route-id',driver_user_id:'private-driver',vehicle_id:'private-truck',geometry:'ROUTE',route_points:[{label:'City A',lat:9,lng:38},{label:'City B',lat:10,lng:39}]}]}}]});
 assert.equal(projected.services,'');assert.equal(projected.regular,null);assert.equal(projected.trucks[0].regular,null);
 for(const hidden of ['RETIRED-','private-route-id','private-driver','private-truck','"lat"','"lng"'])assert.equal(JSON.stringify(projected).includes(hidden),false);
});

test('private planned-route schedule fields never enter the public provider projection',()=>{
 const plan={kind:'leg',id:'private-plan',starts:'2031-07-14T01:02:03Z',ends:'2031-07-14T05:06:07Z',reserved:27,inquiries:true,spaceUpdatedAt:'2031-07-13T01:02:03Z',places:[{label:'PRIVATE_ROUTE'}]};
 const result=nativePublicProvider({...plan,mapRoutes:[plan],trucks:[{...plan,mapRoutes:[plan],capacity:{planned_legs:[plan],mapRoutes:[plan]}}]});
 assert.equal(result.trucks[0].capacity,null);assert.equal(result.trucks[0].regular,null);
 const json=JSON.stringify(result);for(const key of ['id','starts','ends','reserved','inquiries','spaceUpdatedAt','places'])assert.equal(Object.hasOwn(result,key),false);
 for(const forbidden of ['private-plan','PRIVATE_ROUTE','2031-07','spaceUpdatedAt','reserved','inquiries','mapRoutes','planned_legs'])assert.equal(json.includes(forbidden),false);
});
