import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';
import * as calendar from '../src/lib/date-calendar.js';

const require=createRequire(import.meta.url);
const source=readFileSync(new URL('../src/components/date-picker.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
test('a closed date control preserves its posted value and never renders a placeholder calendar using server locale data',()=>{
 for(const locale of ['en','am','om','so']){
  const never=()=>{throw Error('CLOSED_CALENDAR_RENDERED');};
  const modules={'@/lib/date-calendar':{...calendar,calendarDates:never,calendarDay:never,calendarPeriod:never},
   './display-date':{useViewerTimeZone:()=>'UTC'},'./localization':{useTranslation:()=>({locale,t:key=>key})}};
  const api={};new Function('require','exports',compiled)(name=>Object.hasOwn(modules,name)?modules[name]:require(name),api);
  for(const value of ['','2026-12-03']){
   const html=renderToStaticMarkup(React.createElement(api.DatePicker,{name:'requestedDay',value}));
   assert.ok(html.includes('name="requestedDay"'));assert.ok(html.includes('value="'+value+'"'));
   assert.match(html,/<dialog[^>]*><\/dialog>/);assert.ok(!html.includes('date-picker-grid'));
   if(value)assert.ok(html.includes(calendar.formatWeekdayDate(value,locale,{timeZone:'UTC'})));
  }
 }
});
