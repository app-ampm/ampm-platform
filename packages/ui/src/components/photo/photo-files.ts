// The apps type-check this source with their own settings, which do not list the declaration file.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="../../assets.d.ts" />
import arches from "../../../assets/photos/arches.jpg";
import arches2 from "../../../assets/photos/arches2.jpg";
import book from "../../../assets/photos/book.jpg";
import corridor from "../../../assets/photos/corridor.jpg";
import hero from "../../../assets/photos/hero.jpg";
import lake from "../../../assets/photos/lake.jpg";
import lake2 from "../../../assets/photos/lake2.jpg";
import lounge from "../../../assets/photos/lounge.jpg";
import mandap from "../../../assets/photos/mandap.jpg";
import mandap2 from "../../../assets/photos/mandap2.jpg";
import pavilion from "../../../assets/photos/pavilion.jpg";
import pavilion2 from "../../../assets/photos/pavilion2.jpg";
import tree from "../../../assets/photos/tree.jpg";
import tree2 from "../../../assets/photos/tree2.jpg";

import type { PhotoName } from "../../lib/photos";

/** Every photograph of the kit, bundled with the app (assets/photos/README.md). */
export const photoFiles: Readonly<Record<PhotoName, number>> = {
  arches,
  arches2,
  book,
  corridor,
  hero,
  lake,
  lake2,
  lounge,
  mandap,
  mandap2,
  pavilion,
  pavilion2,
  tree,
  tree2,
};
