const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

// Expo's default config already handles the pnpm monorepo (workspace root watched, hoisted node_modules).
const config = getDefaultConfig(__dirname);

// Zod's entry carries its own error messages in some fifty languages. AMPM writes every message itself, so only the
// English ones are bundled: the rest would be 0.4 MB of everybody's first visit to the portal (D-346).
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isLocales =
    moduleName === "../locales/index.js" && /[\\/]zod[\\/]v4[\\/]/.test(context.originModulePath);
  const next = resolve ?? context.resolveRequest;
  return next(context, isLocales ? "../locales/en.js" : moduleName, platform);
};

module.exports = withNativeWind(config, {
  input: "./src/global.css",
  // Tokens are in rem on a 16px base; NativeWind would inline rem at 14 on native, which breaks the
  // 4px scale (`p-4` would be 14, not 16). 16 keeps web and native identical.
  inlineRem: 16,
});
