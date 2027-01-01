import type { StaticImageData } from "next/image";

import arches from "@ampm/ui/photos/arches.jpg";
import arches2 from "@ampm/ui/photos/arches2.jpg";
import book from "@ampm/ui/photos/book.jpg";
import corridor from "@ampm/ui/photos/corridor.jpg";
import hero from "@ampm/ui/photos/hero.jpg";
import lake from "@ampm/ui/photos/lake.jpg";
import lake2 from "@ampm/ui/photos/lake2.jpg";
import lounge from "@ampm/ui/photos/lounge.jpg";
import mandap from "@ampm/ui/photos/mandap.jpg";
import mandap2 from "@ampm/ui/photos/mandap2.jpg";
import pavilion from "@ampm/ui/photos/pavilion.jpg";
import pavilion2 from "@ampm/ui/photos/pavilion2.jpg";
import tree from "@ampm/ui/photos/tree.jpg";
import tree2 from "@ampm/ui/photos/tree2.jpg";
import { placePhoto as kitPlacePhoto, type PhotoName } from "@ampm/ui/styles";

/** The kit's photographs as Next hands them over: the address, the size, and what its optimiser needs. */
export const photoFiles: Readonly<Record<PhotoName, StaticImageData>> = {
  hero,
  lake,
  lake2,
  tree,
  tree2,
  mandap,
  mandap2,
  arches,
  arches2,
  pavilion,
  pavilion2,
  lounge,
  corridor,
  book,
};

/**
 * The photograph for a destination on the website, where Jodhpur's is another than the app's (Main, AsDestinations).
 *
 *   placePhoto("Udaipur") // "lake"
 */
export function placePhoto(destination: string | null | undefined): PhotoName {
  const name = kitPlacePhoto(destination);
  return name === "pavilion" ? "pavilion2" : name;
}
