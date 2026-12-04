import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clockTime24,clockTimeParts,formatClockTime,dateOnly,todayDate,shiftDate,calendarDates,shiftCalendar,dateAllowed,ethiopianDate,calendarDay,calendarPeriod,formatWeekdayDate} from '../src/lib/date-calendar.js';
import {currentRouteSchedule,routeReportTime} from '../src/lib/capacity-space-estimate.js';
test('smaller ICU builds give the same Oromo and Somali dates as full ICU, including zoned and Ethiopic months',async t=>{
 const dates=Array.from({length:366},(_,i)=>shiftDate('2023-09-12',i));
 const options={now:new Date('2023-12-01T12:00:00Z'),timeZone:'Pacific/Kiritimati',time:true};
 const locales=['om','so'];
 const expected=locales.map(locale=>dates.map(day=>[
  calendarDay(day,locale,options),calendarPeriod(day,'month',locale,options),formatWeekdayDate(day+'T22:05:00Z',locale,options),
 ]));
 t.mock.method(Intl.DateTimeFormat,'supportedLocalesOf',()=>[]);
 const limited=await import('../src/lib/date-calendar.js?small-icu');
 for(const [i,locale] of locales.entries())for(const [j,day] of dates.entries()){
  assert.deepEqual([
    limited.calendarDay(day,locale,options),limited.calendarPeriod(day,'month',locale,options),limited.formatWeekdayDate(day+'T22:05:00Z',locale,options),
  ],expected[i][j],locale+' '+day);
 }
});
test('weekday leads Gregorian dates in every app language and civil dates never move',()=>{
 const day='2026-12-03',midnight='2026-12-02T21:05:00Z';
 for(const locale of ['en','am','om','so','am-u-ca-ethiopic']){
  const expected=new Intl.DateTimeFormat(locale,{calendar:'gregory',timeZone:'UTC',weekday:'long'}).format(new Date(day+'T12:00:00Z'));
  for(const timeZone of ['Africa/Addis_Ababa','America/Chicago','Pacific/Kiritimati']){
   assert.ok(formatWeekdayDate(day,locale,{timeZone}).startsWith(expected+', '));
  }
  assert.ok(formatWeekdayDate(midnight,locale,{time:true}).startsWith(expected+', '));
 }
 assert.match(formatWeekdayDate(midnight,'en',{time:true}),/^Thursday,.*12:05 AM/);
 assert.match(formatWeekdayDate(midnight,'en',{time:true,timeZone:'America/Chicago'}),/^Wednesday,.*3:05 PM/);
 assert.equal(todayDate(new Date(midnight),'Africa/Addis_Ababa'),day);
 assert.equal(todayDate(new Date(midnight),'UTC'),'2026-12-02');
 assert.match(calendarPeriod(day,'week','en'),/^Monday,.* – Sunday,/);
 assert.equal(formatWeekdayDate('2026-02-30'),'');assert.equal(formatWeekdayDate(null),'');
});
test('Gregorian year appears for either side of New Year, other years and explicit year selection',()=>{
 const now=new Date('2026-06-01T12:00:00Z');
 const format=(day,options={})=>formatWeekdayDate(day,'en-US',{now,...options});
 assert.equal(format('2026-09-30'),'Wednesday, September 30');
 assert.equal(format('2025-09-30'),'Tuesday, September 30, 2025');
 assert.equal(format('2026-09-30',{year:true}),'Wednesday, September 30, 2026');
 for(const [day,includesYear] of [['2026-12-17',false],['2026-12-18',true],['2026-01-15',true],['2026-01-16',false]]){
  assert.equal(format(day).includes('2026'),includesYear,day);
  assert.equal(format('2026-06-02',{now:new Date(day+'T12:00:00Z')}).includes('2026'),includesYear,'today '+day);
 }
 const rollover=new Date('2026-12-17T22:00:00Z');
 assert.match(format('2026-09-30',{now:rollover,timeZone:'Africa/Addis_Ababa'}),/2026$/);
 assert.doesNotMatch(format('2026-09-30',{now:rollover,timeZone:'America/Chicago'}),/2026/);
 assert.match(calendarDay('2026-09-30','en-US',{now}).label,/^Wednesday, September 30$/);
 assert.equal(calendarPeriod('2026-09-30','month','en-US',{now}),'September');
 assert.equal(calendarPeriod('2025-09-30','month','en-US',{now}),'September 2025');
});
test('date-only validation rejects rollover and preserves ISO authority',()=>{
 for(const value of ['2026-02-29','2026-13-01','2026-00-01','2026-01-32','2026-1-01','abc',null])assert.equal(dateOnly(value),null);
 assert.equal(dateOnly('2024-02-29').toISOString(),'2024-02-29T12:00:00.000Z');
 assert.equal(shiftDate('2024-02-28',1),'2024-02-29');assert.equal(shiftDate('2024-02-29',1),'2024-03-01');
 assert.equal(shiftDate('2026-12-31',1),'2027-01-01');assert.equal(todayDate(new Date(2026,9,7,23,59)),'2026-10-07');
});
test('current route groups the displayed EAT date while preserving overnight and missing times',()=>{
 const start='2026-12-03T21:00:00Z',end='2026-12-04T09:00:00Z';
 for(const locale of ['en','am','om','so']){
  const sameDay=currentRouteSchedule(start,end,locale);
  assert.equal(sameDay.sharedDate,formatWeekdayDate(start,locale));
  assert.match(sameDay.departure,/12:00 AM$/);
  assert.match(sameDay.arrival,/12:00 PM$/);
 }
 const overnightStart='2026-12-04T20:00:00Z',overnightEnd='2026-12-04T22:00:00Z';
 assert.deepEqual(currentRouteSchedule(overnightStart,overnightEnd,'en'),{
  sharedDate:'',departure:routeReportTime(overnightStart,'en'),arrival:routeReportTime(overnightEnd,'en'),
 });
 assert.deepEqual(currentRouteSchedule('2026-12-04',end,'en'),{
  sharedDate:'',departure:formatWeekdayDate('2026-12-04'),arrival:routeReportTime(end,'en'),
 });
 assert.deepEqual(currentRouteSchedule(null,end,'en'),{sharedDate:'',departure:'',arrival:routeReportTime(end,'en')});
});
test('Monday-first weeks, variable month grids, navigation and limits',()=>{
 assert.deepEqual(calendarDates('2026-10-07'),['2026-10-05','2026-10-06','2026-10-07','2026-10-08','2026-10-09','2026-10-10','2026-10-11']);
 assert.equal(calendarDates('2026-10-11')[0],'2026-10-05');
 assert.equal(calendarDates('2026-10-01','month').length,35);
 assert.equal(calendarDates('2026-03-01','month').length,42);
 assert.equal(shiftCalendar('2026-12-31','month',1),'2027-01-01');
 assert.equal(shiftCalendar('0099-12-31','month',1),'0100-01-01');
 assert.equal(shiftCalendar('0004-01-31','month',1),'0004-02-01');
 assert.equal(calendarDates('0004-02-12','month').includes('0004-02-29'),true);
 assert.equal(shiftCalendar('2026-01-31','month',1),'2026-02-01');
 assert.equal(shiftCalendar('2026-10-07','week',-1),'2026-09-30');
 assert.equal(dateAllowed('2026-10-07','2026-10-07','2026-10-07'),true);
 assert.equal(dateAllowed('2026-10-06','2026-10-07'),false);
 assert.equal(dateAllowed('2026-10-08','','2026-10-07'),false);
});
test('ICU Ethiopian New Year, Pagumen leap day and every app locale',()=>{
 const expected=[['2023-09-11','2015','6'],['2023-09-12','2016','1'],['2024-09-10','2016','5'],['2024-09-11','2017','1'],['2026-09-11','2019','1']];
 for(const [iso,year,day] of expected){const value=ethiopianDate(iso);assert.ok(value);assert.equal(value.year,year);assert.equal(value.day,day);}
 for(const locale of ['en','am','om','so']){
  const value=calendarDay('2000-01-03',locale);assert.ok(value.weekday);assert.ok(value.ethiopian);
  const hint=value.ethiopian.label;assert.ok(hint.includes(value.ethiopian.day)&&hint.includes(value.ethiopian.month)&&hint.includes(value.ethiopian.year));
  assert.doesNotMatch(hint,/ERA\d|\bAM\b|\bPM\b|^\s|\s$/iu);
 }
 assert.equal(ethiopianDate('2026-02-30'),null);
});
test('date-only labels remain unchanged in distant timezones',()=>{
 const previous=process.env.TZ;
 try{for(const zone of ['America/Chicago','Pacific/Honolulu','Pacific/Kiritimati','Africa/Addis_Ababa']){process.env.TZ=zone;assert.equal(calendarDay('2023-09-12').day,'12');assert.equal(ethiopianDate('2023-09-12').day,'1');assert.equal(calendarDates('2026-10-07')[0],'2026-10-05');}}
 finally{if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;}
});

test('every editable minute round trips through the 12-hour clock',()=>{
 for(let h=0;h<24;h++)for(let m=0;m<60;m++){
  const raw=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
  const {hour,minute,period}=clockTimeParts(raw);
  assert.equal(clockTime24(hour,minute,period),raw);
 }
 for(const [time,label] of [['00:00','12:00 AM'],['12:00','12:00 PM'],['13:05','1:05 PM'],['23:59','11:59 PM']])assert.equal(formatClockTime(time),label);
 for(const locale of ['en','am','om','so']){
  assert.match(formatClockTime('2026-09-01T21:05:06Z',locale,'Africa/Addis_Ababa',true),/12:05:06 AM$/);
  assert.match(formatClockTime('2026-09-01T09:05:06Z',locale),/12:05 PM$/);
 }
 assert.equal(clockTimeParts('24:00'),null);assert.equal(clockTime24('13','00','PM'),'');assert.equal(clockTime24('1','60','AM'),'');
});
