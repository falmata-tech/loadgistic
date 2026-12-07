import assert from 'node:assert/strict';
import test from 'node:test';
import {projectSupabasePlaces} from '../src/lib/repository/supabase.js';
import {searchPlaces} from '../src/lib/place-search.js';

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

test('place search uses catalog aliases for Ethiopic text and keeps normalized Latin search',async t=>{
  const env={NEXT_PUBLIC_SUPABASE_URL:'https://places.example.test',SUPABASE_SERVICE_ROLE_KEY:'test-place-key'};
  const previous=Object.fromEntries(Object.keys(env).map(key=>[key,process.env[key]]));
  Object.assign(process.env,env);
  t.after(()=>{for(const [key,value] of Object.entries(previous)){
    if(value===undefined)delete process.env[key];
    else process.env[key]=value;
  }});
  const filters=[];
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(input);
    assert.equal(url.origin,env.NEXT_PUBLIC_SUPABASE_URL);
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
  assert.equal(filters.length,2);
});
