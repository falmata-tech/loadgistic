// MapLibre React Native 11.5.0 resolves Fabric views before their native map
// is ready when a screen returns from the back stack. Reject the queued read
// on the Android UI thread, where attach/detach and map reads are serialized.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const upstreamHash = '0330a4687ebd26347dc292f5dc164a5eaa683f92eefc7b1226f2e2a0a8be3aef';
const before = '        reactTagResolver.withViewResolved(reactTag.toInt(), promise, fn)';
const after = `        reactTagResolver.withViewResolved<MLRNMapView>(reactTag.toInt(), promise) { mapView ->
            if (!mapView.isAttachedToWindow || mapView.mapLibreMap == null) {
                promise.reject("E_MAP_NOT_READY", "The map view is not attached and ready.")
            } else {
                fn(mapView)
            }
        }`;

function repairedViewport(source) {
  const upstream = source.includes(after) ? source.replace(after, before) : source;
  if (createHash('sha256').update(upstream).digest('hex') !== upstreamHash ||
      upstream.split(before).length !== 2) throw Error('REVIEW_MAPLIBRE_ANDROID_VIEWPORT_SOURCE');
  return upstream.replace(before, after);
}

function applyViewportRepair(project) {
  const dependency = path.join(project, 'node_modules/@maplibre/maplibre-react-native');
  const file = path.join(dependency, 'android/src/main/java/org/maplibre/reactnative/components/mapview/MLRNMapViewModule.kt');
  if (fs.realpathSync(file) !== file ||
      JSON.parse(fs.readFileSync(path.join(project, 'package.json'))).name !== '@loadgistic/mobile' ||
      JSON.parse(fs.readFileSync(path.join(dependency,'package.json'))).version !== '11.5.0') {
    throw Error('REVIEW_MAPLIBRE_ANDROID_VIEWPORT_DEPENDENCY');
  }
  const source = fs.readFileSync(file, 'utf8');
  const next = repairedViewport(source);
  if (source !== next) fs.writeFileSync(file, next);
}

module.exports = {applyViewportRepair, repairedViewport};
if (require.main === module) applyViewportRepair(fs.realpathSync(path.resolve(__dirname, '..')));
