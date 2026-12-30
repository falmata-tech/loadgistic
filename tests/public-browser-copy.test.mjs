import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import * as testing from '../src/lib/android-testing.js';
import {platformAbout} from '../src/lib/platform-copy.js';
import {loadEffectiveWebCatalogs} from '../scripts/lib/effective-i18n-catalogs.mjs';

const copy='Use Loadgistic in your browser to manage vehicles, share available space, plan dispatch and track shipments.';
const metadataCopy={'@/lib/i18n/marketing-metadata':{marketingMetadataCopy:async(title,description)=>({locale:'en',title,description})}};
const node=(type,props)=>({type,props:props||{}});
const nodes=value=>value==null||typeof value!=='object'?[]:Array.isArray(value)?value.flatMap(nodes):[value,...nodes(typeof value.type==='function'?value.type(value.props):value.props?.children)];
const message=(value,text)=>nodes(value).some(row=>row.type==='Text'&&row.props.message===text);
function install(){
 const code=ts.transpileModule(readFileSync('src/app/install/page.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,exports={};
 const ports={...metadataCopy,'react/jsx-runtime':{jsx:node,jsxs:node},'@/lib/seo.js':{publicPageMetadata:args=>args},'next/link':{__esModule:true,default:'Link'},'lucide-react':new Proxy({},{get:(_target,key)=>key}),'@/components/app-install':{AppInstall:'AppInstall',GooglePlayLink:'GooglePlayLink'},'@/components/public-header':{PublicHeader:'PublicHeader'},'@/components/localization':{Text:'Text'},'@/lib/android-testing.js':testing,'@/components/app-install.module.css':{__esModule:true,default:new Proxy({},{get:(_target,key)=>key})}};
 new Function('require','exports',code)(path=>{assert.ok(path in ports,path);return ports[path];},exports);return exports;
}
test('Android beta always offers a browser route without changing the testing or PWA actions',async()=>{
 const page=install();
 for(const status of [undefined,'received','invalid','busy','unavailable']){
  const tree=await page.default({searchParams:Promise.resolve({view:testing.androidTestingView,status})}),all=nodes(tree);
  const browser=all.find(row=>row.type==='Link'&&message(row,'Continue in browser'));
  assert.ok(browser,status);assert.equal(browser.props.href,'/');assert.ok(message(tree,copy));
  assert.ok(all.some(row=>row.type==='Link'&&row.props.href==='/install'&&message(row,'Install from your browser')));
  const form=all.find(row=>row.type==='form');
  if(status==='received'){assert.equal(form,undefined);assert.ok(all.some(row=>row.props.role==='status'&&message(row,'Thanks for applying. If you’re selected, we’ll email you a Google Play invitation.')));}
  else{assert.equal(form.props.action,'/api/android-testing/request');assert.equal(form.props.method,'post');const input=all.find(row=>row.type==='input');assert.equal(input.props.name,'email');assert.equal(input.props.pattern,testing.androidTestingEmailPattern);assert.ok(message(form,'Request a beta invitation'));}
  assert.equal(JSON.stringify(tree).includes('background GPS'),false);assert.equal(JSON.stringify(tree).includes('native push'),false);
 }
 const metadata=await page.generateMetadata({searchParams:Promise.resolve({view:testing.androidTestingView})});assert.match(metadata.description,/Android beta.*browser.*manage vehicles.*share capacity.*dispatch.*shipments/);
});
test('browser availability and beta application copy are localized in all supported shared catalogs',async()=>{
 const catalogs=await loadEffectiveWebCatalogs();
 for(const locale of ['am','om','so'])for(const key of [copy,'Continue in browser','We’re inviting up to 100 testers to try Loadgistic on Android. Help us refine vehicle updates, dispatch and shipment tracking before public release.'])assert.ok(catalogs[locale][key]?.trim()&&catalogs[locale][key]!==key,locale+': '+key);
});

test('About keeps installation in shared navigation and presents only its audience and policy workspace',async()=>{
 const code=ts.transpileModule(readFileSync('src/app/about/page.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,exports={};
 const ports={...metadataCopy,'@/lib/auth':{getCurrentUser:async()=>null},'react/jsx-runtime':{jsx:node,jsxs:node,Fragment:'Fragment'},'@/lib/seo.js':{publicPageMetadata:args=>args},'@/lib/platform-copy.js':{platformAbout},'@/components/public-header':{PublicHeader:'PublicHeader'},'@/components/about-audiences':{AboutAudiences:'AboutAudiences'}};
 new Function('require','exports',code)(path=>{assert.ok(path in ports,'Unexpected About dependency '+path);return ports[path];},exports);
 const all=nodes(await exports.default()),main=all.find(row=>row.type==='main');assert.ok(main);assert.deepEqual(nodes(main).slice(1).map(row=>row.type),['AboutAudiences']);
 assert.equal(all.find(row=>row.type==='AboutAudiences').props.signedIn,false);
 assert.equal(all.filter(row=>row.type==='PublicHeader').length,1,'The ordinary navigation remains available');
 const metadata=await exports.generateMetadata({searchParams:Promise.resolve({})});
 assert.equal(metadata.title.absolute,platformAbout.title);
 assert.equal(metadata.description,platformAbout.searchDescription);
 assert.doesNotMatch(readFileSync('apps/mobile/src/screens/about.tsx','utf8'),/GooglePlayLink|AppInstallLink|android-testing|Get it on Google Play|Install to desktop/);
});
