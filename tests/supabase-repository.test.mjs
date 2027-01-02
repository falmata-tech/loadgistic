import assert from 'node:assert/strict';
import test from 'node:test';
import {listSupabaseAccountCapacity,listSupabaseBusinessCapacity,projectSupabasePlaces} from '../src/lib/repository/supabase.js';
import {searchPlaces} from '../src/lib/place-search.js';

test('only active reservations from the requesting team reach its private map',async t=>{
  const previous={NEXT_PUBLIC_SUPABASE_URL:process.env.NEXT_PUBLIC_SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY:process.env.SUPABASE_SERVICE_ROLE_KEY};
  Object.assign(process.env,{NEXT_PUBLIC_SUPABASE_URL:'https://reservation-test.invalid',SUPABASE_SERVICE_ROLE_KEY:'test-key'});
  t.after(()=>{for(const [key,value] of Object.entries(previous)){
    if(value===undefined)delete process.env[key];else process.env[key]=value;
  }});
  const until=new Date(Date.now()+3600_000).toISOString();
  const precise=until.replace('Z','123+00:00');
  const row={status:'EMPTY',updated_at:new Date().toISOString(),access_scope:'BUSINESS'};
  const teamPages=[];
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    const rpc=String(url).split('/').at(-1);
    if(rpc==='capacity_owner_documents')return Response.json([]);
    if(rpc==='account_capacity_filtered_page')return Response.json([{payload:{...row,dedicated_until:precise}}]);
    assert.equal(rpc,'business_capacity_filtered_page');
    const args=JSON.parse(init.body);
    teamPages.push([args.actor_user_id,args.target_workspace_id]);
    const rows=args.target_workspace_id==='reserving-team'?[
      {dedicated_until:precise},
      {dedicated_until:precise,access_scope:'PERSONAL'},
      {dedicated_until:new Date(Date.now()-60_000).toISOString()},
      {dedicated_until:'invalid'},
      {},
    ]:[{dispatch_unavailable:true}];
    return Response.json(rows.map(extra=>({payload:{...row,...extra}})));
  });
  const own=await listSupabaseBusinessCapacity('owner','reserving-team');
  assert.equal(own.items.length,5);
  assert.equal(own.items[0].dedicated_until,until);
  for(const item of own.items.slice(1))assert.equal(Object.hasOwn(item,'dedicated_until'),false);
  const rival=await listSupabaseBusinessCapacity('other','another-team');
  assert.equal(rival.items[0].dispatch_unavailable,true);
  assert.equal(Object.hasOwn(rival.items[0],'dedicated_until'),false);
  const personal=await listSupabaseAccountCapacity('owner','email-digest');
  assert.equal(Object.hasOwn(personal.items[0],'dedicated_until'),false);
  assert.deepEqual(teamPages,[['owner','reserving-team'],['other','another-team']]);
});

function place(overrides={}){
  return {
    id:'place-id',name:'Place',normalized_name:'place',alternate_names:null,
    place_type:'town',latitude:9,longitude:38,population:100,wikidata_id:null,
    source:'fixture',parent_name:null,country_name:'Ethiopia',country_code:'ET',
    ...overrides
  };
}

test('Supabase place projection keeps exact and type matches ahead of population',()=>{
  const results=projectSupabasePlaces([
    place({id:'large',name:'Addis Alem',normalized_name:'addis alem',place_type:'city',population:9_000_000}),
    place({id:'exact-town',name:'Addis',normalized_name:'addis',place_type:'town',population:10}),
    place({id:'exact-city',name:'Addis',normalized_name:'addis',place_type:'city',population:5})
  ],'addis',3);
  assert.deepEqual(results.map(result=>result.id),['exact-city','exact-town','large']);
});

test('Supabase place projection is bounded and emits only the public place contract',()=>{
  const results=projectSupabasePlaces([
    place({id:'one',name:'Addis Ababa',normalized_name:'addis ababa',parent_name:'Addis Ababa'}),
    place({id:'two',name:'Addis Ketema',normalized_name:'addis ketema',parent_name:'Addis Ababa'})
  ],'addis',1);
  assert.equal(results.length,1);
  assert.deepEqual(results[0],{
    id:'one',name:'Addis Ababa',display_name:'Addis Ababa, Ethiopia',country_name:'Ethiopia',
    country_code:'ET',parent_name:'Addis Ababa',place_type:'town',lat:9,lng:38,
    population:100,wikidata_id:null,source:'fixture'
  });
  assert.equal(Object.hasOwn(results[0],'alternate_names'),false);
  assert.equal(Object.hasOwn(results[0],'normalized_name'),false);
});

test('nearby catalog aliases get one canonical choice while distant homonyms keep context',()=>{
 const data=[
  place({id:'builtin:addis ababa',name:'Addis Ababa',normalized_name:'addis ababa',place_type:'city',latitude:9.03,longitude:38.74,population:10000000}),
  place({id:'osm:node/27565076',name:'Addis Ababa',normalized_name:'addis ababa',place_type:'city',latitude:9.0358119,longitude:38.7524315}),
  place({id:'osm:node/1592291824',name:'Addis Alem',normalized_name:'addis alem',latitude:9.046637,longitude:38.412391}),
  place({id:'osm:way/201297446',name:'Addis Alem',normalized_name:'addis alem',latitude:9.0447948,longitude:38.4012291}),
  place({id:'osm:node/remote',name:'Addis Alem',normalized_name:'addis alem',latitude:10.8165778,longitude:37.0548632}),
 ];
 const results=projectSupabasePlaces(data,'addis',3);
 assert.equal(results.filter(item=>item.display_name==='Addis Ababa, Ethiopia').length,1);
 assert.equal(results[0].id,'osm:node/27565076');
 const alem=results.filter(item=>item.display_name==='Addis Alem, Ethiopia');
 assert.equal(alem.length,2);
 assert.ok(alem.every(item=>item.place_context));
 assert.notEqual(alem[0].place_context,alem[1].place_context);
});

test('a built-in city center and a nearby OSM town share one suggestion without collapsing other landmarks',()=>{
 const city=place({id:'builtin:batu',name:'Batu',normalized_name:'batu',place_type:'city',latitude:7.93,longitude:38.72});
 const town={...city,id:'osm:node/318126326',place_type:'town',latitude:7.9358063,longitude:38.7164929,wikidata_id:'Q2570767'};
 const choices=(a,b)=>projectSupabasePlaces([a,b],'batu').map(row=>row.id);
 assert.deepEqual(choices(city,town),[town.id]);
 assert.deepEqual(choices(town,city),[town.id]);
 assert.equal(choices(city,{...town,place_type:'suburb'}).length,2);
 assert.equal(choices(city,{...town,latitude:7.95}).length,2);
 assert.equal(choices({...city,wikidata_id:'Q123'},town).length,2);
 assert.equal(choices({...city,id:'osm:node/42'},town).length,2);
 assert.equal(choices(city,{...town,parent_name:'Another district'}).length,2);
});

test('place search uses catalog aliases for Ethiopic text and keeps normalized Latin search',async t=>{
  const env={NEXT_PUBLIC_SUPABASE_URL:'https://places.example.test',SUPABASE_SERVICE_ROLE_KEY:'test-place-key'};
  const previous=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));
  Object.assign(process.env,env);
  t.after(()=>{for(const [key,value] of Object.entries(previous)){
    if(value===undefined)delete process.env[key];
    else process.env[key]=value;
  }});
  const filters=[],lookups=[];
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(input);
    assert.equal(url.origin,env.NEXT_PUBLIC_SUPABASE_URL);
    if(url.searchParams.has('id')){
      assert.equal(url.searchParams.has('or'),false);
      assert.equal(url.searchParams.get('limit'),'1');
      const id=url.searchParams.get('id');
      lookups.push(id);
      return Response.json(id==='eq.builtin:batu'?[place({id:'builtin:batu',name:'Batu',latitude:7.93,longitude:38.72})]:[]);
    }
    filters.push(url.searchParams.get('or'));
    return Response.json([
      place({id:'prefix',name:'Other Addis',alternate_names:'አዲስ አበባ ከተማ',place_type:'city',population:10_000}),
      place({id:'addis',name:'Addis Ababa',normalized_name:'addis ababa',alternate_names:'Finfinne; አዲስ አበባ',place_type:'city'})
    ]);
  });

  const results=await searchPlaces('አዲስ አበባ, Ethiopia');
  assert.deepEqual(results.map(result=>result.id),['addis','prefix']);
  assert.equal(filters[0],'(alternate_names.ilike.*አዲስ አበባ*)');
  assert.equal((await searchPlaces('Addis-Ababa'))[0].id,'addis');
  assert.equal(filters[1],'(normalized_name.ilike.*addis ababa*,alternate_names.ilike.*Addis-Ababa*)');
  assert.deepEqual(await searchPlaces('አ'),[]);
  assert.deepEqual(await searchPlaces('(%*_)'),[]);
  const [original]=await searchPlaces('',20,undefined,'builtin:batu');
  assert.equal(original.id,'builtin:batu');
  assert.equal(original.lat,7.93);
  assert.deepEqual(await searchPlaces('Addis',20,undefined,'osm:node/999'),[]);
  for(const invalid of ['','  ','x'.repeat(151),'x\ny'])assert.deepEqual(await searchPlaces('Addis',20,undefined,invalid),[]);
  assert.deepEqual(lookups,['eq.builtin:batu','eq.osm:node/999']);
  assert.equal(filters.length,2);
});
