import * as marketingRouting from '../src/lib/i18n/marketing-routing.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import ts from 'typescript';

const require=createRequire(import.meta.url);
function component(file,dependencies){
  const source=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}
  }).outputText;
  const exports={};
  new Function('require','exports',source)(name=>Object.hasOwn(dependencies,name)?dependencies[name]:require(name),exports);
  return exports;
}
const loading=component('../src/components/loading-state.tsx',{'./localization':{
  Text:({message})=>message,
  Localized:({as,copy,...props})=>React.createElement(as,props)
}});
const render=element=>renderToStaticMarkup(element);

test('identity and workspace selection reserve a neutral surface until the account resolves',()=>{
  const identity=component('../src/components/route-loading.tsx',{'./loading-state':loading});
  for(const [path,kind] of [['workspaces','records'],['username','form'],['join-fleet','form']]){
    const route=component(`../src/app/${path}/loading.tsx`,{'@/components/route-loading':identity});
    const html=render(React.createElement(route.default));
    assert.match(html,new RegExp(`data-loading-surface="${kind}"`));
    assert.equal(html.includes('skeleton-map-canvas'),false);
    assert.equal((html.match(/role="status"/g)||[]).length,1);
    assert.match(html,/aria-busy="true"/);
    assert.doesNotMatch(html,/<(?:a|button|input|select)\b|public-header|account-name/,
      'a loading surface must not invent an identity, available controls or public navigation');
  }
});

test('surface decoration is hidden and every pending task has one concise status',()=>{
  for(const kind of['map','records','form','chat','article','media']){
    const html=render(React.createElement(loading.SurfaceSkeleton,{kind,label:'Loading workspace'}));
    assert.equal((html.match(/role="status"/g)||[]).length,1);
    assert.match(html,/<span class="sr-only" role="status">Loading workspace<\/span>/);
    assert.match(html,/<div class="skeleton-decoration" aria-hidden="true">/);
    assert.doesNotMatch(html,/aria-valuenow|%|<button/);
  }
});

test('member route placeholders only occupy the content region within the authenticated shell',()=>{
  for(const [pathname,kind] of [['/app/business/capacity','map'],['/app/support','chat'],['/app/fleet','records'],['/app/fleet/new','form']]){
    const route=component('../src/app/app/loading.tsx',{
      'next/navigation':{usePathname:()=>pathname},'@/components/loading-state':loading
    });
    const html=render(React.createElement(route.default));
    assert.match(html,new RegExp(`data-loading-surface="${kind}"`));
    assert.equal(html.includes('skeleton-map-canvas'),kind==='map');
    assert.doesNotMatch(html,/app-route-loading|<main|<header|<nav/);
  }
});

test('destination placeholders follow the selected task, including translated URLs and fleet filters',()=>{
  const {loadingSurface}=component('../src/components/navigation-link.tsx',{
    react:{default:React},'./loading-state':loading,'./navigation-link.module.css':{},
    '@/lib/i18n/marketing-routing.js':marketingRouting
  });
  for(const [path,kind] of [
    ['/?view=private','map'],['/?view=partners','records'],['/browse/om/for-transporters','map'],
    ['/browse/am/for-transporters/logistics-providers','records'],['/app/home?view=drivers','records'],
    ['/app/home/vehicles?layout=map','map'],['/app/home/vehicles?scope=retired&layout=map','records'],
    ['/app/support','chat'],['/install?view=android-testing','form'],['/privacy','article']
  ])assert.equal(loadingSurface(new URL(path,'https://loadgistic.test')),kind,path);
});
