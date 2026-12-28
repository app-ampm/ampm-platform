import {
  BACKUP_KEPT_DAYS,
  type ErasedGuest,
  type ErasureAskedBy,
  type FoundGuest,
} from "@ampm/core";

/*
 * The words of the page about guests' details (AC-27.2, D-394): where somebody stands, and what is left once they are
 * erased, said before it is done.
 */

/** Whether they are on a guest list still, or AMPM only holds them. */
export const listWords = ({ isOnList }: Pick<FoundGuest, "isOnList">): string =>
  isOnList ? "On the list" : "Taken off the list";

/**
 * One found guest as a screen reader hears them.
 *
 *   foundSummary(row); // "Rohan Verma, Vermas, Kapoor & Shah, on the list"
 */
export const foundSummary = (row: FoundGuest): string =>
  [row.name, row.household.name, row.wedding.name, listWords(row).toLowerCase()].join(", ");

/** How to know that it is them who asks. */
export const checkWords = ({ reach }: Pick<FoundGuest, "reach">): string =>
  reach
    ? "Make sure it is them who asks: use the number or address we have, not one they give you now."
    : "We have no number or address of theirs. Ask their family whether it is them who asks.";

export const ASKED_BY_WORDS: Readonly<Record<ErasureAskedBy, string>> = {
  guest: "They did",
  family: "Their family did",
};

/** What becomes of the household, and to whom AMPM writes from then on. */
function homeAfter({ household, householdAfter, nextContact }: FoundGuest): readonly string[] {
  if (householdAfter === "erased") {
    return [`Nobody else of ${household.name} is held, so the household is erased too.`];
  }
  if (householdAfter === "taken_off") {
    return [`Nobody else of ${household.name} is on the list, so the household leaves it.`];
  }
  return [
    `${household.name} stays with the others. If that name tells who they are, change it first.`,
    ...(nextContact ? [`From now on we write to ${nextContact}.`] : []),
  ];
}

/** What to know before somebody is erased, a line each. */
export const erasingPoints = (guest: FoundGuest): readonly string[] => [
  ...(guest.isOnList
    ? ["No headcount changes: wherever they said yes they still count, with no name."]
    : []),
  ...homeAfter(guest),
  "What somebody wrote about them in a chat, a task or a file stays. Look there yourself.",
  `Our backups still hold them for up to ${BACKUP_KEPT_DAYS} days. Then they are gone there too.`,
];

const WENT: Readonly<Record<ErasedGuest["household"], (household: string) => string>> = {
  stays: (household) => `${household} stays with the others.`,
  taken_off: (household) => `${household} is off the list too.`,
  erased: (household) => `${household} went with them.`,
};

/** What went, once it has. */
export const erasedWords = ({ household }: ErasedGuest, name: string): string =>
  WENT[household](name);
