const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Enable caching for faster rebuilds
config.transformer.minifierConfig = {
  keep_classnames: true,
  keep_fnames: true,
  mangle: {
    keep_classnames: true,
    keep_fnames: true,
  },
};

// Optimize asset scaling
config.transformer.assetPlugins = ['expo-asset/tools/hashAssetFiles'];

// Enable Hermes bytecode optimization
config.transformer.getTransformOptions = async () => ({
  transform: {
    experimentalImportSupport: false,
    inlineRequires: true,
  },
});

// REMOVE the cacheStores section - it was causing the error

module.exports = config;