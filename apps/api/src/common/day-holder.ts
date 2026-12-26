import type { DayHolder, DayHolderSent } from "@ampm/core";

/** Whose something of the day is, as it is stored: one of AMPM's people or a name, never both. */
export interface StoredHolder {
  readonly ownerUserId: string | null;
  readonly ownerName: string | null;
}

/**
 * What a request says of whose something is, as it is stored.
 *
 * @example
 * toHolder({ name: "Hotel kitchen" }); // { ownerUserId: null, ownerName: "Hotel kitchen" }
 */
export const toHolder = (sent: DayHolderSent): StoredHolder => ({
  ownerUserId: sent && "userId" in sent ? sent.userId : null,
  ownerName: sent && "name" in sent ? sent.name : null,
});

/** Whose a stored record is, by name; null while it is nobody's. */
export function holderOf(
  row: StoredHolder & { readonly owner: { readonly name: string } | null },
): DayHolder | null {
  const name = row.owner?.name ?? row.ownerName;
  return name === null ? null : { userId: row.ownerUserId, name };
}
