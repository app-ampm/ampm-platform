import type { Prisma } from "../generated/prisma/client.js";

/*
 * What a module holds of a wedding's guests (AC-27.2, D-394). Every module that owns a table naming a guest or a
 * household has one `GuestRecord` for all such tables: it says what stands there of one guest, for the file they are
 * given, and takes it off for good. `guest-records.spec.ts` fails when a new table names a guest and no record knows it.
 */

/** What stands where a name was. The database holds the name of whoever was erased to this word. */
export const ERASED = "Erased";

/** One line of what is held: what it is, and what it says. */
export interface HeldFact {
  readonly label: string;
  readonly value: string;
}

/** What is held of one kind, under a heading; one without a line is not printed. */
export interface HeldPart {
  readonly title: string;
  readonly facts: readonly HeldFact[];
}

export interface Held {
  readonly parts: readonly HeldPart[];
  /** What is held and never goes into a file (security.md), each named in a few words. */
  readonly apart?: readonly string[];
}

/** Whose details are asked for. */
export interface HeldGuest {
  readonly projectId: string;
  readonly guestId: string;
  readonly householdId: string;
}

/** Who is erased, by the names and numbers they were known by until now. */
export interface ErasedPerson {
  readonly guestId: string;
  readonly householdId: string;
  readonly name: string;
  readonly numbers: readonly string[];
}

export interface GuestErasure {
  readonly projectId: string;
  readonly people: readonly ErasedPerson[];
  /** Those of their households that nobody else is held of: they are erased too. */
  readonly emptied: readonly string[];
  /** Who said yes. */
  readonly by: string;
  readonly at: Date;
}

/** A wedding whose guests have all gone, and who said yes to it. */
export type WeddingErasure = Pick<GuestErasure, "projectId" | "by" | "at">;

export abstract class GuestRecord {
  abstract held(guest: HeldGuest): Promise<Held>;
  /** Takes off, for good, all that says who they were. What it leaves is a number, a day or an id. */
  abstract erase(erasure: GuestErasure, tx: Prisma.TransactionClient): Promise<void>;

  /**
   * The weddings that hold something which may name a guest and hangs on nobody of the list: a name somebody typed, a call
   * for help from a stranger. Of one wedding alone when it is named; none for a record that always knows whose it is.
   */
  leftIn(_projectId?: string): Promise<readonly string[]> {
    return Promise.resolve([]);
  }

  /** Takes that off with the last of the wedding's homes; answers how much it was. */
  eraseLeft(_wedding: WeddingErasure, _tx: Prisma.TransactionClient): Promise<number> {
    return Promise.resolve(0);
  }
}
