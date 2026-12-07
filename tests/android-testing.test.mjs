import test from 'node:test';
import assert from 'node:assert/strict';
import {androidTestingEmail} from '../src/lib/android-testing.js';
import {buildEmailMessage} from '../src/lib/email-templates.js';
import {privacyContact} from '../src/lib/privacy-copy.js';

test('closed testing accepts a Gmail address and counts its aliases as one mailbox',()=>{
 assert.deepEqual(androidTestingEmail('  Test.Driver+Android-night@GMAIL.com  '),{
  email:'test.driver+android-night@gmail.com',mailbox:'testdriver@gmail.com'
 });
 for(const invalid of ['tester@example.test','tester@gmail.com.example.test','tester@@gmail.com','test..driver@gmail.com',
  'tester@gmail.com\nBcc: another@gmail.com','tester <tester@gmail.com>',`${'a'.repeat(65)}@gmail.com`]){
  assert.equal(androidTestingEmail(invalid),null,invalid);
 }
});

test('the tester request is addressed to the operator with a separate applicant address',()=>{
 const applicant='test.driver+android@gmail.com';
 const message=buildEmailMessage({template:'android-testing-request',to:privacyContact,applicant});
 assert.equal(message.to,privacyContact);
 assert.notEqual(message.to,applicant);
 assert.match(message.subject,/Android closed-testing request/);
 assert.ok(message.text.includes(applicant)&&message.html.includes(applicant));
 assert.match(message.text,/If approved, add this Gmail address/);
});
