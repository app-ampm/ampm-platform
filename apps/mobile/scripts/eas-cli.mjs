/**
 * Expo's command line, always at the one version that was tried with this repository, and so is every package it brings
 * along (`eas-cli/package-lock.json`): it holds AMPM's key of Expo while it runs, so a newer one is taken by a change here
 * and not by itself. npm checks each package against the lockfile and runs nothing that one wants to run while it is
 * installed. It lives outside the repository, once for each lockfile, and is installed without the key.
 *
 *   node scripts/eas-cli.mjs build:list --limit 1
 *
 * To raise it: change the version in `eas-cli/package.json`, run `npm install --package-lock-only --ignore-scripts` there,
 * try a build, and commit both files.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PINNED = fileURLToPath(new URL("eas-cli/", import.meta.url));
const FILES = ["package.json", "package-lock.json"];
/** What signs in to Expo: no use to an installation. */
const KEYS = ["EXPO_TOKEN", "EXPO_ACCESS_TOKEN"];

/** Where this version is, or would be. */
export function placeOf(home = homedir()) {
  const hash = createHash("sha256");
  for (const name of FILES) hash.update(readFileSync(join(PINNED, name)));
  return join(home, ".cache", "ampm", `eas-cli-${hash.digest("hex").slice(0, 16)}`);
}

/** The environment without the keys of Expo. */
export const withoutKeys = (env) =>
  Object.fromEntries(Object.entries(env).filter(([name]) => !KEYS.includes(name)));

/** Installs it, unless it is there: beside its place first, so one that was cut short is never taken for whole. */
function install(place) {
  if (existsSync(place)) return;
  mkdirSync(join(place, ".."), { recursive: true });
  const fresh = mkdtempSync(`${place}.`);
  try {
    for (const name of FILES) copyFileSync(join(PINNED, name), join(fresh, name));
    execFileSync("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error"], {
      cwd: fresh,
      env: withoutKeys(process.env),
      // Not on the way of an answer in JSON.
      stdio: ["ignore", process.stderr, "inherit"],
    });
    renameSync(fresh, place);
  } catch (error) {
    rmSync(fresh, { recursive: true, force: true });
    // Two at once: the other one was first.
    if (!existsSync(place)) throw error;
  }
}

/** Runs it with its words on the screen, or answers with them when told to read; throws when it fails. */
export function eas(given, { isRead = false, ...options } = {}) {
  const place = placeOf();
  install(place);
  return execFileSync(process.execPath, [join(place, "node_modules/eas-cli/bin/run"), ...given], {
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
