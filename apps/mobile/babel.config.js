// NativeWind: className on every React Native primitive (jsxImportSource) and its Babel plugin.
module.exports = function (api) {
  const isWebExport = api.caller((caller) => caller?.platform === "web" && !caller.isDev);
  return {
    presets: [["babel-preset-expo", { jsxImportSource: "nativewind" }], "nativewind/babel"],
    // The portal's pages fetch only the files they use (D-351).
    plugins: isWebExport ? ["./metro/direct-imports.js"] : [],
  };
};
