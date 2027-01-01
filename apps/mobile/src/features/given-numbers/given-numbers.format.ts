import {
  formatNearDay,
  platesSince,
  type DietaryPreference,
  type FunctionGivenNumbers,
  type GivenNumbers,
  type PlateChange,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/* The words of the numbers a hotel was given (TW-35, TW-52, AC-09.6, D-381). No fetching. */

/** What nobody has said they eat, on its own among the foods. */
export const FOOD_UNKNOWN = "Food not known";

const more = (by: number, words: string): string =>
  by > 0 ? `${by} more ${words}` : `${-by} fewer ${words}`;

/** As they stand in a sentence: "6 more veg, 2 fewer Jain". */
const EATERS: Readonly<Record<DietaryPreference, string>> = {
  veg: "veg",
  non_veg: "non-veg",
  jain: "Jain",
  vegan: "vegan",
  eggetarian: "eggetarian",
  other: "eating something else",
};

function changeWords({ of, by }: PlateChange): string {
  const isOne = Math.abs(by) === 1;
  if (of === "guests") return more(by, isOne ? "guest" : "guests");
  if (of === "children") return more(by, isOne ? "child" : "children");
  if (of === "infants") return more(by, isOne ? "infant" : "infants");
  return more(by, of.diet === null ? "whose food isn’t known" : EATERS[of.diet]);
}

/** How the last numbers given stand beside who comes now. */
export interface NumbersStanding {
  readonly tone: StatusTone;
  readonly label: string;
  /** What has changed, number by number; null when there is no more to say. */
  readonly detail: string | null;
}

/**
 * Whether the hotel still has the right numbers for a function.
 *
 * @example
 * numbersStanding(sangeet); // { tone: "danger", label: "8 more now", detail: "8 more Jain" }
 */
export function numbersStanding({
  isOff,
  now,
  given: [last],
}: Pick<FunctionGivenNumbers, "isOff" | "now" | "given">): NumbersStanding {
  if (!last) return { tone: "neutral", label: "Not given yet", detail: null };
  if (isOff) {
    return last.plates.guests > 0
      ? { tone: "danger", label: "Called off", detail: "They still cook for it. Tell them." }
      : { tone: "neutral", label: "Called off", detail: "They know." };
  }
  const changes = platesSince(last.plates, now);
  const guests = changes.find(({ of }) => of === "guests");
  const rest = changes.filter((change) => change !== guests).map(changeWords);
  if (changes.length === 0) return { tone: "success", label: "Still right", detail: null };
  return {
    tone: "danger",
    label: guests
      ? `${Math.abs(guests.by)} ${guests.by > 0 ? "more" : "fewer"} now`
      : "Food changed",
    detail: rest.join(", ") || null,
  };
}

/** When and whom, where the number stands over it: "12 February, to The hotel, banquets". */
export const givenWords = (
  { givenAt, givenTo }: Pick<GivenNumbers, "givenAt" | "givenTo">,
  now: Date,
): string => `${formatNearDay(givenAt, now)}, to ${givenTo}`;
