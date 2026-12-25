import "./app-fonts.css";

import { useEffect, useState } from "react";

import { fontFaces } from "@ampm/tokens";

const FACES = [...new Set(Object.values(fontFaces))];
/** The wordmark's and the quotes' own face never writes a price. */
const PRICE_FACES = FACES.filter((face) => face !== fontFaces.quote);

/** Fetches the file of each face that holds these letters; one that can't be had leaves the browser's own face. */
const load = (letters: string, faces: readonly string[]): Promise<unknown> =>
  Promise.allSettled(faces.map((face) => document.fonts.load(`1em "${face}"`, letters)));

/** Asked for as the app's code arrives, if `public/index.html` has not brought them by then (D-351). */
const everyday = load("A", FACES);
// Prices are on most pages, and the rupee sign is in a second file: fetched next, so it is there before a price is.
void everyday.then(() => load("₹", PRICE_FACES));

/**
 * Whether the app may draw its first screen: the typefaces of everyday text are here, or can't be had. Hindi and rarer
 * letters come with the first page that has them.
 *
 *   const hasFonts = useAppFonts();
 */
export function useAppFonts(): boolean {
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    void everyday.then(() => setIsReady(true));
  }, []);
  return isReady;
}
