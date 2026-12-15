import test from 'node:test';
import assert from 'node:assert/strict';
import {pasteUsername} from '../src/lib/username-input.js';
import {normalizeUsername} from '../src/lib/account-username.js';
import {businessCreation} from '../src/lib/business-workspaces/domain.js';

function paste(value,maximum,copied,start=0,end=value.length){
 let prevented=false;const events=[];
 const field={value,maxLength:maximum,selectionStart:start,selectionEnd:end,
  setRangeText(text,a,b){this.value=this.value.slice(0,a)+text+this.value.slice(b);},dispatchEvent(event){events.push(event.type);}};
 pasteUsername({currentTarget:field,clipboardData:{getData:()=>copied},preventDefault(){prevented=true;}});
 return{value:field.value,prevented,events};
}
test('a copied maximum-length @username keeps every canonical character before browser maxlength',()=>{
 const business=paste('',60,'@'+'B'.repeat(60));assert.equal(business.value,'b'.repeat(60));assert.equal(business.prevented,true);assert.deepEqual(business.events,['input']);
 assert.equal(businessCreation({name:'Local example',handle:business.value,kind:'BROKER'}).handle,business.value);
 const personal=paste('',64,'@'+'P'.repeat(64));assert.equal(personal.value,'p'.repeat(64));assert.equal(normalizeUsername(personal.value),personal.value);
});
test('username paste preserves unselected text, honours remaining space and leaves ordinary paste to the browser',()=>{
 assert.equal(paste('abxxcd',8,'@NAME',2,4).value,'abnamecd');
 assert.equal(paste('abxxcd',6,'@NAME',2,4).value,'abnacd');
 const plain=paste('current',64,'Plain-Name');assert.equal(plain.prevented,false);assert.equal(plain.value,'current');assert.deepEqual(plain.events,[]);
});
