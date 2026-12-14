import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {loadEffectiveWebCatalogs} from '../scripts/lib/effective-i18n-catalogs.mjs';
import {FEEDBACK_TEMPLATE_MESSAGES,translateFeedback} from '../src/lib/i18n/core.js';
import {fixedApiFeedback} from '../scripts/lib/fixed-api-feedback.mjs';

test('every mapped corrective error retains specific guidance in every supported language',async()=>{
 const catalogs=await loadEffectiveWebCatalogs();
 const source=ts.createSourceFile('errors.ts',readFileSync(new URL('../src/lib/errors.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
 const messages=[];
 function visit(node){
  if(ts.isPropertyAssignment(node)&&ts.isStringLiteralLike(node.initializer))messages.push({code:node.name.getText(source),message:node.initializer.text});
  ts.forEachChild(node,visit);
 }
 visit(source);
 assert.ok(messages.length>0,'error registry must be inventoried');
 for(const {code,message} of messages)for(const [locale,catalog]of Object.entries(catalogs)){
  assert.ok(typeof catalog[message]==='string'&&catalog[message].trim(),`${locale}: ${code}: ${message}`);
 }
});

test('fixed API recovery instructions stay available in every supported language',async()=>{
 const catalogs=await loadEffectiveWebCatalogs();
 const rows=fixedApiFeedback();assert.ok(rows.length>0);
 for(const {message,file,line}of rows)for(const [locale,catalog]of Object.entries(catalogs))assert.ok(catalog[message]?.trim(),`${locale}: ${file}:${line}: ${message}`);
});

test('localized rate-limit feedback retains the actual wait and rejects unrelated messages',async()=>{
 const catalogs=await loadEffectiveWebCatalogs();
 const cases=[['Too many code requests. Try again in about 1 minute.','1'],['Too many code requests. Try again in about 10 minutes.','10'],['Please wait 23 seconds before trying again.','23'],['Too many attempts. Try again in 8 seconds.','8'],['Too many attempts. Try again in 86400 seconds.','86400'],['Too many attempts. Try again in 999999 seconds.','999999']];
 for(const [locale,messages]of Object.entries(catalogs)){
  for(const key of FEEDBACK_TEMPLATE_MESSAGES)assert.ok(messages[key],`${locale}: ${key}`);
  for(const [message,count]of cases){const result=translateFeedback(messages,locale,message,'Please try again.');assert.deepEqual(result.match(/\d+/g),[count],`${locale}: ${message}`);assert.notEqual(result,message);assert.doesNotMatch(result,/\{\w+\}/);}
  for(const message of ['Private data. Too many attempts. Try again in 8 seconds.','Too many attempts. Try again in -1 seconds.','Too many attempts. Try again in 0 seconds.','Too many attempts. Try again in 01 seconds.','Too many attempts. Try again in 1.5 seconds.','Too many attempts. Try again in 9999999 seconds.'])assert.equal(translateFeedback(messages,locale,message,'Please try again.'),messages['Please try again.']);
 }
 assert.equal(translateFeedback({},'en',cases[0][0],'Please try again.'),cases[0][0]);
});
