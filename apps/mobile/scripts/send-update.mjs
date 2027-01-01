/**
 * Sends the app's screens and logic to installed phones without a new build (README, "Over-the-air updates").
 *
 *   pnpm --filter mobile send-update preview "Fix the date field"
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { checkPictures } from "../../../packages/ui/scripts/check-pictures.mjs";
import { eas } from "./eas-cli.mjs";
import {
  APPS,
  checkoutProblem,
  readArguments,
  splitPlatforms,
  updateArguments,
  updateEnv,
} from "./update-plan.mjs";

const NAMES = { ios: "iPhone", android: "Android" };
const root = new URL("../", import.meta.url);
const say = (line) => process.stdout.write(`${line}\n`);
const read = (command, given, env = process.env) =>
  execFileSync(command, given, {
    cwd: root,
    encoding: "utf8",
    env,
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();

function isOnMain() {
  try {
    read("git", ["merge-base", "--is-ancestor", "HEAD", "origin/main"]);
    return true;
  } catch {
    return false;
  }
}

function hasBuild(channel, platform, env, ...filter) {
  const given = ["--channel", channel, "--platform", platform, "--status", "finished", ...filter];
  const question = ["build:list", ...given, "--limit", "1", "--json", "--non-interactive"];
  const answer = eas(question, { cwd: root, env, isRead: true });
  return JSON.parse(answer).length > 0;
}

function checkPlatform(channel, platform, env) {
  const resolve = ["runtimeversion:resolve", "--platform", platform, "--workflow", "managed"];
  const { runtimeVersion } = JSON.parse(
    read("pnpm", ["--silent", "exec", "expo-updates", ...resolve], env),
  );
  const hasMatch = hasBuild(channel, platform, env, "--runtime-version", runtimeVersion);
  return { platform, hasMatch, hasBuilds: hasMatch || hasBuild(channel, platform, env) };
}

function send() {
  const { app, message, checkOnly } = readArguments(process.argv.slice(2));
  const env = updateEnv(
    process.env,
    JSON.parse(readFileSync(new URL("eas.json", root), "utf8")),
    app,
  );

  read("git", ["fetch", "--quiet", "origin", "main"]);
  const problem = checkoutProblem({
    changes: read("git", ["status", "--porcelain"]),
    isOnMain: isOnMain(),
  });
  if (problem) throw new Error(problem);
  if (!checkPictures()) throw new Error("Not sent: the app would lose its photographs.");

  const { ready, needBuild } = splitPlatforms(
    ["ios", "android"].map((platform) => checkPlatform(app, platform, env)),
  );
  for (const platform of needBuild) {
    say(
      `${NAMES[platform]}: not sent. The phone's own part of the app changed, so it needs a new build.`,
    );
  }
  if (ready.length === 0) {
    throw new Error(
      `No installed build of ${APPS[app]} can take this update. Send a new build instead.`,
    );
  }

  const behind = read("git", ["rev-list", "--count", "HEAD..origin/main"]);
  say(`To:      ${APPS[app]}, ${ready.map((platform) => NAMES[platform]).join(" and ")}`);
  say(`Code:    ${read("git", ["log", "-1", "--format=%h %s"])} (${behind} commits behind main)`);
  say(`Server:  ${env.EXPO_PUBLIC_API_URL}, which must already have what this code needs`);
  if (checkOnly) {
    say("Checked only. Nothing was sent.");
    return;
  }

  const platform = ready.length === 2 ? "all" : ready[0];
  const given = updateArguments({ channel: app, environment: app, message, platform });
  eas(given, { cwd: root, env });
}

try {
  send();
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
