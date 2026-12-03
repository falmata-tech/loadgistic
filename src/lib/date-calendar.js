const dayMs = 86_400_000;
const formatters = new Map();
// Some browser and Android ICU builds omit these two supported app locales.
// Full ICU supplies the labels below. Both use the same Gregorian field order
// and Latin digits as en-US. Intl still computes dates, zone offsets and the
// Ethiopic calendar, including its thirteenth month.
const dateNames={
  om:{
    long:['Dilbata','Wiixata','Kibxata','Roobii','Kamisa','Jimaata','Sanbata'],
    short:['Dil','Wix','Kib','Rob','Kam','Jim','San'],
    gregory:['Amajjii','Guraandhala','Bitootessa','Eebila','Caamsaa','Waxabajjii','Adoolessa','Hagayya','Fulbaana','Onkoloolessa','Sadaasa','Mudde'],
    ethiopic:['Fulbaana','Guraandhala','Sadaasa','Mudde','Amajji','Waxabajjii','Bitootessa','Eebila','Caamsaa','Onkoloolessa','Adoolessa','Hagayya','Qaam’ee'],
  },
  so:{
    long:['Axad','Isniin','Talaado','Arbaco','Khamiis','Jimco','Sabti'],
    short:['Axd','Isn','Tldo','Arbc','Khms','Jmc','Sbti'],
    gregory:['Janaayo','Febraayo','Maarso','Abriil','Maayo','Juun','Luulyo','Agosto','Sebtembar','Oktoobar','Noofeembar','Diseembar'],
    standalone:{0:'Jannaayo',7:'Ogosto',8:'Sebteembar'},
  },
};
const englishWeek=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function dateFormatter(locale,options) {
  const language=typeof locale==='string'?locale.split('-')[0]:'';
  const names=Object.hasOwn(dateNames,language)?dateNames[language]:null;
  if(!names||Intl.DateTimeFormat.supportedLocalesOf?.([locale])?.length) return new Intl.DateTimeFormat(locale,options);
  const native=new Intl.DateTimeFormat('en-US',options);
  const months=options.month==='long'&&names[options.calendar];
  const standalone=options.calendar==='gregory'&&!options.day&&!options.year?names.standalone:null;
  const monthNumber=months&&new Intl.DateTimeFormat('en-US',{calendar:options.calendar,timeZone:options.timeZone,month:'numeric'});
  function formatToParts(date) {
    return native.formatToParts(date).map(part=>{
      if(part.type==='weekday'&&names[options.weekday]){
        const index=englishWeek.indexOf(part.value.slice(0,3));
        return {...part,value:names[options.weekday][index]};
      }
      if(part.type==='month'&&monthNumber){
        const index=Number(monthNumber.format(date))-1;
        return {...part,value:standalone?.[index]||months[index]};
      }
      return part;
    });
  }
  return {formatToParts,format:date=>formatToParts(date).map(part=>part.value).join('')};
}
function formatter(locale, options) {
  const key = JSON.stringify([locale,options]);
  if (!formatters.has(key)) formatters.set(key,dateFormatter(locale,{calendar:'gregory',timeZone:'UTC',...options}));
  return formatters.get(key);
}
export function dateOnly(value) {
  if (typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date=new Date(`${value}T12:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value ? date : null;
}
export function clockTimeParts(value) {
  if (typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hour,minute]=value.split(':');
  return {hour:String(Number(hour)%12||12),minute,period:Number(hour)<12?'AM':'PM'};
}
export function clockTime24(hour,minute,period) {
  if (!/^(?:0?[1-9]|1[0-2])$/.test(String(hour))||!/^\d{2}$/.test(String(minute))||Number(minute)>59||!['AM','PM'].includes(period)) return '';
  return String(Number(hour)%12+(period==='PM'?12:0)).padStart(2,'0')+':'+minute;
}
export function formatClockTime(value,locale='en',timeZone='Africa/Addis_Ababa',seconds=false) {
  // SQL time columns can include seconds; a wall clock has no zone to convert.
  const raw=typeof value==='string'&&/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(?:\.\d+)?)?$/.test(value)?value:null;
  const wallClock=raw&&clockTimeParts(raw.slice(0,5));
  if (wallClock) return wallClock.hour+':'+wallClock.minute+(seconds?':'+(raw.slice(6,8)||'00'):'')+' '+wallClock.period;
  const instant=value instanceof Date?value:typeof value==='string'&&/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)?new Date(value):null;
  if (!instant||!Number.isFinite(instant.getTime())) return '';
  const fields={timeZone,hourCycle:'h12',hour:'numeric',minute:'2-digit'};
  if(seconds) fields.second='2-digit';
  const parts=Object.fromEntries(formatter(locale,fields).formatToParts(instant).map(({type,value})=>[type,value]));
  const period=formatter('en-US',{timeZone,hourCycle:'h12',hour:'numeric'}).formatToParts(instant).find(part=>part.type==='dayPeriod').value;
  return parts.hour+':'+parts.minute+(seconds?':'+parts.second:'')+' '+period;
}
/** Date-only values are civil Gregorian dates. Zoned instants first take the
 * weekday of their displayed time zone, including across midnight. */
export function formatWeekdayDate(value,locale='en',options={}) {
  const civil=typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value);
  const date=civil?dateOnly(value):value instanceof Date?value:typeof value==='string'&&value?new Date(value):null;
  if(!date||!Number.isFinite(date.getTime()))return '';
  const timeZone=civil?'UTC':options.timeZone||'Africa/Addis_Ababa';
  const weekday=formatter(locale,{timeZone,weekday:'long'}).format(date);
  const fields={timeZone,month:'long',day:'numeric'};
  if(showYear(civil?value:todayDate(date,timeZone),options))fields.year='numeric';
  const label=weekday+', '+formatter(locale,fields).format(date);
  return options.time&&!civil?label+', '+formatClockTime(date,locale,timeZone,options.seconds):label;
}
function nearNewYear(isoDate) {
  const monthDay=isoDate.slice(5);
  return monthDay>='12-18'||monthDay<='01-15';
}
function showYear(isoDate,{now=new Date(),timeZone='Africa/Addis_Ababa',year}={}) {
  const today=todayDate(now,timeZone);
  return year===true||isoDate.slice(0,4)!==today.slice(0,4)||nearNewYear(isoDate)||nearNewYear(today);
}
export function todayDate(now=new Date(),timeZone) {
  if(timeZone){
    const parts=formatter('en',{timeZone,numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
    const civil=Object.fromEntries(parts.map(({type,value})=>[type,value]));
    return [civil.year.padStart(4,'0'),civil.month,civil.day].join('-');
  }
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
}
export function shiftDate(value, days) {
  const date=dateOnly(value);if(!date || !Number.isInteger(days)) throw Error('INVALID_DATE');
  return new Date(date.getTime()+days*dayMs).toISOString().slice(0,10);
}
function monthDate(year,month,day){const date=new Date('2000-01-01T12:00:00.000Z');date.setUTCFullYear(year,month,day);return date;}
export function calendarDates(value, view='week') {
  const date=dateOnly(value);if(!date) throw Error('INVALID_DATE');
  const monthStart=`${value.slice(0,7)}-01`;
  const anchor=view==='month'?monthStart:value;
  const anchorDate=dateOnly(anchor);
  const start=shiftDate(anchor,-((anchorDate.getUTCDay()+6)%7));
  const days=view==='month'?Math.ceil((((dateOnly(monthStart).getUTCDay()+6)%7)+monthDate(date.getUTCFullYear(),date.getUTCMonth()+1,0).getUTCDate())/7)*7:7;
  return Array.from({length:days},(_,index)=>shiftDate(start,index));
}
export function shiftCalendar(value,view,direction) {
  if(![-1,1].includes(direction)||!dateOnly(value)) throw Error('INVALID_DATE');
  if(view!=='month')return shiftDate(value,7*direction);
  const date=dateOnly(value);
  return monthDate(date.getUTCFullYear(),date.getUTCMonth()+direction,1).toISOString().slice(0,10);
}
export function dateAllowed(value,min='',max='') {
  return Boolean(dateOnly(value))&&(!min||value>=min)&&(!max||value<=max);
}
let ethiopic;
export function ethiopianDate(value,locale='en') {
  const date=dateOnly(value);if(!date)return null;
  try {
    if(ethiopic===undefined){
      const test=new Intl.DateTimeFormat('en',{calendar:'ethiopic',timeZone:'UTC',year:'numeric',month:'numeric',day:'numeric'});
      const parts=Object.fromEntries(test.formatToParts(dateOnly('2023-09-12')).map(part=>[part.type,part.value]));
      ethiopic=test.resolvedOptions().calendar==='ethiopic'&&parts.year==='2016'&&parts.month==='1'&&parts.day==='1';
    }
    if(!ethiopic)return null;
    const parts=formatter(locale,{calendar:'ethiopic',year:'numeric',month:'long',day:'numeric'}).formatToParts(date);
    const get=type=>parts.find(part=>part.type===type)?.value||'';
    // ICU supplies the Ethiopic era even when it was not requested. Different
    // runtimes spell it differently. Keep the localized date and its separators.
    const datePart=part=>['year','month','day'].includes(part.type);
    const first=parts.findIndex(datePart),last=parts.length-1-[...parts].reverse().findIndex(datePart);
    const label=parts.slice(first,last+1).filter(part=>part.type!=='era').map(part=>part.value).join('').trim();
    return {day:get('day'),month:get('month'),year:get('year'),label};
  }catch{return null;}
}
export function calendarDay(value,locale='en',options={}) {
  const date=dateOnly(value);if(!date)throw Error('INVALID_DATE');
  return {weekday:formatter(locale,{weekday:'short'}).format(date),day:formatter(locale,{day:'numeric'}).format(date),
    label:formatWeekdayDate(value,locale,options),ethiopian:ethiopianDate(value,locale)};
}
export function calendarPeriod(value,view,locale='en',options={}) {
  const dates=calendarDates(value,view);
  if(view==='month')return formatter(locale,showYear(value,options)?{month:'long',year:'numeric'}:{month:'long'}).format(dateOnly(value));
  return `${formatWeekdayDate(dates[0],locale,options)} – ${formatWeekdayDate(dates[6],locale,options)}`;
}
