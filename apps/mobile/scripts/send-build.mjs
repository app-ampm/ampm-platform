/**
 * Has Expo make a new preview app: for the iPhone it goes to TestFlight by itself, for Android it is a file to download.
 * The store app is never made here.
 *
 *   node scripts/send-build.mjs ios
 */
import { eas } from "./eas-cli.mjs";
import { buildArguments } from "./update-plan.mjs";

try {
  const given = buildArguments(process.argv.slice(2));
  const root = new URL("../", import.meta.url);
  eas(given, { cwd: root });
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
