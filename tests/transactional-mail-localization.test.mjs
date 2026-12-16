import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LANGUAGES} from '../src/lib/i18n/core.js';
import {buildEmailMessage} from '../src/lib/email-templates.js';

const code='471923';
const url='https://loadgistic.com/track';
const shipment={code:'LGX-LOCAL',providerName:'Fleet <example>',origin:'Origin',destination:'Destination'};
const userMail=[
  {template:'tracking-started',shipment,tracking:{url,code:'unexposed-tracking-code'}},
  {template:'tracking-completed',shipment,account:{url}},
  {template:'tracking-access-code',access:{url,code}},
  {template:'assisted-matching-access',access:{url,code}},
  {template:'capacity-reminder',url},
  {template:'fleet-driver-invitation',url,organizationName:'Fleet <example>'},
  {template:'business-team-invitation',url,organizationName:'Team <example>'},
];

test('each Auth template includes four tagged languages and a single credential',()=>{
  const config=readFileSync(new URL('../supabase/config.toml',import.meta.url),'utf8');
  for(const [name,credential] of [['sign-in-code','Token'],['signup-code','Token'],['email-change','ConfirmationURL']]){
    const html=readFileSync(new URL('../supabase/templates/'+name+'.html',import.meta.url),'utf8');
    assert.ok(config.includes('content_path = "./supabase/templates/'+name+'.html"'));
    for(const {code:locale} of LANGUAGES)assert.ok(html.includes('<section lang="'+locale+'"'));
    assert.deepEqual([...html.matchAll(/\{\{\s*\.(\w+)\s*\}\}/g)].map(match=>match[1]),[credential]);
  }
});

test('customer-facing transactional mail has four-language instructions and one action',()=>{
  for(const payload of userMail){
    const mail=buildEmailMessage({...payload,to:'fixture@example.test'});
    for(const {code:locale} of LANGUAGES){
      assert.equal(mail.html.split('<p lang="'+locale+'"').length-1,1,payload.template+' '+locale);
      assert.ok(mail.html.includes('<span lang="'+locale+'"'),payload.template+' '+locale+' action');
    }
    assert.deepEqual([...mail.html.matchAll(/<a href="([^"]+)"/g)].map(match=>match[1]),[url]);
    assert.equal(mail.text.split(url).length-1,1);
    const singleCode=payload.access?1:0;
    assert.equal(mail.html.split(code).length-1,singleCode);
    assert.equal(mail.text.split(code).length-1,singleCode);
    assert.doesNotMatch(mail.html,/<example>|unexposed-tracking-code/);
    assert.doesNotMatch(mail.text,/unexposed-tracking-code/);
  }
});
