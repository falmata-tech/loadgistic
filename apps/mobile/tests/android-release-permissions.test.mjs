import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {apkManifest,bundleManifest,forbiddenPermissions,optionalCameraFeatures,requiredPermissions,verifyReleasePermissions} from '../scripts/verify-android-permissions.mjs';

const valid={packageName:'com.loadgistic.app',debuggable:false,permissions:requiredPermissions,optionalFeatures:optionalCameraFeatures};
test('standalone release preserves shipment, alert and cargo-photo camera permissions',()=>{
 assert.equal(verifyReleasePermissions(valid).requiredPermissionCount,requiredPermissions.length);
 for(const permission of requiredPermissions)assert.throws(()=>verifyReleasePermissions({...valid,permissions:requiredPermissions.filter(name=>name!==permission)}),/MISSING_RELEASE_PERMISSIONS/);
});
test('inherited unused permissions and developer artifacts fail the release gate',()=>{
 for(const permission of forbiddenPermissions)assert.throws(()=>verifyReleasePermissions({...valid,permissions:[...requiredPermissions,permission]}),/UNUSED_RELEASE_PERMISSIONS/);
 assert.throws(()=>verifyReleasePermissions({...valid,debuggable:true}),/STANDALONE_RELEASE_REQUIRED/);
 assert.throws(()=>verifyReleasePermissions({...valid,packageName:'another.app'}),/LOADGISTIC_PACKAGE_REQUIRED/);
});
test('APK inspection reads the compiled inventory including SDK-scoped additions',()=>{
 const permissions="package: name='com.loadgistic.app' versionCode='5'\n"+requiredPermissions.map(name=>`uses-permission: name='${name}'`).join('\n');
 const badging=permissions+'\n'+optionalCameraFeatures.map(name=>`  uses-feature-not-required: name='${name}'`).join('\n');
 verifyReleasePermissions(apkManifest(badging));
 assert.throws(()=>verifyReleasePermissions(apkManifest(permissions+"\n  uses-feature: name='android.hardware.camera'")),/OPTIONAL_CAMERA_FEATURES_REQUIRED/);
 assert.throws(()=>verifyReleasePermissions(apkManifest(badging+"\nuses-permission-sdk-23: name='android.permission.SYSTEM_ALERT_WINDOW'")),/UNUSED_RELEASE_PERMISSIONS/);
 assert.throws(()=>verifyReleasePermissions(apkManifest(badging+'\napplication-debuggable')),/STANDALONE_RELEASE_REQUIRED/);
 assert.throws(()=>apkManifest('not an artifact manifest'),/COMPILED_APK_MANIFEST_REQUIRED/);
});
test('AAB inspection parses final XML and rejects malformed or unsafe manifests',async()=>{
 const permissions='<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.loadgistic.app">'+requiredPermissions.map(name=>`<uses-permission android:name="${name}"/>`).join('');
 const prefix=permissions+optionalCameraFeatures.map(name=>`<uses-feature android:name="${name}" android:required="false"/>`).join('');
 verifyReleasePermissions(await bundleManifest(prefix+'<application/></manifest>'));
 assert.throws(()=>verifyReleasePermissions({...valid,optionalFeatures:['android.hardware.camera']}),/OPTIONAL_CAMERA_FEATURES_REQUIRED/);
 assert.throws(()=>verifyReleasePermissions({...valid,permissions:[]}));
 const debug=await bundleManifest(prefix+'<application android:debuggable="true"/></manifest>');
 assert.throws(()=>verifyReleasePermissions(debug),/STANDALONE_RELEASE_REQUIRED/);
 const inherited=await bundleManifest(prefix+'<uses-permission-sdk-23 android:name="android.permission.SYSTEM_ALERT_WINDOW"/><application/></manifest>');
 assert.throws(()=>verifyReleasePermissions(inherited),/UNUSED_RELEASE_PERMISSIONS/);
 await assert.rejects(bundleManifest(prefix+'<application/>'),/Unclosed root tag/);
 await assert.rejects(bundleManifest('<manifest package="com.loadgistic.app"><application/><uses-permission/></manifest>'),/VALID_MANIFEST_PERMISSIONS_REQUIRED/);
});
test('standalone configuration blocks unused permissions without removing tracking',()=>{
 const config=JSON.parse(readFileSync(new URL('../app.json',import.meta.url),'utf8')).expo;
 const blocked=new Set(config.android.blockedPermissions.map(name=>name.includes('.')?name:'android.permission.'+name));
 for(const name of forbiddenPermissions)assert.ok(blocked.has(name),'Missing release block: '+name);
 for(const name of requiredPermissions)assert.ok(!blocked.has(name),'Required permission blocked: '+name);
 assert.ok(config.android.permissions.includes('CAMERA'),'Cargo-photo camera permission missing from Expo config');
 assert.ok(config.plugins.includes('./plugins/with-optional-android-camera.cjs'));
});
test('the Expo Android manifest makes both implied camera features optional',async()=>{
 const plugin=createRequire(import.meta.url)('../plugins/with-optional-android-camera.cjs');
 const input=[
  {$:{'android:name':'android.hardware.camera','android:required':'true'}},
  {$:{'android:name':'android.hardware.camera.autofocus'}},
  {$:{'android:name':'android.hardware.wifi','android:required':'false'}}
 ];
 const config=plugin({name:'Loadgistic',slug:'loadgistic'});
 const result=await config.mods.android.manifest({modResults:{manifest:{'uses-feature':input}}});
 assert.deepEqual(result.modResults.manifest['uses-feature'],[
  input[2],
  ...optionalCameraFeatures.map(name=>({$:{'android:name':name,'android:required':'false'}}))
 ]);
});
