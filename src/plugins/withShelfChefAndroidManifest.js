/** Keep the camera optional so Android devices without one can install the app. */
const {withAndroidManifest} = require('expo/config-plugins');

function upsert(list, name, attributes) {
  const existing = list.find(item => item.$['android:name'] === name);
  if (existing) {
    Object.assign(existing.$, attributes);
  } else {
    list.push({$: {'android:name': name, ...attributes}});
  }
}

module.exports = function withShelfChefAndroidManifest(config) {
  return withAndroidManifest(config, mod => {
    const manifest = mod.modResults.manifest;
    manifest['uses-feature'] = manifest['uses-feature'] ?? [];

    upsert(manifest['uses-feature'], 'android.hardware.camera', {
      'android:required': 'false',
    });
    return mod;
  });
};
