/*
 * What a build for customers runs before anything else: the design's sample photographs, and pictures of the app that
 * show them, must not go live before somebody at AMPM has cleared them (BUILD-PLAN.md step 14, OPEN-QUESTIONS.md). It
 * knows them by their bytes (sample-pictures.json), so saving AMPM's own photograph under the same name is all it takes.
 *
 *   node packages/ui/scripts/check-pictures.mjs            stops (exit 1) while a sample would be shipped
 *   AMPM_SAMPLE_PICTURES=cleared node …/check-pictures.mjs  AMPM has said that they may go live
 *   node packages/ui/scripts/check-pictures.mjs --record   lists the pictures here now as the samples
 *
 * A picture that is missing shows a plain ground (plain-grounds.mjs): that may go live, and is said.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { namesIn, PLAIN_GROUND } from "./plain-grounds.mjs";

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

/** Which pictures of `root` are samples and which are the plain ground, by the fingerprints in `samples`. */
export function look(root, pictures, samples) {
  const found = { samples: [], plain: [] };
  for (const picture of pictures) {
    const file = join(root, picture);
    if (!existsSync(file) || readFileSync(file).equals(PLAIN_GROUND)) found.plain.push(picture);
    else if (samples[picture] === fingerprint(readFileSync(file))) found.samples.push(picture);
  }
  return found;
}

/** What to say, and whether the build may go on. */
export function verdict({ samples, plain }, isCleared) {
  const lines = [];
  if (plain.length > 0)
    lines.push(`Plain grounds go out in place of these pictures: ${plain.join(", ")}`);
  if (samples.length === 0 || isCleared) return { mayGoOn: true, lines };
  lines.push(
    `These are the design's sample pictures, whose rights nobody has checked: ${samples.join(", ")}`,
    "Save AMPM's own under the same names, or build with AMPM_SAMPLE_PICTURES=cleared once AMPM says they may go live.",
  );
  return { mayGoOn: false, lines };
}

function record() {
  const kept = PICTURES.filter((picture) => existsSync(join(ROOT, picture)));
  const list = kept.map((picture) => [picture, fingerprint(readFileSync(join(ROOT, picture)))]);
  writeFileSync(SAMPLES, `${JSON.stringify(Object.fromEntries(list), null, 2)}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--record")) record();
  else {
    const found = look(ROOT, PICTURES, JSON.parse(readFileSync(SAMPLES, "utf8")));
    const { mayGoOn, lines } = verdict(found, process.env.AMPM_SAMPLE_PICTURES === "cleared");
    for (const line of lines) process.stderr.write(`pictures: ${line}\n`);
    if (!mayGoOn) process.exitCode = 1;
  }
}
