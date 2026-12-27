/**
 * Has Expo make a new preview app: for the iPhone it goes to TestFlight by itself, for Android it is a file to download.
 * The store app is never made here.
 *
 *   node scripts/send-build.mjs ios
 */
import { execFileSync } from "node:child_process";

import { EAS_CLI } from "./eas-cli.mjs";
import { buildArguments } from "./update-plan.mjs";

try {
  const given = buildArguments(process.argv.slice(2));
  const root = new URL("../", import.meta.url);
  execFileSync("npx", ["--yes", EAS_CLI, ...given], { cwd: root, stdio: "inherit" });
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
