import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {repairedViewport} from '../scripts/fix-maplibre-android-viewport.cjs';

test('the pinned Android map module rejects detached reads before native projection and installs idempotently', () => {
 const source=readFileSync(new URL('../node_modules/@maplibre/maplibre-react-native/android/src/main/java/org/maplibre/reactnative/components/mapview/MLRNMapViewModule.kt',import.meta.url),'utf8');
 const repaired=repairedViewport(source);
 assert.match(repaired,/if \(!mapView\.isAttachedToWindow \|\| mapView\.mapLibreMap == null\) \{\s*promise\.reject\("E_MAP_NOT_READY",[^}]+\} else \{\s*fn\(mapView\)/);
 assert.equal(repairedViewport(repaired),repaired);
 assert.throws(()=>repairedViewport(source.replace('override fun project','override fun newProject')),/SOURCE/);
});
