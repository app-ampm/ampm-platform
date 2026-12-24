/** What a write changes of a record: the fields that change, as they are and as they will be. */
export interface Changes<T> {
  readonly before: Partial<T>;
  readonly after: Partial<T>;
}

/** A record's fields as a request would send them, every one of them there. */
export type StoredFields<T> = { readonly [Field in keyof T]-?: Exclude<T[Field], undefined> };

/**
 * The fields a request sends with a value other than the stored one, for the write and for its audit's
 * before and after. `stored` holds each field as the wire does, a day as "2027-11-20".
 *
 * @example
 * changesOf({ name: "Sangeet", theme: null }, { name: "Sangeet", theme: "Marigold" });
 * // { before: { theme: null }, after: { theme: "Marigold" } }
 */
export function changesOf<T extends object>(stored: StoredFields<T>, request: T): Changes<T> {
  const before: Partial<T> = {};
  const after: Partial<T> = {};
  for (const field of Object.keys(request) as (keyof T)[]) {
    if (request[field] === undefined || request[field] === stored[field]) continue;
    before[field] = stored[field];
    after[field] = request[field];
  }
  return { before, after };
}

/** Whether there is anything to write at all. */
export const isChanged = ({ after }: Changes<unknown>): boolean => Object.keys(after).length > 0;
