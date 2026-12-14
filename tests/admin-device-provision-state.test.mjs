import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';

function runtime({respond=async()=>assert.fail('Unavailable setup must not submit')}={}){
  const state=[],refs=[],destinations=[],requests=[];let cursor=0,reference=0,writes=0;
  const react={useRef(value){const key=reference++;return refs[key]??={current:value};},useState(initial){const key=cursor++;if(!(key in state))state[key]=initial;return[state[key],value=>{state[key]=value;}];}};
  const ports={react:{__esModule:true,default:react},'react/jsx-runtime':jsx,'./localization':{Text:()=>null,FeedbackText:()=>null,useTranslation:()=>({t:value=>value})},'@/lib/browser-request':{browserRequest:async(...args)=>{writes++;requests.push(args);return respond(...args);}}};
  const code=ts.transpileModule(readFileSync('src/components/admin-device-provision.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
  class FormData{constructor(values){this.values=values||{};}get(key){return this.values[key]??null;}}
  const exports={};new Function('require','exports','FormData','window',code)(name=>{assert.ok(name in ports,name);return ports[name];},exports,FormData,{location:{assign:path=>destinations.push(path)}});
  const base={owners:[{id:'owner',kind:'ORGANIZATION',name:'Provider'}],selectedOwnerId:'owner',gatewayId:'',demoGatewayId:'',demoFixtures:[],syntheticOnlyLocal:false,query:'',providerPage:1};
  return {render(props={}){cursor=reference=0;return exports.AdminDeviceProvision({...base,...props});},destinations,requests,get writes(){return writes;}};
}
function all(node,type){
  if(node===null||node===undefined||typeof node!=='object')return [];
  if(Array.isArray(node))return node.flatMap(item=>all(item,type));
  return [...(node.type===type?[node]:[]),...all(node.props?.children,type)];
}
function mode(tree){return all(tree,'select').find(item=>item.props.name==='mode');}
function save(tree){return all(tree,'button')[0];}

test('missing gateways show a named unavailable type and deny manual submit despite stale ready fixtures',async()=>{
  const app=runtime(),tree=app.render({demoFixtures:[{imei:'fictional',ready:true,linked:false,label:'Configured earlier'}]});
  assert.equal(mode(tree).props.disabled,true);
  assert.equal(mode(tree).props.value,'DEMO');
  assert.deepEqual(all(mode(tree),'option').map(item=>item.props.children),['Example GPS device']);
  assert.equal(save(tree).props.disabled,true);
  assert.equal(all(tree,'p').filter(item=>item.props.role==='status').length,1);
  await tree.props.onSubmit({preventDefault(){}});assert.equal(app.writes,0);
});
test('only configured tracker types can be selected, with exact fixture readiness retained',()=>{
  const app=runtime();let tree=app.render({gatewayId:'physical'});
  assert.equal(mode(tree).props.value,'REAL');assert.equal(save(tree).props.disabled,false);
  assert.deepEqual(all(mode(tree),'option').map(item=>item.props.value),['REAL']);
  tree=app.render({demoGatewayId:'demo',demoFixtures:[]});
  assert.equal(mode(tree).props.value,'DEMO');assert.equal(save(tree).props.disabled,true);
  tree=app.render({demoGatewayId:'demo',demoFixtures:[{imei:'fictional',ready:true,linked:false,label:'Ready'}]});
  assert.equal(save(tree).props.disabled,false);
  tree=app.render({gatewayId:'physical',syntheticOnlyLocal:true});
  assert.equal(mode(tree).props.disabled,true);assert.equal(save(tree).props.disabled,true);
});
test('gateway configuration changes reconcile a previously selected tracker type',()=>{
  const app=runtime();let tree=app.render({gatewayId:'physical',demoGatewayId:'demo'});
  assert.equal(mode(tree).props.value,'REAL');mode(tree).props.onChange({target:{value:'DEMO'}});
  tree=app.render({gatewayId:'physical',demoGatewayId:'demo'});assert.equal(mode(tree).props.value,'DEMO');
  tree=app.render({gatewayId:'physical'});assert.equal(mode(tree).props.value,'REAL');
  assert.equal(all(tree,'input').some(item=>item.props.name==='model'),true);
  tree=app.render();assert.equal(mode(tree).props.value,'DEMO');assert.equal(save(tree).props.disabled,true);
});

test('uncertain enrollment reads the same provider instead of allowing an edited second registration',async()=>{
  const props={demoGatewayId:'demo',query:'Provider name',providerPage:3,demoFixtures:[{imei:'fictional',ready:true,linked:false,label:'Ready'}]};
  const event={preventDefault(){},currentTarget:{imei:'fictional'}};
  for(const outcome of ['LOST','PENDING','UNAVAILABLE','MALFORMED','SAVED']){
    const app=runtime({respond:async()=>{
      if(outcome==='LOST')throw TypeError('response lost after registration');
      return {response:{ok:['SAVED','MALFORMED'].includes(outcome),status:outcome==='PENDING'?409:outcome==='UNAVAILABLE'?503:200},data:outcome==='SAVED'?{ok:true,result:{id:'00000000-0000-4000-8000-000000000001',revision:'2026-12-06T12:00:00Z'}}:outcome==='MALFORMED'?{ok:true}:{error:{code:outcome==='PENDING'?'GATEWAY_REGISTRATION_PENDING_LINK':'UNAVAILABLE'}}};
    }});
    await app.render(props).props.onSubmit(event);
    let tree=app.render(props);
    assert.equal(all(tree,'fieldset')[0].props.disabled,true,outcome);
    assert.equal(tree.props['aria-busy'],true,'The enclosing editor must not discard the unresolved enrollment checkpoint');
    assert.equal(app.writes,1);
    await tree.props.onSubmit(event);assert.equal(app.writes,1,'No retry, including before a navigation completes');
    const refresh=all(tree,'button').find(button=>button.props.type==='button');assert.ok(refresh);
    refresh.props.onClick();
    assert.equal(app.destinations.at(-1),'/admin/devices?q=Provider+name&page=3&owner=owner&kind=ORGANIZATION');
    assert.equal(JSON.parse(app.requests[0][1].body).imei,'fictional');
  }
});
test('definitive validation rejection preserves an editable same-provider form',async()=>{
  for(const status of [400,413,415,422,429]){
    const app=runtime({respond:async()=>({response:{ok:false,status},data:{error:{code:'INVALID_INPUT',message:'Check the device fields.'}}})});
    const props={demoGatewayId:'demo',demoFixtures:[{imei:'fictional',ready:true,linked:false,label:'Ready'}]};
    await app.render(props).props.onSubmit({preventDefault(){},currentTarget:{imei:'fictional'}});
    const tree=app.render(props);assert.equal(all(tree,'fieldset')[0].props.disabled,false);assert.equal(app.destinations.length,0);assert.equal(save(tree).props.disabled,false);
  }
});
