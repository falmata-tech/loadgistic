import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const picomatchTools = {
 'node_modules/picomatch': '2.3.2',
 'node_modules/@expo/metro-config/node_modules/picomatch': '4.0.7',
 'node_modules/expo/node_modules/picomatch': '4.0.7',
 'node_modules/tinyglobby/node_modules/picomatch': '4.0.7',
};
const reviewed=new Map([
 ['https://github.com/advisories/GHSA-fc5q-39xc-vjpf',{name:'picomatch',toolingVersions:picomatchTools}],
 ['https://github.com/advisories/GHSA-vfj7-8cjw-p6xm',{name:'braces',version:'3.0.3'}],
 ['https://github.com/advisories/GHSA-gcqx-w48m-w2h4',{name:'deepmerge',version:'4.3.1',toolingPath:'node_modules/deepmerge'}],
 ['https://github.com/advisories/GHSA-w5hq-g745-h8pq',{name:'uuid',version:'7.0.3'}],
 ['https://github.com/advisories/GHSA-mrhx-c7xc-m3w5',{name:'zod',version:'3.25.76',toolingPath:'node_modules/expo/node_modules/zod'}],
 ...['GHSA-4x64-245j-54h4','GHSA-2xp8-p559-r942','GHSA-9j36-46c5-8qff'].map(id=>[
  `https://github.com/advisories/${id}`,{name:'css-what',version:'6.2.2',excludedOptionalPath:'node_modules/css-what'},
 ]),
 // Same unused react-native-svg/css path as css-what. The actual bundle
 // must exclude the entire selector chain, even after the advisory clears.
 ...['GHSA-42h4-gpjh-8xhf','GHSA-qx47-vpjg-465w','GHSA-f3vc-4w2g-4762',
     'GHSA-5pwf-qwq7-cwxj','GHSA-pvqx-4ghw-x6gp','GHSA-67qx-9g9r-35qr'].map(id=>[
  `https://github.com/advisories/${id}`,{name:'domutils',version:'3.2.2',excludedOptionalPath:'node_modules/domutils'},
 ]),
]);
// Reviewed tooling and the unused react-native-svg/css dependency stay separate.
// Raw findings remain visible; unknown findings or affected bundle modules fail.
export function reviewNativeDependencies({audit,lock,map}){
 if(lock.name!=='@loadgistic/mobile'||!lock.packages||!Array.isArray(map.sources)||!Array.isArray(map.sourcesContent))throw Error('INVALID_LOADGISTIC_BUILD_EVIDENCE');
 if(audit.metadata?.vulnerabilities?.critical)throw Error('CRITICAL_DEPENDENCY_FINDING');
 if(!audit.vulnerabilities||audit.metadata?.vulnerabilities?.total!==Object.keys(audit.vulnerabilities).length)throw Error('INVALID_AUDIT_EVIDENCE');
 const findings=new Map();
 for(const vulnerability of Object.values(audit.vulnerabilities||{}))for(const item of vulnerability.via||[]){
  if(typeof item==='string')continue;
  const expected=reviewed.get(item.url);
  if(!expected||item.name!==expected.name)throw Error('UNREVIEWED_DEPENDENCY_FINDING');
  findings.set(item.url,item);
 }
 if(Object.keys(audit.vulnerabilities).length&&!findings.size)throw Error('UNREVIEWED_DEPENDENCY_FINDING');
 for(const item of findings.values()){
  const expected=reviewed.get(item.url);
  if(expected.excludedOptionalPath){
   const nodes=audit.vulnerabilities[item.name]?.nodes;
   const installed=Object.keys(lock.packages).filter(name=>name.endsWith('/'+item.name));
   if(!Array.isArray(nodes)||nodes.length!==1||nodes[0]!==expected.excludedOptionalPath
    ||installed.length!==1||installed[0]!==expected.excludedOptionalPath
    ||lock.packages[expected.excludedOptionalPath]?.version!==expected.version)throw Error('REVIEWED_OPTIONAL_VERSION_DRIFT');
   if(map.sources.some(name=>('/'+name.replaceAll('\\','/')).includes('/node_modules/'+item.name+'/')))
    throw Error('VULNERABLE_PACKAGE_IN_ANDROID_RUNTIME');
   continue;
  }
  if(expected.toolingVersions){
   const pins=expected.toolingVersions;
   const paths=Object.keys(pins);
   const nodes=new Set(audit.vulnerabilities[item.name]?.nodes);
   const installed=Object.keys(lock.packages).filter(name=>name.endsWith('/'+item.name));
   if(nodes.size!==paths.length||installed.length!==paths.length||
    paths.some(name=>!nodes.has(name)||lock.packages[name]?.version!==pins[name]))
    throw Error('REVIEWED_TOOLING_VERSION_DRIFT');
   if(map.sources.some(name=>('/'+name.replaceAll('\\','/')).includes('/node_modules/'+item.name+'/')))
    throw Error('VULNERABLE_PACKAGE_IN_ANDROID_RUNTIME');
   continue;
  }
  if(expected.toolingPath){
   const nodes=audit.vulnerabilities[item.name]?.nodes;
   if(!Array.isArray(nodes)||nodes.length!==1||nodes[0]!==expected.toolingPath
    ||lock.packages[expected.toolingPath]?.version!==expected.version)throw Error('REVIEWED_TOOLING_VERSION_DRIFT');
   if(item.name==='zod'&&(lock.packages['']?.dependencies?.zod!=='4.6.7'
    ||lock.packages['node_modules/zod']?.version!=='4.6.7'))throw Error('REVIEWED_TOOLING_VERSION_DRIFT');
   if(map.sources.some(name=>('/'+name.replaceAll('\\','/').replace(/^\/+/, '')).includes('/'+expected.toolingPath+'/')))
    throw Error('VULNERABLE_PACKAGE_IN_ANDROID_RUNTIME');
   if(item.name==='zod'&&!map.sources.some(name=>('/'+name.replaceAll('\\','/').replace(/^\/+/, '')).includes('/node_modules/zod/v4/')))
    throw Error('PATCHED_ZOD_NOT_IN_ANDROID_RUNTIME');
   continue;
  }
  const versions=Object.entries(lock.packages).filter(([name])=>name.endsWith('/node_modules/'+item.name)||name==='node_modules/'+item.name);
  if(!versions.length||versions.some(([,value])=>value.version!==expected.version))throw Error('REVIEWED_TOOLING_VERSION_DRIFT');
  if(map.sources.some(name=>('/'+name.replaceAll('\\','/').replace(/^\/+/, '')).includes('/node_modules/'+item.name+'/')))throw Error('VULNERABLE_PACKAGE_IN_ANDROID_RUNTIME');
 }
 if(map.sources.some(name=>/\/node_modules\/(?:braces|node-forge|uuid|css-what|css-select|domutils)\//.test(('/'+name.replaceAll('\\','/').replace(/^\/+/, '')))))throw Error('VULNERABLE_PACKAGE_IN_ANDROID_RUNTIME');
 if(lock.packages['node_modules/decode-uri-component']?.version!=='0.5.1'
  ||lock.packages['node_modules/node-forge']?.version!=='1.5.0'
  ||lock.packages['node_modules/minimatch']?.version!=='11.0.25'
  ||lock.packages['node_modules/ua-parser-js']?.version!=='1.0.42')throw Error('PATCHED_RUNTIME_AND_TOOLING_REQUIRED');
 const consumer=map.sources.findIndex(name=>name.replaceAll('\\','/').endsWith('/node_modules/query-string/index.js'));
 if(consumer<0||!map.sourcesContent[consumer]?.includes("require('decode-uri-component').default"))throw Error('PATCHED_CONSUMER_NOT_IN_BUNDLE');
 return {eligibleForInternalBuild:true,rawAuditCounts:audit.metadata.vulnerabilities,
  reviewedToolingAdvisories:[...findings.keys()].filter(url=>!reviewed.get(url).excludedOptionalPath),
  reviewedExcludedOptionalAdvisories:[...findings.keys()].filter(url=>reviewed.get(url).excludedOptionalPath),
  runtimeDecoder:'0.5.1',limits:'Internal build from locked reviewed sources; localhost development only. Device verification and owner review still required before broader distribution.'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),read=flag=>{const i=args.indexOf(flag);if(i<0||!args[i+1])throw Error('AUDIT_AND_COMPILED_MAP_REQUIRED');return JSON.parse(fs.readFileSync(args[i+1],'utf8'));};
 const report=reviewNativeDependencies({audit:read('--audit'),map:read('--map'),lock:JSON.parse(fs.readFileSync(path.join(root,'package-lock.json'),'utf8'))});
 report.lockSha256=createHash('sha256').update(fs.readFileSync(path.join(root,'package-lock.json'))).digest('hex');
 console.log(JSON.stringify(report,null,2));
}
