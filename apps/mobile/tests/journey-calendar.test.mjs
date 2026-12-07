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
 const dependencies={'react/jsx-runtime':{jsx:element,jsxs:element},'react-native':{View:'View',Text:'Text',StyleSheet:{create:values=>values}},'../localization/provider':{useLanguage:()=>({t:value=>value})},'./date-picker':{DatePicker:'DatePicker'},'./ui':{Copy:'Copy',palette:{}},'./journey-clock':{JourneyClock:'JourneyClock'}};
 const exports={};new Function('require','exports',compiled)(name=>dependencies[name],exports);
 let departure='';const onDeparture=value=>{departure=value;};
 return {render(){
   const fields=exports.JourneyTimeFields({departure,onDeparture,arrival:'',onArrival:()=>{},filtering:true});
   const part=fields.props.children[1];const [,day,clock]=part.type(part.props).props.children;
   return {day:day.props,clock:clock.props};
 },value:()=>departure};
}

test('driver edits and broker filters choose a Gregorian day first and preserve EAT on clock entry, changing dates, and clear',()=>{
 const f=momentFixture();let {day,clock}=f.render();
 assert.equal(day.message,'Depart after');assert.equal(day.timeZone,'Africa/Addis_Ababa');assert.equal(clock.disabled,true);
 day.onChange('2027-03-01');({day,clock}=f.render());
 assert.equal(day.value,'2027-03-01');assert.equal(Boolean(clock.disabled),false);assert.throws(()=>capacityJourneyTime(f.value()));
 clock.onChange('00:30');assert.equal(capacityJourneyTime(f.value()),'2027-02-28T21:30:00.000Z');
 ({day,clock}=f.render());assert.equal(clock.value,'00:30');day.onChange('2027-03-02');assert.equal(f.value(),'2027-03-02T00:30');
 f.render().clock.onChange('12:30');assert.equal(capacityJourneyTime(f.value()),'2027-03-02T09:30:00.000Z');
 f.render().day.onChange('');assert.equal(f.value(),'');assert.equal(f.render().clock.value,'');
});

test('device event weekday follows the viewer across midnight and document civil dates keep their own day in four languages',()=>{
 const instant='2027-03-01T00:15:00Z',zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
 for(const locale of ['en','am','om','so']){
   const weekDay=(when,timeZone)=>new Intl.DateTimeFormat(locale,{calendar:'gregory',timeZone,weekday:'long'}).format(new Date(when));
   const text=formatDeviceDate(instant,locale);
   assert.ok(text.startsWith(weekDay(instant,zone)));
   assert.ok(text.includes(new Intl.DateTimeFormat(locale,{calendar:'gregory',timeZone:zone,month:'long'}).format(new Date(instant))));
   assert.ok(formatWeekdayDate('2027-03-01',locale,{timeZone:'Pacific/Honolulu'}).startsWith(weekDay('2027-03-01T12:00:00Z','UTC')));
   assert.notEqual(weekDay(instant,'Pacific/Honolulu'),weekDay(instant,'Africa/Addis_Ababa'));
 }
});

test('a device without Oromo or Somali ICU data keeps a localized weekday and month on its tracking event',t=>{
 const instant='2026-12-05T12:00:00Z',zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
 const expected=['om-ET','so-SO'].map(locale=>new Intl.DateTimeFormat(locale,{weekday:'long',month:'long',timeZone:zone}).formatToParts(new Date(instant)));
 t.mock.method(Intl.DateTimeFormat,'supportedLocalesOf',()=>[]);
 for(const [i,locale] of ['om-ET','so-SO'].entries()){
   const label=formatDeviceDate(instant,locale);
   for(const part of expected[i].filter(part=>['month','weekday'].includes(part.type)))assert.ok(label.includes(part.value));
 }
});

test('explicit AM/PM applies atomically and cancellation retains the original EAT time',async()=>{
 const shared=await import('../../../src/lib/date-calendar.js');const source=readFileSync(new URL('../src/components/journey-clock.tsx',import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}}).outputText;
 const element=(type,props)=>({type,props});const state=[];let index=0;
 function useState(initial){const n=index++;if(!(n in state))state[n]=initial;return [state[n],v=>{state[n]=v;}];}
 const deps={'react/jsx-runtime':{jsx:element,jsxs:element},react:{useState},'react-native':{Modal:'Modal',Pressable:'Pressable',Text:'Text',View:'View',ScrollView:'ScrollView',KeyboardAvoidingView:'KeyboardAvoidingView',Platform:{OS:'web'},StyleSheet:{create:v=>v}},'./ui':{Field:'Field',palette:{}},'./app-icon':{AppIcon:'AppIcon'},'../localization/provider':{useLanguage:()=>({t:v=>v})},'../../../../src/lib/date-calendar.js':shared};
 const out={};new Function('require','exports',compiled)(key=>deps[key],out);let value='12:05',writes=0;
 const walk=n=>Array.isArray(n)?n.flatMap(walk):n&&typeof n==='object'?[n,...walk(n.props.children)]:[];
 const draw=()=>{index=0;return walk(out.JourneyClock({message:'Departure (EAT)',value,onChange:v=>{value=v;writes++;}}));};
 const press=action=>{const control=draw().find(n=>n.type==='Pressable'&&(n.props.accessibilityLabel===action||n.props.children?.props?.children===action));assert.ok(control);control.props.onPress();};
 const input=(label,text)=>draw().find(n=>n.type==='Field'&&n.props.message===label).props.onChangeText(text);
 press('Departure (EAT): 12:05 PM');input('Hour','12');input('Minute','00');press('AM');assert.equal(writes,0);press('Apply');assert.equal(value,'00:00');
 press('Departure (EAT): 12:00 AM');input('Hour','13');assert.equal(draw().find(n=>n.type==='Pressable'&&n.props.children?.props?.children==='Apply').props.disabled,true);
 input('Hour','1');input('Minute','30');press('PM');press('Cancel');assert.equal(value,'00:00');assert.equal(writes,1);
 press('Departure (EAT): 12:00 AM');input('Hour','1');input('Minute','30');press('PM');press('Apply');assert.equal(value,'13:30');
});
