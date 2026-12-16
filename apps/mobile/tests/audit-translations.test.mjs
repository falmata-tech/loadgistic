import test from 'node:test';
import assert from 'node:assert/strict';
import {auditTranslationSources} from '../scripts/audit-translations.mjs';

const source=`
<>
 <LoadingSkeleton accessibilityLabel="Loading the fleet" />
 <Switch accessibilityLabel={ready ? 'Enable sharing' : 'Disable sharing'} />
 <LoadingSpinner accessibilityLabel={shipment.name} />
 <Switch accessibilityLabel={userLabel} />
 <Text>{shipment.name}</Text>
</>`;
const sources=[['fixture.tsx',source]];
const translated={
 am:{'Loading the fleet':'ጭነት መኪኖች እየተጫኑ ነው','Enable sharing':'ማጋራትን አብራ','Disable sharing':'ማጋራትን አጥፋ'},
 om:{'Loading the fleet':'Konkolaattota feʼumsaa feʼaa jira','Enable sharing':'Qooduu bani','Disable sharing':'Qooduu dhaamsi'},
 so:{'Loading the fleet':'Gaadiidka waa la soo furayaa','Enable sharing':'Oggolow wadaagidda','Disable sharing':'Jooji wadaagidda'},
};

test('strict native translation audit inventories fixed loading and switch labels, but excludes dynamic content',()=>{
 const complete=auditTranslationSources(sources,translated,{strict:true});
 assert.equal(complete.exitCode,0);
 assert.equal(complete.report.messages,3);
 assert.deepEqual(complete.report.items,[]);

 const missing=auditTranslationSources(sources,{
  am:{...translated.am,'Loading the fleet':''},
  om:{...translated.om,'Enable sharing':undefined,'Disable sharing':''},
  so:translated.so,
 },{strict:true});
 assert.equal(missing.exitCode,1);
 assert.deepEqual(missing.report.items.map(({message,locales})=>[message,locales]),[
  ['Disable sharing',['om']],
  ['Enable sharing',['om']],
  ['Loading the fleet',['am']],
 ]);
 assert.ok(missing.report.items.every(({locations})=>locations.some(location=>location.includes('fixture.tsx:'))));
 assert.equal(auditTranslationSources(sources,{am:{},om:{}},{strict:false}).exitCode,0,'report-only mode remains nonblocking');
});


test('strict native translation audit covers fixed branches inside translation calls',()=>{
 const sources=[['states.tsx',`<Text>{t(workspace ? 'Logistics provider' : 'Transporter')}</Text><Text>{t(record.name)}</Text>`]];
 const {report,exitCode}=auditTranslationSources(sources,{
  am:{'Logistics provider':'የሎጂስቲክስ አቅራቢ',Transporter:'አጓጓዥ'},
  om:{'Logistics provider':'Dhiyeessaa loojistikii',Transporter:'Geejjibaa'},
  so:{Transporter:'Gaadiidle'},
 },{strict:true});
 assert.equal(exitCode,1);
 assert.equal(report.messages,2);
 assert.deepEqual(report.items.map(({message,locales})=>[message,locales]),[['Logistics provider',['so']]]);
});
