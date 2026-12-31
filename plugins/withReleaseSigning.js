/**
 * Expo config plugin — point release builds at the real upload keystore.
 *
 * Without this, `expo prebuild` regenerates android/app/build.gradle with
 *   release { signingConfig signingConfigs.debug }
 * which signs releases with the universal Android debug key. Google Sign-In
 * validates the signing SHA-1, so that breaks auth for every real user.
 *
 * Credentials come from gradle.properties (see android/gradle.properties),
 * which prebuild does not overwrite.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;

    // 0. Restore the stock debug signing line if a previous (buggy) run of
    //    this plugin rewrote it — debug builds must keep the debug key.
    gradle = gradle.replace(
      /(buildTypes\s*\{\s*debug\s*\{\s*)signingConfig project\.hasProperty\('PRAANA_UPLOAD_STORE_FILE'\) \? signingConfigs\.release : signingConfigs\.debug/,
      `$1signingConfig signingConfigs.debug`
    );

    // 1. Add a `release` signing config alongside `debug`.
    if (!gradle.includes('PRAANA_UPLOAD_STORE_FILE')) {
      gradle = gradle.replace(
        /signingConfigs\s*\{\s*debug\s*\{/,
        `signingConfigs {
        release {
            if (project.hasProperty('PRAANA_UPLOAD_STORE_FILE')) {
                storeFile file(PRAANA_UPLOAD_STORE_FILE)
                storePassword PRAANA_UPLOAD_STORE_PASSWORD
                keyAlias PRAANA_UPLOAD_KEY_ALIAS
                keyPassword PRAANA_UPLOAD_KEY_PASSWORD
            }
        }
        debug {`
      );
    }

    // 2. Use it for release builds instead of the debug key.
    //    Anchor on the comment that precedes it inside buildTypes.release so we
    //    don't accidentally rewrite buildTypes.debug (which also references
    //    signingConfigs.debug and appears first).
    gradle = gradle.replace(
      /(\/\/ see https:\/\/reactnative\.dev\/docs\/signed-apk-android\.\s*\n\s*)signingConfig signingConfigs\.debug/,
      `$1signingConfig project.hasProperty('PRAANA_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug`
    );

    cfg.modResults.contents = gradle;
    return cfg;
  });
};
