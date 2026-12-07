import test from 'node:test';
import assert from 'node:assert/strict';
import {canRetryPartnerInvitePreview,partnerInviteFeedback} from '../src/lib/partner-invite.js';

test('partner invitation fallback replaces browser and mobile transport failures',()=>{
 const fallback='Could not save the invitation. Try again.';
 for(const failure of [new DOMException('signal timed out','TimeoutError'),new TypeError('Failed to fetch'),
  Object.assign(new Error('The request took too long. Please try again.'),{code:'REQUEST_TIMEOUT'}),
  Object.assign(new Error('Could not connect.'),{code:'CONNECTION_FAILED'}),new SyntaxError('Unexpected end of JSON input')]){
  assert.equal(partnerInviteFeedback(failure,fallback),fallback);
 }
 assert.equal(partnerInviteFeedback(new Error('Sign in with the email address the sender invited.'),fallback),
  'Sign in with the email address the sender invited.');
});

test('partner invite preview retries transport and temporary server errors, not closed links',()=>{
 for(const status of [undefined,0,429,500,503])assert.equal(canRetryPartnerInvitePreview(Object.assign(new Error('Temporary failure'),{status})),true);
 for(const status of [400,403,409])assert.equal(canRetryPartnerInvitePreview(Object.assign(new Error('Invalid or closed link'),{status})),false);
});
