import { formatDay, type ClientWeddingView } from "@ampm/core";

/** Why nothing can change on a wedding for its family just now (D-307). */
export interface WeddingStop {
  readonly title: string;
  /** The same on the chip of a record it stops. */
  readonly chip: string;
  /** What AMPM left them, where it did, and what they can still do. */
  readonly message: string;
}

const HELD = "You can still read everything. Nothing can change until we start again.";
const CLOSED = "You can still read everything here, but nothing can change now.";

/** The two days of a closed wedding (CP-41): when AMPM closed it, and until when it is read. */
function closedWords({
  closedOn,
  readUntil,
}: Pick<ClientWeddingView, "closedOn" | "readUntil">): string {
  if (!closedOn || !readUntil) return CLOSED;
  return `AMPM closed it on ${formatDay(closedOn)}. You can read everything here until ${formatDay(readUntil)}, so download what you want to keep before then. If you need anything, ask AMPM.`;
}

/**
 * What a family reads about their wedding while it takes no change: AMPM's message while it is on hold, and
 * what that leaves them. Null on one that is under way. With more than one wedding, it says which.
 *
 * @example
 * weddingStop({ ...wedding, status: "on_hold", holdMessage: null }, true)?.title; // "Your wedding is on hold"
 */
export function weddingStop(wedding: ClientWeddingView, isOnlyOne: boolean): WeddingStop | null {
  const { status, name, holdMessage } = wedding;
  const which = isOnlyOne ? "Your wedding" : name;
  if (status === "on_hold") {
    const message = holdMessage ? `${holdMessage}\n${HELD}` : HELD;
    return { title: `${which} is on hold`, chip: "On hold", message };
  }
  if (status !== "closed") return null;
  return { title: `${which} is finished`, chip: "Finished", message: closedWords(wedding) };
}
