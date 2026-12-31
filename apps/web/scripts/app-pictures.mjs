/*
 * The website's pictures of AMPM's own pages (assets/app/), which show the sample photographs and so stay out of git with
 * them: a checkout without them gets a plain pixel for each, as the kit's photographs do. `pnpm install` runs it.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { fillMissing, namesIn } from "../../../packages/ui/scripts/plain-grounds.mjs";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");

fillMissing(
  join(WEB, "assets/app"),
  namesIn(join(WEB, "src/features/ampmverse/app-pictures.ts"), "APP_PICTURE_NAMES"),
);
