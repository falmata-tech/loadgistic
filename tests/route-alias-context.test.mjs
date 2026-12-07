import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import config from '../next.config.mjs';
import {CAPACITY_FILTER_CHOICES,capacityCompatibilityParams,capacityFilterParams} from '../src/lib/capacity-filter-values.js';
import {networkLoginHref,networkPartnersIntent,networkVehicleIntent} from '../src/lib/network-return-intent.js';
function page(file,user){
 const parsed=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const source=ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed,parsed.statements.filter(node=>!ts.isImportDeclaration(node))));
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,exports={};
 const ports={redirect:href=>{throw Object.assign(Error('REDIRECT'),{href});},getCurrentUser:async()=>user,
  CAPACITY_FILTER_CHOICES,capacityCompatibilityParams,networkLoginHref,networkPartnersIntent,networkVehicleIntent};
 new Function(...Object.keys(ports),'exports',code)(...Object.values(ports),exports);return exports.default;
}
async function destination(file,query,user){try{await page(file,user)({searchParams:Promise.resolve(query)});assert.fail('Expected redirect');}catch(error){assert.ok(error.href,'Expected application redirect');return new URL(error.href,'http://127.0.0.1:3100');}}
test('legacy discovery collections keep their directory intent for signed-in planners',async()=>{
 for(const file of ['src/app/companies/page.tsx','src/app/app/providers/page.tsx']){
  const target=await destination(file,{q:'test provider'});assert.equal(target.pathname,'/');assert.equal(target.searchParams.get('view'),'directory');assert.equal(target.searchParams.get('q'),'test provider');
 }
 for(const source of ['/companies','/app/providers'])assert.equal((await config.redirects()).find(row=>row.source===source).destination,'/?view=directory');
});
const dispatchAliases=['src/app/capacity/page.tsx','src/app/app/shared-capacity/page.tsx','src/app/app/business/capacity/page.tsx'];
test('Dispatch aliases turn repeated alternatives into a single filter value the current parser applies',async()=>{
 for(const file of dispatchAliases){
  const target=await destination(file,{status:['PARTIAL','EMPTY','PARTIAL'],providers:['shared-b','shared-a'],locationSource:['MOBILE','GPS'],view:['directory','example'],loadType:'FTL',freshness:'FRESH'});
  assert.equal(target.pathname,'/');
  assert.equal(target.searchParams.get('view'),'private');
  assert.deepEqual(target.searchParams.getAll('status'),['EMPTY,PARTIAL']);
  assert.equal(target.searchParams.has('loadType'),false);
  const applied=capacityFilterParams(target.searchParams,{business:true});
  assert.equal(applied.status,'EMPTY,PARTIAL');
  assert.equal(applied.providers,'shared-a,shared-b');
  assert.equal(applied.locationSource,'GPS,MOBILE');
  assert.equal(applied.freshness,'FRESH');
 }
 assert.throws(()=>capacityFilterParams(new URLSearchParams('status=EMPTY&status=PARTIAL'),{business:true}),/INVALID_CAPACITY_FILTER/);
});
test('Dispatch aliases retain errors for invalid groups and ambiguous singleton task bindings',async()=>{
 for(const file of dispatchAliases){
  for(const query of [{providers:['valid-provider','invalid provider']},{status:['EMPTY','unknown']},{routeScope:['CURRENT','PREFERRED']}]){
   const target=await destination(file,query);
   assert.throws(()=>capacityFilterParams(target.searchParams,{business:true}),/INVALID_CAPACITY_FILTER/);
  }
  const ambiguous=await destination(file,{partners:'find',partnerQuery:['@shared-a','@shared-b']});
  assert.equal(ambiguous.searchParams.get('partners'),'');
  assert.throws(()=>capacityFilterParams(ambiguous.searchParams,{business:true}),/INVALID_CAPACITY_FILTER/);
 }
});
test('the old public shared-capacity entry keeps supported criteria without restoring retired credentials',async()=>{
 const file='src/app/shared-capacity/page.tsx',legacy={token:'old-grant',code:'654321',email:'old@example.invalid'};
 const target=await destination(file,{status:['PARTIAL','EMPTY'],providers:['shared-a','shared-b'],view:'directory',locationSource:['MOBILE','GPS'],...legacy},{role:'CUSTOMER'});
 assert.deepEqual(Object.fromEntries(target.searchParams),{view:'private',status:'EMPTY,PARTIAL',providers:'shared-a,shared-b',locationSource:'GPS,MOBILE'});
 const invitation=await destination(file,{partners:'find',partnerQuery:'@shared-a',...legacy});
 assert.equal(invitation.pathname,'/login');
 assert.deepEqual(Object.fromEntries(invitation.searchParams),{from:'shared-capacity',continue:'/?view=private&partners=find&partnerQuery=%40shared-a'});
 const vehicle=await destination(file,{provider:'shared-a',vehicle:'LG-VEH-O01',...legacy});
 assert.equal(vehicle.searchParams.get('continue'),'/@shared-a?vehicle=LG-VEH-O01');
 const vague=await destination(file,{vehicle:['LG-VEH-O01','LG-VEH-O02'],provider:'shared-a',continue:'//unknown.invalid',...legacy});
 assert.deepEqual(Object.fromEntries(vague.searchParams),{from:'shared-capacity'});
});
