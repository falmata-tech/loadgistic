const {withAndroidManifest} = require('expo/config-plugins');

const optionalFeatures = ['android.hardware.camera', 'android.hardware.camera.autofocus'];

module.exports = config => withAndroidManifest(config, mod => {
  const manifest = mod.modResults.manifest;
  // Taking a cargo photo is optional, and drivers can use the photo picker.
  const otherFeatures = (manifest['uses-feature'] ?? []).filter(
    feature => !optionalFeatures.includes(feature.$?.['android:name'])
  );
  manifest['uses-feature'] = [
    ...otherFeatures,
    ...optionalFeatures.map(name => ({$: {'android:name': name, 'android:required': 'false'}}))
  ];
  return mod;
});
