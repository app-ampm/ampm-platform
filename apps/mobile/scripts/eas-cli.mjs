/**
 * Expo's command line, always at the one version that was tried with this repository: it holds AMPM's key of Expo while it
 * runs, so a newer one is taken by a change here and not by itself.
 *
 *   node scripts/eas-cli.mjs build:list --limit 1
 */
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const EAS_CLI = "eas-cli@28.5.0";

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { status } = spawnSync("npx", ["--yes", EAS_CLI, ...process.argv.slice(2)], {
    stdio: "inherit",
  });
  process.exitCode = status ?? 1;
}
