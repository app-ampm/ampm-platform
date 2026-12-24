/**
 * What decides whether an over-the-air update fits an installed build (README, "Over-the-air updates").
 * These are the skips of Expo's own `balanced` preset, which a list here replaces, and two more: the script
 * commands in package.json and .gitignore never reach the phone, so changing them must not call for a new build.
 *
 * @type {import("expo/fingerprint").Config}
 */
module.exports = {
  sourceSkips: [
    "PackageJsonAndroidAndIosScriptsIfNotContainRun",
    "ExpoConfigVersions",
    "ExpoConfigRuntimeVersionIfString",
    "EasJson",
    "Easignore",
    "AutolinkingConfigPaths",
    "PackageJsonScriptsAll",
    "GitIgnore",
  ],
};
