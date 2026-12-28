import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { ApiError } from '../src/api/response.ts';
const nodes = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
const find = (tree, type, predicate = () => true) => nodes(tree).find(node => node.type === type && predicate(node));
const button = (tree, message) => find(tree, 'Button', node => node.props.message === message);
const settle = async () => { for (let i = 0; i < 8; i++)
    await Promise.resolve(); };
function screen(path, ports) {
    const states = [], refs = [];
    let si = 0, ri = 0;
    const React = { createElement: (type, props, ...children) => ({ type, props: { ...props, children } }), Fragment: 'Fragment' };
    const hooks = { useState(initial) { const i = si++; if (!(i in states))
            states[i] = initial; return [states[i], value => states[i] = typeof value === 'function' ? value(states[i]) : value]; }, useRef(initial) { const i = ri++; return refs[i] || (refs[i] = { current: initial }); } };
    const parsed = ts.createSourceFile(path, readFileSync(new URL(path, import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const source = ts.createPrinter().printFile(ts.factory.updateSourceFile(parsed, parsed.statements.filter(node => !ts.isImportDeclaration(node))));
    const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React } }).outputText, exports = {};
    const values = { React, ...hooks, ApiError, useLanguage: () => ({ t: message => message }), useFocusEffect() { }, useCallback: value => value, StyleSheet: { create: value => value }, palette: {}, ...Object.fromEntries(['View', 'Text', 'Pressable', 'Copy', 'Button', 'ErrorText', 'ConfirmationButton', 'AppIcon', 'Field', 'LoadingSpinner','LoadingSkeleton'].map(key => [key, key])), ...ports };
    new Function(...Object.keys(values), 'exports', code)(...Object.values(values), exports);
    return (component, props) => { si = ri = 0; return exports[component](props); };
}
for (const kind of ['ACCOUNT', 'BUSINESS'])
    test(kind + ' vehicle share holds unknown writes and parent exit until its read succeeds', async () => {
        let writes = 0, reads = 0, release;
        const exits = [];
        const render = screen(kind === 'ACCOUNT' ? '../src/components/account-vehicle-sharing.tsx' : '../src/components/business-capacity-sharing.tsx', {
            useAccount: () => ({ request: async () => { writes++; return new Promise((_resolve, reject) => { release = () => reject(new ApiError(503, 'UNAVAILABLE', 'Interrupted')); }); } }),
        });
        const grant = { id: 'grant', connectionId: 'connection', revision: 2, name: 'Scoped partner', handle: 'scoped-partner' };
        const props = { vehicleId: 'vehicle', legacyEmailSharing: false, grants: [grant], onLock: value => exits.push(value), reload: async () => ++reads > 1 };
        const view = () => render(kind === 'ACCOUNT' ? 'AccountVehicleSharing' : 'BusinessCapacitySharing', props);
        if (kind === 'ACCOUNT')
            button(view(), 'Share with connection').props.onPress();
        const remove = find(view(), 'ConfirmationButton', node => node.props.message === 'Remove');
        remove.props.onConfirm();
        remove.props.onConfirm();
        assert.equal(writes, 1);
        assert.equal(exits.at(-1), true);
        release();
        await settle();
        assert.equal(exits.at(-1), true);
        let tree = view();
        assert.equal(find(tree, 'ConfirmationButton', node => node.props.message === 'Remove').props.disabled, true);
        find(tree, 'ConfirmationButton', node => node.props.message === 'Remove').props.onConfirm();
        await settle();
        assert.equal(writes, 1);
        button(tree, 'Refresh').props.onPress();
        await settle();
        assert.equal(exits.at(-1), true);
        button(view(), 'Refresh').props.onPress();
        await settle();
        assert.equal(exits.at(-1), false);
        assert.equal(writes, 1);
        assert.equal(reads, 2);
        assert.equal(find(view(), 'ConfirmationButton', node => node.props.message === 'Remove').props.disabled, false);
    });

test('a private vehicle cannot offer a new share and can revoke its paused grant', async () => {
    const writes = [];
    const render = screen('../src/components/account-vehicle-sharing.tsx', {
        useAccount: () => ({ request: async (_path, body) => { writes.push(body); } }),
    });
    const props = { vehicleId: 'vehicle', legacyEmailSharing: false, externallyShareable: false, grants: [], reload: async () => true };
    let tree = render('AccountVehicleSharing', props);
    assert.equal(button(tree, 'Share with connection'), undefined);
    const paused = { ...props, grants: [{ id: 'grant', connectionId: 'connection', revision: 2, name: 'Scoped partner', effective: false }] };
    tree = render('AccountVehicleSharing', paused);
    button(tree, 'Manage vehicle sharing').props.onPress();
    tree = render('AccountVehicleSharing', paused);
    assert.equal(button(tree, 'Share vehicle'), undefined);
    assert.equal(find(tree, 'ConfirmationButton', node => node.props.message === 'Make exclusive'), undefined);
    find(tree, 'ConfirmationButton', node => node.props.message === 'Remove').props.onConfirm();
    await settle();
    assert.deepEqual(writes, [{ action: 'REVOKE', grantId: 'grant', revision: 2 }]);
    assert.ok(button(render('AccountVehicleSharing', { ...props, externallyShareable: true }), 'Share with connection'));
});

test('a paused vehicle can drop exclusivity without granting new access', async () => {
    const writes = [];
    const render = screen('../src/components/account-vehicle-sharing.tsx', {
        useAccount: () => ({ request: async (_path, body) => { writes.push(body); } }),
    });
    const props = {
        vehicleId: 'vehicle', legacyEmailSharing: false, externallyShareable: false,
        grants: [{ id: 'grant', connectionId: 'connection', revision: 2, name: 'Scoped partner', exclusive: true, effective: false }],
        reload: async () => true,
    };
    const view = () => render('AccountVehicleSharing', props);
    button(view(), 'Manage vehicle sharing').props.onPress();
    assert.equal(button(view(), 'Share vehicle'), undefined);
    find(view(), 'ConfirmationButton', node => node.props.message === 'Allow other shares').props.onConfirm();
    await settle();
    assert.deepEqual(writes, [{ action: 'GRANT', connectionId: 'connection', vehicleId: 'vehicle', revision: 2, exclusive: false }]);
});
for (const kind of ['ACCOUNT', 'BUSINESS'])
    test(kind + ' acknowledged vehicle share retries only its read', async () => {
        let writes = 0, reads = 0;
        const exits = [];
        const render = screen(kind === 'ACCOUNT' ? '../src/components/account-vehicle-sharing.tsx' : '../src/components/business-capacity-sharing.tsx', { useAccount: () => ({ request: async () => { writes++; return { id: 'grant', revision: 3, revoked: true }; } }) });
        const props = { vehicleId: 'vehicle', legacyEmailSharing: false, grants: [{ id: 'grant', connectionId: 'connection', revision: 2, name: 'Scoped partner' }], onLock: value => exits.push(value), reload: async () => ++reads > 1 };
        const view = () => render(kind === 'ACCOUNT' ? 'AccountVehicleSharing' : 'BusinessCapacitySharing', props);
        if (kind === 'ACCOUNT')
            button(view(), 'Share with connection').props.onPress();
        find(view(), 'ConfirmationButton', node => node.props.message === 'Remove').props.onConfirm();
        await settle();
        assert.equal(exits.at(-1), true);
        const action = kind === 'ACCOUNT' ? 'Refresh' : 'Reload saved change';
        button(view(), action).props.onPress();
        await settle();
        assert.equal(writes, 1);
        assert.equal(reads, 2);
        assert.equal(exits.at(-1), false);
    });

test('opening sharing from a partner row checks this exact accepted business before a deliberate grant',async()=>{
 const eligible={id:'target',status:'ACCEPTED',account:{kind:'BUSINESS',id:'team',name:'Right team'}};
 const other={...eligible,id:'another',account:{...eligible.account,id:'different',name:'Another team'}};
 for(const [scenario,rows,allowed] of [
  ['accepted',[other,eligible],true],['revoked',[other],false],
  ['pending',[other,{...eligible,status:'PENDING'}],false],
  ['wrong role',[other,{...eligible,account:{...eligible.account,kind:'ORGANIZATION'}}],false],
 ]){
  let focus;const requests=[];
  const render=screen('../src/components/account-vehicle-sharing.tsx',{
   useAccount:()=>({request:(path,body)=>requests.push([path,body])}),
   useFocusEffect:callback=>{focus=callback;},loadAcceptedConnections:async()=>rows,
  });
  const view=()=>render('AccountVehicleSharing',{vehicleId:'vehicle',targetConnectionId:'target',legacyEmailSharing:false,grants:[],reload:async()=>true});
  assert.equal(button(view(),'Share vehicle'),undefined);
  focus();await settle();const loaded=view();
  assert.equal(requests.length,0,'viewing the recipient must not create a grant');
  assert.equal(Boolean(button(loaded,'Share vehicle')),allowed,scenario);
  assert.ok(!JSON.stringify(loaded).includes('Another team'));
  if(allowed){
   assert.equal(button(loaded,'Share vehicle').props.disabled,false);
   button(loaded,'Share vehicle').props.onPress();await settle();
   assert.deepEqual(requests,[['/api/account-vehicle-shares',{action:'GRANT',connectionId:'target',vehicleId:'vehicle',exclusive:false}]]);
  }else assert.ok(find(loaded,'Copy',node=>node.props.message==='This partner is no longer available.'));
 }
});

test('a targeted vehicle share does not expose revoke buttons for another recipient',()=>{
 const render=screen('../src/components/account-vehicle-sharing.tsx',{useAccount:()=>({request:()=>assert.fail('no request needed')})});
 const grant={connectionId:'other',name:'Other team',id:'unrelated',revision:2,exclusive:true};
 const tree=render('AccountVehicleSharing',{vehicleId:'v',targetConnectionId:'chosen',legacyEmailSharing:false,grants:[grant]});
 assert.equal(find(tree,'ConfirmationButton'),undefined);
 assert.equal(button(tree,'Share vehicle'),undefined);
 assert.ok(JSON.stringify(tree).includes('Exclusive share'));
});
