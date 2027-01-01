/*
 * What a build for customers runs before anything else. Git leaves the photographs out (the repository is public), so a
 * build made from GitHub's files alone has a plain ground in place of each: the live product would come out dark and
 * empty, and nobody would be told. This stops it (D-482).
 *
 *   node packages/ui/scripts/check-pictures.mjs             stops (exit 1) while a picture is missing
 *   AMPM_PLAIN_PICTURES=allowed node …/check-pictures.mjs   goes on without them, for a repair that can't wait
 *   node packages/ui/scripts/check-pictures.mjs --record    lists the pictures here now as the design's samples
 *
 * The design's sample photographs may go live until AMPM has its own (the developer, 1 January 2027, D-478). The check
 * knows them by their bytes (sample-pictures.json) and names those that still go out.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { isPicture, namesIn } from "./plain-grounds.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const SAMPLES = join(ROOT, "packages/ui/scripts/sample-pictures.json");

/** Every picture that git leaves out, as paths from the repository's root. */
export const PICTURES = [
  ...namesIn(join(ROOT, "packages/ui/src/lib/photos.ts"), "PHOTO_NAMES").map(
    (name) => `packages/ui/assets/photos/${name}.jpg`,
  ),
  ...namesIn(
    join(ROOT, "apps/web/src/features/ampmverse/app-pictures.ts"),
    "APP_PICTURE_NAMES",
  ).map((name) => `apps/web/assets/app/${name}.jpg`),
];

const fingerprint = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Which pictures of `root` are missing, and which are samples by the fingerprints in `samples`. */
export function look(root, pictures, samples) {
  const found = { samples: [], missing: [] };
  for (const picture of pictures) {
    const file = join(root, picture);
    if (!isPicture(file)) found.missing.push(picture);
    else if (samples[picture] === fingerprint(readFileSync(file))) found.samples.push(picture);
  }
  return found;
}

/** What to say, and whether the build may go on. */
export function verdict({ samples, missing }, isPlainAllowed) {
  const lines = [];
  if (samples.length > 0)
    lines.push(`${samples.length} are still the design's samples: ${samples.join(", ")}`);
  if (missing.length === 0) return { mayGoOn: true, lines };
  lines.push(`Missing, so a plain dark ground would go live in their place: ${missing.join(", ")}`);
  if (isPlainAllowed) return { mayGoOn: true, lines };
  lines.push(
    "On the developer's computer `pnpm install` brings them from the main folder; `deploy/ship-source.sh` sends them to the server.",
    "To go on without them: AMPM_PLAIN_PICTURES=allowed.",
  );
  return { mayGoOn: false, lines };
}

/** Looks at this checkout's pictures, says what there is to say, and answers whether a live build may go on. */
export function checkPictures(env = process.env) {
  const found = look(ROOT, PICTURES, JSON.parse(readFileSync(SAMPLES, "utf8")));
  const { mayGoOn, lines } = verdict(found, env.AMPM_PLAIN_PICTURES === "allowed");
  for (const line of lines) process.stderr.write(`pictures: ${line}\n`);
  return mayGoOn;
}

function record() {
  const kept = PICTURES.filter((picture) => isPicture(join(ROOT, picture)));
  const list = kept.map((picture) => [picture, fingerprint(readFileSync(join(ROOT, picture)))]);
  writeFileSync(SAMPLES, `${JSON.stringify(Object.fromEntries(list), null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--record")) record();
  else if (!checkPictures()) process.exitCode = 1;
}
