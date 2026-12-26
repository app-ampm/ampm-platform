import type { DayHolder, DayHolderSent, DayPerson } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/*
 * Whose something of the wedding's day is, in a form: one of AMPM's people, somebody else by name, or nobody yet. The
 * checks and the run of show ask it the same way.
 */

export const NOBODY = "nobody";
export const SOMEBODY_ELSE = "else";

export interface HolderDraft {
  /** One of AMPM's by their id, `NOBODY`, or `SOMEBODY_ELSE` with a name typed in. */
  readonly owner: string;
  readonly ownerName: string;
}

export const draftFromHolder = (holder: DayHolder | null): HolderDraft => ({
  owner: holder?.userId ?? (holder ? SOMEBODY_ELSE : NOBODY),
  ownerName: holder && holder.userId === null ? holder.name : "",
});

/** Who it may be: the wedding's people, whoever has it now, somebody else by name, or nobody yet. */
export function holderOptions(
  people: readonly DayPerson[],
  now: DayHolder | null | undefined,
): readonly SelectOption<string>[] {
  const isGone = now?.userId && !people.some(({ id }) => id === now.userId);
  return [
    { value: NOBODY, label: "Nobody yet" },
    ...people.map(({ id, name }) => ({ value: id, label: name })),
    ...(isGone && now.userId ? [{ value: now.userId, label: now.name }] : []),
    {
      value: SOMEBODY_ELSE,
      label: "Somebody else",
      description: "The hotel, the DJ or another vendor",
    },
  ];
}

/** Somebody else is somebody with a name. */
export const holderNameFault = ({ owner, ownerName }: HolderDraft): string | undefined =>
  owner === SOMEBODY_ELSE && withoutNul(ownerName).trim() === "" ? "Say who it is" : undefined;

/** Whose it is, as it is sent. */
export function holderSent({ owner, ownerName }: HolderDraft): DayHolderSent {
  if (owner === NOBODY) return null;
  return owner === SOMEBODY_ELSE ? { name: withoutNul(ownerName).trim() } : { userId: owner };
}
