import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import postcss from 'postcss';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {compileCssModule,checkCssModules,cssModuleFiles} from '../scripts/lib/css-module-compiler.mjs';

test('the installed production compiler preserves scoped global descendants, relational selectors and keyframes',async()=>{
 const result=await compileCssModule('.card :global(.external) { color:blue } :global(main):has(.card) { display:grid } @keyframes pulse { from { opacity:0 } to { opacity:1 } } .card { animation:pulse 1s }');
 assert.match(result.css,/\.external\s*\{/);assert.match(result.css,/:has\(\.fixture_card__/);assert.doesNotMatch(result.css,/:global/);assert.match(result.css,/@keyframes fixture_pulse__/);
});
for(const selector of [':global(.tracking-owner-workspace:has([data-testid="tracking-session-record"]) > .page-header)','.local, :global(.unscoped)','button'])test('the installed production compiler rejects an impure selector: '+selector,async()=>{
 await assert.rejects(()=>compileCssModule(selector+' { display:none }'),error=>error.name==='CssSyntaxError'&&/is not pure/.test(error.message));
});
test('malformed CSS fails with the actual source location',async()=>{
 await assert.rejects(()=>compileCssModule('.card { color:blue',{file:'broken.module.css'}),error=>error.name==='CssSyntaxError'&&error.file.endsWith('broken.module.css')&&error.line===1);
});
test('recursive source audit and CLI reject a nested invalid module instead of ignoring it',async()=>{
 const directory=mkdtempSync(path.join(tmpdir(),'loadgistic-css-module-'));
 try{
  mkdirSync(path.join(directory,'nested'));writeFileSync(path.join(directory,'base.module.css'),'.local{display:grid}');writeFileSync(path.join(directory,'global.css'),'body{display:none}');const invalid=path.join(directory,'nested','bad.module.css');writeFileSync(invalid,':global(.unsafe){display:none}');
  const files=await cssModuleFiles(directory);assert.equal(files.length,2);assert.ok(files.includes(invalid));await assert.rejects(()=>checkCssModules({sourceDirectory:directory}),error=>error instanceof AggregateError&&error.errors.length===1&&error.message.includes('bad.module.css'));
  const rejected=spawnSync(process.execPath,['scripts/check-css-modules.mjs',directory],{encoding:'utf8',timeout:10000});assert.notEqual(rejected.status,0);assert.match(rejected.stderr,/is not pure/);
  writeFileSync(invalid,'.scoped :global(.safe){display:none}');assert.equal((await checkCssModules({sourceDirectory:directory})).count,2);const accepted=spawnSync(process.execPath,['scripts/check-css-modules.mjs',directory],{encoding:'utf8',timeout:10000});assert.equal(accepted.status,0,accepted.stderr);assert.match(accepted.stdout,/2 files/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
test('every current web CSS Module compiles with the installed production pipeline',async()=>{
 const expected=await cssModuleFiles(path.resolve('src'));assert.ok(expected.length>30);const result=await checkCssModules();assert.deepEqual(result.files,expected);
});

test('the moved owner-title rule retains its exact global target and declaration',()=>{
 const selector='.tracking-owner-workspace:has([data-testid="tracking-session-record"]) > .page-header',rules=[];
 postcss.parse(readFileSync('src/app/globals.css','utf8')).walkRules(rule=>{if(rule.selector===selector)rules.push(rule);});
 assert.equal(rules.length,1);assert.deepEqual(rules[0].nodes.map(node=>({property:node.prop,value:node.value,important:Boolean(node.important)})),[{property:'display',value:'none',important:false}]);
});
test('the production CSS compiler runs inside the existing source and quality gates',()=>{
 const source=readFileSync('scripts/check-source.mjs','utf8'),pkg=JSON.parse(readFileSync('package.json','utf8'));
 assert.match(source,/import \{checkCssModules\} from '\.\/lib\/css-module-compiler\.mjs'/);assert.match(source,/await checkCssModules\(\{sourceDirectory:root\}\)/);
 assert.ok(pkg.scripts.check.includes('npm run check:source'));assert.ok(pkg.scripts.quality.includes('npm run check'));
});
