/**
 * Expo config plugin — drop native dependencies the app never uses.
 *
 * react-native-vision-camera pulls in androidx.camera's optional MLKit vision
 * extension, which drags in barcode scanning: libbarhopper_v3.so plus three
 * barcode .tflite models (~8.7 MB across ABIs). Praana only does pose
 * detection, so none of it is reachable.
 *
 * Applied via a plugin rather than editing build.gradle directly, because
 * `expo prebuild` regenerates that file.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const BLOCK = `
// ── Praana: strip unused MLKit barcode scanning (see plugins/withSlimDeps.js) ──
configurations.all {
    exclude group: 'com.google.android.gms', module: 'play-services-mlkit-barcode-scanning'
    exclude group: 'com.google.mlkit', module: 'barcode-scanning'
    exclude group: 'com.google.mlkit', module: 'barcode-scanning-common'
    exclude group: 'androidx.camera', module: 'camera-mlkit-vision'
}
`;

module.exports = function withSlimDeps(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes('Praana: strip unused MLKit barcode')) {
      cfg.modResults.contents += BLOCK;
    }
    return cfg;
  });
};
