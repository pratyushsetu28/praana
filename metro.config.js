const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Allow bundling TF.js model weight files (.bin) as assets
config.resolver.assetExts.push('bin');
config.resolver.assetExts.push('wasm', 'data', 'binarypb', 'txt');

// Allow TF.js to resolve properly
config.resolver.sourceExts.push('cjs');

// Stub Node.js built-ins that TF.js accidentally imports in React Native
const emptyModulePath = path.resolve(__dirname, 'stubs/empty.js');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const STUB_MODULES = new Set([
    // Node.js built-ins
    'fs', 'path', 'crypto', 'os', 'util', 'stream', 'http', 'https', 'zlib', 'net', 'tls', 'child_process',
    // tfjs-react-native optional deps
    'react-native-fs', 'expo-gl',
    // pose-detection optional GPU backends
    '@tensorflow/tfjs-backend-webgpu', '@tensorflow/tfjs-backend-webgl',
  ]);
  if (STUB_MODULES.has(moduleName)) {
    return { filePath: emptyModulePath, type: 'sourceFile' };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
