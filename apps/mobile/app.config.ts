import type { ConfigContext, ExpoConfig } from "expo/config";
import { withAppDelegate, withInfoPlist, withMainApplication } from "expo/config-plugins";

/**
 * Build variants of the one store app (D-152). app.json describes the store app itself, whose id
 * `com.ampmverse.app` is the iOS bundle identifier and the Android package and never changes once
 * uploaded. A development or preview build adds a suffix to the id and the name, so it installs beside
 * the store app on the same phone.
 *
 * APP_VARIANT comes from the EAS build profiles (eas.json) and the `ios`, `android` and
 * `native:prebuild` scripts. Unset or
 * `production` is the store app, which also covers the web export and `expo start`. This file is
 * Node-run build configuration, like metro.config.js, and never reaches the bundle; the app's runtime
 * configuration stays in src/lib/env.ts (code.md).
 */
const VARIANTS = {
  development: { idSuffix: ".dev", nameSuffix: " Dev" },
  preview: { idSuffix: ".preview", nameSuffix: " Preview" },
} as const;

type Variant = keyof typeof VARIANTS;

function readVariant(value: string | undefined): Variant | "production" {
  if (value === undefined || value === "" || value === "production") return "production";
  if (value === "development" || value === "preview") return value;
  throw new Error(`APP_VARIANT must be development, preview or production, not "${value}"`);
}

function withSuffix(id: string | undefined, suffix: string): string {
  if (!id) throw new Error("app.json must set ios.bundleIdentifier and android.package");
  return `${id}${suffix}`;
}

/**
 * Push notifications (D-246). Apple runs two push services: a development build signed on a Mac uses the
 * development one, every build EAS distributes (preview and store) the production one. The channel is
 * the one the API sends to (`PUSH_CHANNEL_ID`). The Expo project id the app registers with is
 * `extra.eas.projectId` in app.json, and Android's status-bar icon is the logo's ring, line and star in
 * white (docs/engineering/push-notifications.md).
 */
function withPush(config: Partial<ExpoConfig>, variant: Variant | "production") {
  const mode = variant === "development" ? "development" : "production";
  const icon = "./assets/images/notification-icon.png";
  const push: [string, unknown] = ["expo-notifications", { mode, defaultChannel: "default", icon }];
  return { ...config, plugins: [...(config.plugins ?? []), push] };
}

/**
 * Android permissions the app never uses, which Expo's template, `expo-file-system` and `expo-screen-capture`
 * add: drawing over other apps, shared storage on Android 12 and older, and the pictures on the phone. Both stores
 * and people read the list.
 *
 * `DETECT_SCREEN_CAPTURE` has to stay: `expo-screen-capture` asks Android 14 and newer for word of a screenshot as
 * soon as the app opens, whether or not anybody listens, and without it Android closes the app.
 */
const UNUSED_ANDROID_PERMISSIONS = [
  "android.permission.SYSTEM_ALERT_WINDOW",
  "android.permission.READ_EXTERNAL_STORAGE",
  "android.permission.WRITE_EXTERNAL_STORAGE",
  "android.permission.READ_MEDIA_IMAGES",
];

/**
 * A preview or store build asks only for what the app uses. A development build keeps the rest: its
 * tools draw over the app and look for Metro on the local network. Expo removes its local network text
 * from release builds in an Xcode step of its own, which can run before the file it edits exists, so
 * the text is left out here instead.
 */
function withoutUnusedPermissions(config: ExpoConfig): ExpoConfig {
  const android = { ...config.android, blockedPermissions: UNUSED_ANDROID_PERMISSIONS };
  return withInfoPlist({ ...config, android }, (ios) => {
    delete ios.modResults.NSBonjourServices;
    delete ios.modResults.NSLocalNetworkUsageDescription;
    return ios;
  });
}

/**
 * TestFlight asks about encryption on every build that does not answer in its Info.plist. The app uses
 * only the phone's own: HTTPS, the Keychain, and Apple's CommonCrypto under the encrypted file of the
 * wedding day (SQLCipher, D-412). The store app stays unanswered: with that file the answer is AMPM's to
 * give, in App Store Connect, before its first upload.
 */
function withStandardEncryption(config: ExpoConfig): ExpoConfig {
  const infoPlist = { ...config.ios?.infoPlist, ITSAppUsesNonExemptEncryption: false };
  return { ...config, ios: { ...config.ios, infoPlist } };
}

/** Before the app's own work, in the file Expo writes for each system: the web cache is off, and empty. */
const NO_WEB_CACHE = {
  ios: {
    start: "    let delegate = ReactNativeDelegate()\n",
    lines: `    // Answers are kept in the encrypted file of the wedding day alone (D-412, D-418).
    URLCache.shared.removeAllCachedResponses()
    URLCache.shared = URLCache(memoryCapacity: 0, diskCapacity: 0)
`,
  },
  android: {
    start: "    loadReactNative(this)\n",
    lines: `    // Answers are kept in the encrypted file of the wedding day alone (D-412, D-418).
    java.io.File(cacheDir, "http-cache").deleteRecursively()
    com.facebook.react.modules.network.OkHttpClientProvider.setOkHttpClientFactory {
      com.facebook.react.modules.network.OkHttpClientProvider.createClientBuilder().build()
    }
`,
  },
} as const;

function withNoWebCacheLines(contents: string, system: keyof typeof NO_WEB_CACHE): string {
  const { start, lines } = NO_WEB_CACHE[system];
  if (contents.includes(lines)) return contents;
  if (!contents.includes(start)) {
    throw new Error(`Expo's ${system} app starts in another way: move the web cache's lines`);
  }
  return contents.replace(start, `${lines}${start}`);
}

/**
 * Both systems keep the answers of the API in plain files of their own unless they are told not to. That is turned
 * off before anything is asked for, and what an earlier build left there goes (D-418, D-433).
 */
function withoutWebCache(config: Partial<ExpoConfig>): Partial<ExpoConfig> {
  const named = { ...config, name: config.name ?? "AMPM", slug: config.slug ?? "ampm" };
  const onIos = withAppDelegate(named, (ios) => {
    ios.modResults.contents = withNoWebCacheLines(ios.modResults.contents, "ios");
    return ios;
  });
  return withMainApplication(onIos, (android) => {
    android.modResults.contents = withNoWebCacheLines(android.modResults.contents, "android");
    return android;
  });
}

export default ({ config: appJson }: ConfigContext): ExpoConfig => {
  const variant = readVariant(process.env.APP_VARIANT);
  const config = withoutWebCache(withPush(appJson, variant));
  const name = config.name ?? "AMPM";
  const slug = config.slug ?? "ampm";
  if (variant === "production") return withoutUnusedPermissions({ ...config, name, slug });

  const { idSuffix, nameSuffix } = VARIANTS[variant];
  const beside: ExpoConfig = {
    ...config,
    name: `${name}${nameSuffix}`,
    slug,
    ios: { ...config.ios, bundleIdentifier: withSuffix(config.ios?.bundleIdentifier, idSuffix) },
    android: { ...config.android, package: withSuffix(config.android?.package, idSuffix) },
  };
  if (variant === "development") return beside;
  return withoutUnusedPermissions(withStandardEncryption(beside));
};
