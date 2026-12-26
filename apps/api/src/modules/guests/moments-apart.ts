import { newId } from "../../db/new-id.js";

/** What puts somebody in their place on a list. */
export interface Moment {
  readonly id: string;
  readonly createdAt: Date;
}

/**
 * Gives everybody who is put on the guest list together an id and a time a moment after the last, so that every page
 * that reads them by the one or by the other has them in the order they were given.
 *
 * @example
 * const next = momentsApart();
 * const people = guests.map((guest) => ({ ...guest, ...next() }));
 */
export function momentsApart(from: number = Date.now()): () => Moment {
  let at = from;
  return () => {
    const moment = { id: newId(at), createdAt: new Date(at) };
    at += 1;
    return moment;
  };
}
