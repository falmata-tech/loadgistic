import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {capacityJourneyTime} from '../../../src/lib/capacity-journey.js';
import {formatWeekdayDate} from '../../../src/lib/date-calendar.js';
import {formatDeviceDate} from '../src/localization/device-date.ts';

function momentFixture(){
 const source=readFileSync(new URL('../src/components/journey-time-fields.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
 const element=(type,props)=>({type,props});
 const dependencies={'react/jsx-runtime':{jsx:element,jsxs:element},'react-native':{View:'View'},'./date-picker':{DatePicker:'DatePicker'},'./ui':{Copy:'Copy',Field:'Field'}};
 const exports={};new Function('require','exports',compiled)(name=>dependencies[name],exports);
 let departure='';const onDeparture=value=>{departure=value;};
 return {render(){
   const fields=exports.JourneyTimeFields({departure,onDeparture,arrival:'',onArrival:()=>{},filtering:true});
   const part=fields.props.children[1];const [day,clock]=part.type(part.props).props.children;
   return {day:day.props,clock:clock.props};
 },value:()=>departure};
}

test('driver edits and broker filters choose a Gregorian day first and preserve EAT on clock entry, changing dates, and clear',()=>{
 const f=momentFixture();let {day,clock}=f.render();
 assert.equal(day.message,'Depart after');assert.equal(day.timeZone,'Africa/Addis_Ababa');assert.equal(clock.editable,false);
 day.onChange('2027-03-01');({day,clock}=f.render());
 assert.equal(day.value,'2027-03-01');assert.equal(clock.editable,true);assert.throws(()=>capacityJourneyTime(f.value()));
 clock.onChangeText('0030');assert.equal(capacityJourneyTime(f.value()),'2027-02-28T21:30:00.000Z');
 ({day,clock}=f.render());assert.equal(clock.value,'00:30');day.onChange('2027-03-02');assert.equal(f.value(),'2027-03-02T00:30');
 f.render().clock.onChangeText('2560');assert.throws(()=>capacityJourneyTime(f.value()));
 f.render().day.onChange('');assert.equal(f.value(),'');assert.equal(f.render().clock.value,'');
});

test('device event weekday follows the viewer across midnight and document civil dates keep their own day in four languages',()=>{
 const instant='2027-03-01T00:15:00Z',zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
 for(const locale of ['en','am','om','so']){
   const weekDay=(when,timeZone)=>new Intl.DateTimeFormat(locale,{calendar:'gregory',timeZone,weekday:'short'}).format(new Date(when));
   assert.ok(formatDeviceDate(instant,locale).startsWith(weekDay(instant,zone)));
   assert.ok(formatWeekdayDate('2027-03-01',locale,{timeZone:'Pacific/Honolulu'}).startsWith(weekDay('2027-03-01T12:00:00Z','UTC')));
   assert.notEqual(weekDay(instant,'Pacific/Honolulu'),weekDay(instant,'Africa/Addis_Ababa'));
 }
});
