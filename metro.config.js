// Metro config: Expo defaults + NativeWind + app_yedek blockList.
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const path = require('path');

const projectRoot = __dirname;
let config = getDefaultConfig(projectRoot);

// app_yedek* yedek klasörlerini Metro'ya yutturma
const BLOCKED_PATTERNS = [/[\\/]app_yedek(\d+)?[\\/].*/];
const existing = config.resolver.blockList;
const existingArray = !existing
  ? []
  : Array.isArray(existing)
  ? existing
  : [existing];
config.resolver.blockList = [...existingArray, ...BLOCKED_PATTERNS];

config.watchFolders = (config.watchFolders || []).filter((f) => {
  const base = path.basename(f);
  return !/^app_yedek(\d+)?$/.test(base);
});

// NativeWind: global.css'i Tailwind input'u olarak ver
config = withNativeWind(config, { input: './global.css' });

module.exports = config;
