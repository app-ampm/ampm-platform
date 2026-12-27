/**
 * Expo's command line, always at the one version that was tried with this repository: it holds AMPM's key of Expo while it
 * runs, so a newer one is taken by a change here and not by itself. It is fetched through pnpm, which runs nothing that a
 * package wants to run while it is installed.
 *
 *   node scripts/eas-cli.mjs build:list --limit 1
 */
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const EAS_CLI = "eas-cli@28.5.0";

/** Runs it with its words on the screen, or answers with them when told to read; throws when it fails. */
export function eas(given, { isRead = false, ...options } = {}) {
  // Silent is pnpm alone: what it says about fetching must not stand in front of an answer in JSON.
  return execFileSync("pnpm", ["--silent", "dlx", EAS_CLI, ...given], {
    encoding: "utf8",
    stdio: ["inherit", isRead ? "pipe" : "inherit", "inherit"],
    ...options,
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    eas(process.argv.slice(2));
  } catch (error) {
    // It has said itself what went wrong.
    process.exitCode = error.status ?? 1;
  }
}
