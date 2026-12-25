import type {
  FunctionColour,
  WeddingFunction,
} from "../components/function-mark/function-mark.styles";
import type { SceneName } from "./scenes";

/*
 * How a function looks by its kind (docs/design/festival-night.md §1), in the apps and on the guests' pages: four have a colour and a drawing of
 * their own, and every other kind, those a Super Admin adds included, shares the deep peacock.
 */

export interface FunctionLook {
  readonly colour: FunctionColour;
  /** The card, or the phone's sheet, in that colour: the deep peacock for any other kind. */
  readonly tone: WeddingFunction | "peacock";
  readonly scene: SceneName;
}

const COLOUR_OF_KIND: ReadonlyMap<string, WeddingFunction> = new Map([
  ["mehendi", "mehendi"],
  ["haldi", "haldi"],
  ["sangeet", "sangeet"],
  ["ceremony", "wedding"],
]);

const ANY_OTHER: FunctionLook = { colour: "other", tone: "peacock", scene: "thali" };

/**
 * The colour, the card and the drawing of a function, from its kind.
 *
 * @example
 * functionLook({ key: "ceremony" }); // { colour: "wedding", tone: "wedding", scene: "wedding" }
 */
export function functionLook({ key }: { readonly key: string }): FunctionLook {
  const colour = COLOUR_OF_KIND.get(key);
  return colour ? { colour, tone: colour, scene: colour } : ANY_OTHER;
}
