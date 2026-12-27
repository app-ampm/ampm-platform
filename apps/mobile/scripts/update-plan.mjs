/** The decisions behind send-update.mjs, kept apart from the commands it runs so they can be tested. */

/** The apps an update can go to. Each name is the build profile, the channel and the Expo environment. */
export const APPS = {
  preview: "AMPM Preview (TestFlight and Android test builds)",
  production: "AMPM, the store app",
};

const USAGE = 'Use: pnpm --filter mobile send-update preview "What changed" [--check]';

/**
 * Reads the command line. `--check` stops before anything is sent.
 *
 *   readArguments(["preview", "Fix the date field"]); // { app: "preview", message: "Fix…", checkOnly: false }
 */
export function readArguments(given) {
  const checkOnly = given.includes("--check");
  const [app, message, ...rest] = given.filter((word) => word !== "--check");
  if (!Object.hasOwn(APPS, app ?? "") || !message?.trim() || rest.length > 0)
    throw new Error(USAGE);
  return { app, message: message.trim(), checkOnly };
}

/** A build profile's settings from eas.json, with those of the profiles it extends. */
export function profileEnv(easJson, name) {
  const profile = easJson.build[name];
  if (!profile) throw new Error(`eas.json has no build profile "${name}"`);
  const inherited = profile.extends ? profileEnv(easJson, profile.extends) : {};
  return { ...inherited, ...profile.env };
}

/**
 * The environment an update is made in: the build profile's settings and nothing of this machine's.
 * `eas update` does not read them from eas.json, and without them the app would look for its API on localhost.
 */
export function updateEnv(machineEnv, easJson, app) {
  const settings = profileEnv(easJson, app);
  for (const name of ["EXPO_PUBLIC_API_URL", "EXPO_PUBLIC_SITE_URL"]) {
    if (!settings[name]?.startsWith("https://")) {
      throw new Error(`eas.json must give the "${app}" profile an https ${name}`);
    }
  }
  const ours = (name) => name.startsWith("EXPO_PUBLIC_") || name === "APP_VARIANT";
  const machine = Object.entries(machineEnv).filter(([name]) => !ours(name));
  return { ...Object.fromEntries(machine), ...settings, EXPO_NO_DOTENV: "1" };
}

/** Why this checkout must not be sent, or null. A phone only ever gets reviewed, merged code. */
export function checkoutProblem({ changes, isOnMain }) {
  if (changes)
    return "This checkout has changes that are not committed. Commit and merge them first.";
  if (!isOnMain) return "This commit is not on main yet. Merge it first.";
  return null;
}

/**
 * Splits the phones into those whose installed build can take the update and those that need a new build.
 * Expo would publish either way, and a phone without a matching build would silently never see it.
 */
export function splitPlatforms(platforms) {
  return {
    ready: platforms.filter(({ hasMatch }) => hasMatch).map(({ platform }) => platform),
    needBuild: platforms
      .filter(({ hasMatch, hasBuilds }) => hasBuilds && !hasMatch)
      .map(({ platform }) => platform),
  };
}

/** The arguments for `eas`. The cache is cleared because Metro would reuse code with another address in it. */
export function updateArguments({ channel, environment, message, platform }) {
  const where = ["--channel", channel, "--environment", environment, "--platform", platform];
  // In one word with its name: a message such as "--help" would be taken for an instruction.
  return ["update", ...where, `--message=${message}`, "--clear-cache", "--non-interactive"];
}

const BUILD_PROFILES = { ios: ["testflight", "--auto-submit"], android: ["preview"] };

/**
 * The arguments for a new preview app of one kind of phone. The iPhone's goes on to TestFlight; nothing waits for Expo.
 *
 *   buildArguments(["ios"]); // ["build", "--platform", "ios", "--profile", "testflight", "--auto-submit", …]
 */
export function buildArguments([platform, ...rest]) {
  if (!Object.hasOwn(BUILD_PROFILES, platform ?? "") || rest.length > 0)
    throw new Error("Use: node scripts/send-build.mjs ios|android");
  const profile = ["--profile", ...BUILD_PROFILES[platform]];
  return ["build", "--platform", platform, ...profile, "--non-interactive", "--no-wait"];
}
