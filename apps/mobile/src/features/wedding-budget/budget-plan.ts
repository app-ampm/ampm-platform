import { capitalised, countWord, type WeddingBudget } from "@ampm/core";
import type { BudgetRoom } from "@ampm/ui";

/** A room smaller than this part of the whole holds no words on a phone. */
const LEAST_ON_A_PHONE = 0.15;
/** How many of them stand by themselves there, however large they are. */
const ALONE_ON_A_PHONE = { least: 2, most: 4 } as const;

type Category = WeddingBudget["byCategory"][number];

const roomOf = ({ category: { id, name }, planned, approved }: Category): BudgetRoom => ({
  id,
  name,
  planned: planned.minor,
  approved: approved.minor,
});

const addUp = (rooms: readonly BudgetRoom[], key: "planned" | "approved"): number =>
  rooms.reduce((sum, room) => sum + (room[key] ?? 0), 0);

/**
 * The rooms of a budget's floor plan, the dearest first: a category each, or on a phone up to four of the dearest and
 * the rest in one, "Four others". One with nothing planned has none.
 *
 * @example
 * planOf(budget, "largest").map(({ name }) => name); // ["Venue and rooms", "Décor", …, "Four others"]
 */
export function planOf(
  { byCategory }: Pick<WeddingBudget, "byCategory">,
  which: "all" | "largest",
): readonly BudgetRoom[] {
  const rooms = byCategory
    .filter(({ planned }) => planned.minor > 0)
    .map(roomOf)
    .sort((one, other) => other.planned - one.planned);
  const whole = addUp(rooms, "planned");
  const large = rooms.filter(({ planned }) => planned / whole >= LEAST_ON_A_PHONE).length;
  const { least, most } = ALONE_ON_A_PHONE;
  const alone = rooms.slice(0, Math.min(Math.max(large, least), most));
  const others = rooms.slice(alone.length);
  if (which === "all" || others.length < 2) return rooms;
  return [
    ...alone,
    {
      id: "others",
      name: `${capitalised(countWord(others.length))} others`,
      planned: addUp(others, "planned"),
      approved: addUp(others, "approved"),
    },
  ];
}
