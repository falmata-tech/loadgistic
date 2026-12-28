import {formatWeekdayDate} from '../../../src/lib/date-calendar.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { ApiError } from '../src/api/response.ts';
// Run the submission handlers. Network and file selection are ports; actual
// Expo layout and private Storage authorization have separate audit receipts.
function submission({ request = async () => ({ ok: true }), reload = async () => true, managerName='Owner' } = {}) {
    const states = [], refs = [];
    let si = 0, ri = 0;
    const selection = { file: null, setFile(value) { selection.file = value; } };
    const element = (type, props, key) => ({ type, key, props: props || {} });
    const react = { useState(initial) { const n = si++; if (!(n in states))
            states[n] = initial; return [states[n], value => states[n] = typeof value === 'function' ? value(states[n]) : value]; }, useRef(initial) { const n = ri++; return refs[n] || (refs[n] = { current: initial }); } };
    const navigations=[];
    const imports = { react, '../../../../src/lib/date-calendar.js':{formatWeekdayDate},'react/jsx-runtime': { jsx: element, jsxs: element }, 'react-native': {StyleSheet:{create:value=>value}}, 'expo-router':{router:{push:href=>navigations.push(href)}},'../api/response': { ApiError }, '../session/provider': { useAccount: () => ({ request }) }, '../hooks/account-query': {}, '../localization/provider': { useLanguage: () => ({ t: message => message }) }, './ui': { Button: 'Button', Copy: 'Copy', ErrorText: 'ErrorText', Field: 'Field',palette:{} }, './app-icon':{AppIcon:'AppIcon'},'./choices': { Choices: 'Choices' }, './document-upload-view': { DocumentUploadView: 'DocumentUploadView' }, './date-picker': { DatePicker: 'DatePicker' }, './private-file': { FilePicker: 'FilePicker', useFileSelection: () => selection, uploadBody: (command, file) => ({ command, file }) }, './submitted-documents':{SubmittedDocuments:'SubmittedDocuments'},'./business-directory': {}, '../../../../src/lib/business-directory/client-contract.js': { businessDocumentLabel: type => type } };
    const source = readFileSync(new URL('../src/components/business-documents.tsx', import.meta.url), 'utf8') + '\nexport {Submit};';
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, exports = {};
    new Function('require', 'exports', code)(name => { assert.ok(name in imports, name); return imports[name]; }, exports);
    const data = { workspaceId: 'workspace',name:'Owner business',handle:'owner-business',managerName, subjects: [{ allowedTypes: ['IDENTITY', 'BUSINESS_LICENSE','BUSINESS_ADDRESS'] }] };
    return { selection,navigations,data, render() { si = ri = 0; return exports.Submit({ data, reload }); } };
}
const nodes = value => !value || typeof value !== 'object' ? [] : Array.isArray(value) ? value.flatMap(nodes) : [value, ...nodes(value.props?.children)];
const find = (tree, type, predicate = () => true) => nodes(tree).find(node => node.type === type && predicate(node));
const button = (tree, message) => find(tree, 'Button', node => node.props.message === message);
const settle = async () => { for (let n = 0; n < 12; n++)
    await Promise.resolve(); };
function fill(view) {
    button(view.render(), 'Submit document').props.onPress();
    find(view.render(), 'Choices').props.onChange('IDENTITY');
    find(view.render(), 'Field').props.onChangeText('Identity document');
    find(view.render(), 'DatePicker').props.onChange('2027-01-01');
    view.selection.file = { name: 'identity.pdf', type: 'application/pdf' };
}
test('changing a business document type clears the old evidence and remounts its pending picker', () => {
    const view = submission();
    fill(view);
    const previous = find(view.render(), 'FilePicker').key;
    find(view.render(), 'Choices').props.onChange('BUSINESS_LICENSE');
    const next = view.render();
    assert.equal(view.selection.file, null);
    assert.equal(find(next, 'Field').props.value, '');
    assert.equal(find(next, 'DatePicker').props.value, '');
    assert.notEqual(find(next, 'FilePicker').key, previous);
    assert.equal(button(next, 'Send for review').props.disabled, true);
});
test('unknown business document results require a read before another send and keep the draft for history review', async () => {
    for (const failure of [new ApiError(0, 'CONNECTION_FAILED', 'Interrupted'), new ApiError(503, 'UNAVAILABLE', 'Temporary'), new ApiError(409, 'CONFLICT', 'Review pending'), new TypeError('Unusable acknowledgment')]) {
        let writes = 0, reads = 0;
        const view = submission({ request: async () => { writes++; throw failure; }, reload: async () => { reads++; return reads > 1; } });
        fill(view);
        const original = view.selection.file;
        button(view.render(), 'Send for review').props.onPress();
        await settle();
        let tree = view.render();
        assert.equal(button(tree, 'Send for review'), undefined);
        assert.equal(find(tree, 'FilePicker'), undefined);
        assert.equal(find(tree, 'DocumentUploadView').props.busy, false);
        find(tree, 'DocumentUploadView').props.onClose();
        assert.equal(find(view.render(), 'DocumentUploadView'), undefined);
        button(view.render(), 'Submit document').props.onPress();
        tree = view.render();
        assert.equal(button(tree, 'Send for review'), undefined, 'Closing an offline task must retain its read-before-retry checkpoint.');
        button(tree, 'Refresh documents').props.onPress();
        await settle();
        assert.equal(writes, 1);
        assert.equal(reads, 1);
        button(view.render(), 'Refresh documents').props.onPress();
        await settle();
        tree = view.render();
        assert.equal(find(tree, 'DocumentUploadView'), undefined);
        assert.ok(find(tree, 'ErrorText', node => node.props.message === 'Could not confirm submission. Check your documents before sending it again.'));
        button(tree, 'Submit document').props.onPress();
        tree = view.render();
        assert.equal(find(tree, 'Field').props.value, 'Identity document');
        assert.equal(view.selection.file, original);
        assert.equal(writes, 1);
        assert.equal(reads, 2);
    }
});
test('an acknowledged business upload retries only the read while validation failure keeps an editable same-target draft', async () => {
    let writes = 0, reads = 0;
    const view = submission({ request: async () => { writes++; return { ok: true }; }, reload: async () => ++reads > 1 });
    fill(view);
    button(view.render(), 'Send for review').props.onPress();
    await settle();
    assert.equal(view.selection.file, null);
    button(view.render(), 'Reload saved change').props.onPress();
    await settle();
    assert.equal(writes, 1);
    assert.equal(reads, 2);
    assert.ok(find(view.render(), 'Copy', node => node.props.children === 'Document submitted for review.'));
    const rejected = submission({ request: async () => { throw new ApiError(400, 'BAD_DOCUMENT', 'Choose a readable PDF.'); } });
    fill(rejected);
    const file = rejected.selection.file;
    button(rejected.render(), 'Send for review').props.onPress();
    await settle();
    const tree = rejected.render();
    assert.ok(button(tree, 'Send for review'));
    assert.equal(rejected.selection.file, file);
    assert.equal(find(tree, 'Field').props.value, 'Identity document');
    assert.equal(find(tree, 'ErrorText').props.message, 'Choose a readable PDF.');
});

test('missing business owner name leads to private account details before any ID upload',()=>{
 const view=submission({managerName:null});
 button(view.render(),'Submit document').props.onPress();
 find(view.render(),'Choices').props.onChange('IDENTITY');
 const tree=view.render();
 assert.equal(find(tree,'FilePicker'),undefined);
 assert.equal(button(tree,'Send for review'),undefined);
 assert.equal(find(tree,'DocumentUploadView').props.subject,'Owner business · @owner-business');
 button(tree,'Edit account details').props.onPress();
 assert.deepEqual(view.navigations,['/account-details']);
 assert.equal(find(view.render(),'DocumentUploadView'),undefined);
});

test('a rejected owner-name precondition is actionable and never becomes an uncertain upload',async()=>{
 let writes=0;
 const view=submission({request:async()=>{writes++;throw new ApiError(409,'BUSINESS_MANAGER_NAME_REQUIRED','Add your first name in Account details before submitting your National ID.');}});
 fill(view);button(view.render(),'Send for review').props.onPress();await settle();
 const tree=view.render();
 assert.ok(button(tree,'Edit account details'));
 assert.equal(button(tree,'Refresh documents'),undefined);
 assert.equal(button(tree,'Send for review'),undefined);
 assert.equal(writes,1);
 button(tree,'Edit account details').props.onPress();
 assert.deepEqual(view.navigations,['/account-details']);
});
