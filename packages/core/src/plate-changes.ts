import type { Plates } from "./schemas/given-numbers";
import { dietaryPreference, type DietaryPreference } from "./schemas/guests";

/** One number that is no longer what it was: more of them, or fewer. */
export interface PlateChange {
  /** `diet` is null for those nobody has asked what they eat. */
  readonly of: "guests" | "children" | "infants" | { readonly diet: DietaryPreference | null };
  /** Above zero when there are more of them now. */
  readonly by: number;
}

const DIETS = [...dietaryPreference.options, null] as const;

/** How many of them eat this. */
export const eating = ({ diets }: Pick<Plates, "diets">, diet: DietaryPreference | null): number =>
  diets.find((each) => each.diet === diet)?.guests ?? 0;

/**
 * What has changed since numbers were given: how many come, what they eat, the children and the infants. Empty while
 * nothing has.
 *
 * @example
 * platesSince(given, now); // [{ of: "guests", by: 8 }, { of: { diet: "jain" }, by: 8 }]
 */
export function platesSince(given: Plates, now: Plates): PlateChange[] {
  const changes: PlateChange[] = [
    { of: "guests", by: now.guests - given.guests },
    ...DIETS.map((diet) => ({ of: { diet }, by: eating(now, diet) - eating(given, diet) })),
    { of: "children", by: now.children - given.children },
    { of: "infants", by: now.infants - given.infants },
  ];
  return changes.filter(({ by }) => by !== 0);
}
