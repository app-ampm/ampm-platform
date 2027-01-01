import type { PhotoName } from "./photos";

/*
 * Which photograph stands for a function, by its kind, in the apps and on the guests' pages: four have one of their own,
 * and every other kind, those a Super Admin adds included, shares one.
 */
const PHOTO_OF_KIND: ReadonlyMap<string, PhotoName> = new Map([
  ["mehendi", "arches"],
  ["haldi", "tree2"],
  ["sangeet", "mandap"],
  ["ceremony", "pavilion"],
]);

/**
 * The photograph of a function, from its kind.
 *
 * @example
 * functionPhoto("ceremony"); // "pavilion"
 */
export const functionPhoto = (kind: string): PhotoName => PHOTO_OF_KIND.get(kind) ?? "mandap2";
