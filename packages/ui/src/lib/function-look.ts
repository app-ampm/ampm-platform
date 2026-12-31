import type {
  FunctionColour,
  WeddingFunction,
} from "../components/function-bar/function-bar.styles";
import type { PhotoName } from "./photos";

/*
 * How a function looks by its kind, in the apps and on the guests' pages: four have a photograph of their own, and every
 * other kind, those a Super Admin adds included, shares one.
 */

export interface FunctionLook {
  readonly colour: FunctionColour;
  /** The card, or the phone's sheet, its words stand on. */
  readonly tone: WeddingFunction | "peacock";
  readonly photo: PhotoName;
}

const LOOK_OF_KIND: ReadonlyMap<string, readonly [WeddingFunction, PhotoName]> = new Map([
  ["mehendi", ["mehendi", "arches"]],
  ["haldi", ["haldi", "tree2"]],
  ["sangeet", ["sangeet", "mandap"]],
  ["ceremony", ["wedding", "pavilion"]],
]);

const ANY_OTHER: FunctionLook = { colour: "other", tone: "peacock", photo: "mandap2" };

/**
 * The photograph and the card of a function, from its kind.
 *
 * @example
 * functionLook({ key: "ceremony" }); // { colour: "wedding", tone: "wedding", photo: "pavilion" }
 */
export function functionLook({ key }: { readonly key: string }): FunctionLook {
  const look = LOOK_OF_KIND.get(key);
  return look ? { colour: look[0], tone: look[0], photo: look[1] } : ANY_OTHER;
}
