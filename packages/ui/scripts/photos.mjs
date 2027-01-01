/*
 * The kit's photographs (assets/photos/) are files on the developer's computer, not in git: the repository is public and
 * the rights to the sample ones have not been checked. Every build names them, so a checkout without them gets a single
 * plain pixel for each that is missing, in the colour of an empty picture (`surface-inset`): the page keeps its shape
 * and nothing else changes. It never touches a photograph that is there. `pnpm install` runs it.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { fillMissing, namesIn } from "./plain-grounds.mjs";

const UI = join(dirname(fileURLToPath(import.meta.url)), "..");

// The names come from the one list the code reads, so a new photograph needs no line here.
fillMissing(join(UI, "assets/photos"), namesIn(join(UI, "src/lib/photos.ts"), "PHOTO_NAMES"));
