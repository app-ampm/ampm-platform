const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const { placesKey } = require("./metro/package-names");

// Expo's default config already handles the pnpm monorepo (workspace root watched, hoisted node_modules).
const config = getDefaultConfig(__dirname);

// Development keeps its imports as they are written, so nothing there depends on where a name lives.
if (process.env.NODE_ENV === "production")
  config.cacheVersion = `${config.cacheVersion}:${placesKey()}`;

const OUR_SOURCES = /[\\/]packages[\\/](core|policy)[\\/]src[\\/]/;

// Zod's entry carries its own error messages in some fifty languages. AMPM writes every message itself, so only the
// English ones are bundled: the rest would be 0.4 MB of everybody's first visit to the portal (D-346).
const resolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const from = context.originModulePath;
  const next = (name) => (resolve ?? context.resolveRequest)(context, name, platform);
  if (moduleName === "../locales/index.js" && /[\\/]zod[\\/]v4[\\/]/.test(from)) {
    return next("../locales/en.js");
  }
  // metro/direct-imports.js takes the rules from their own TypeScript files, which name each other as Node needs: `./x.js`.
  if (OUR_SOURCES.test(from) && moduleName.startsWith(".")) {
    return next(moduleName.replace(/\.js$/, ""));
  }
  return next(moduleName);
};

const nativeWind = withNativeWind(config, {
  input: "./src/global.css",
  // Tokens are in rem on a 16px base; NativeWind would inline rem at 14 on native, which breaks the
  // 4px scale (`p-4` would be 14, not 16). 16 keeps web and native identical.
  inlineRem: 16,
});

/**
 * In the web export, code that several parts of the portal share goes only to the parts that use it, not into
 * everybody's first file (D-351). `experiments.chunking` in app.json says the same, but it is part of what
 * decides whether an installed phone app may take an update (fingerprint.config.js), and phones have no use for it.
 */
const { customSerializer } = nativeWind.serializer;
nativeWind.serializer.customSerializer = (entry, preModules, graph, options) => {
  const serializerOptions = options.serializerOptions && {
    ...options.serializerOptions,
    chunkingStrategy: "granular",
  };
  return customSerializer(entry, preModules, graph, { ...options, serializerOptions });
};

module.exports = nativeWind;
