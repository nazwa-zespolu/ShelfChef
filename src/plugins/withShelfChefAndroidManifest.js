const {AndroidConfig, withAndroidManifest} = require('expo/config-plugins');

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
    const {manifest} = AndroidConfig.Manifest.ensureToolsAvailable(mod.modResults);
    manifest['uses-feature'] = manifest['uses-feature'] ?? [];
    manifest['uses-permission'] = manifest['uses-permission'] ?? [];

    // Keep the camera optional for installation on devices without one.
    upsert(manifest['uses-feature'], 'android.hardware.camera', {
      'android:required': 'false',
    });
    // Expo ImagePicker requires storage write access for camera capture below Android 10.
    upsert(manifest['uses-permission'], 'android.permission.WRITE_EXTERNAL_STORAGE', {
      'android:maxSdkVersion': '28',
      'tools:replace': 'android:maxSdkVersion',
    });
    return mod;
  });
};
