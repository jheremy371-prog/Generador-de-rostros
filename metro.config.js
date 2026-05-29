const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Le decimos a React Native que incluya los archivos binarios (.bin) de nuestro modelo
config.resolver.assetExts.push('bin');

module.exports = config;