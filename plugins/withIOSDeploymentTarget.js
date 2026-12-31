const { withPodfileProperties, withXcodeProject, withPodfile } = require('expo/config-plugins');
module.exports = config => {
  config = withPodfileProperties(config, cfg => {
    cfg.modResults['ios.deploymentTarget'] = '16.0';
    return cfg;
  });
  config = withPodfile(config, cfg => {
    const marker = '# Praana: Swift Google Sign-In dependencies require module maps';
    if (!cfg.modResults.contents.includes(marker)) {
      cfg.modResults.contents = cfg.modResults.contents.replace('  use_expo_modules!',
        `  use_expo_modules!\n  ${marker}\n  pod 'GoogleUtilities', :modular_headers => true\n  pod 'RecaptchaInterop', :modular_headers => true`);
    }
    return cfg;
  });
  return withXcodeProject(config, cfg => {
    for (const item of Object.values(cfg.modResults.pbxXCBuildConfigurationSection())) {
      if (item.buildSettings?.IPHONEOS_DEPLOYMENT_TARGET) item.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = '16.0';
    }
    return cfg;
  });
};
