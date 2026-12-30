import { errors } from "@ampm/core";

import { during } from "../../db/after-place.js";
import type { Prisma } from "../../generated/prisma/client.js";

/** Where a conversation page ended: the last row's latest-message time and id (the sort's tie-break). */
export interface ConversationCursor {
  readonly at: Date;
  readonly id: string;
}

/** An opaque cursor for the next page ("<iso>|<uuid>", base64url). */
export function encodeConversationCursor(cursor: ConversationCursor): string {
  return Buffer.from(`${cursor.at.toISOString()}|${cursor.id}`).toString("base64url");
}

/** The cursor back, or a 400 when a caller sends one the API never issued. */
export function decodeConversationCursor(text: string): ConversationCursor {
  const [at, id] = Buffer.from(text, "base64url").toString("utf8").split("|");
  const date = at ? new Date(at) : null;
  const isId = id !== undefined && /^[0-9a-f-]{36}$/.test(id);
  if (!date || Number.isNaN(date.getTime()) || !isId) {
    throw errors.validation([{ path: "cursor", message: "That page cursor is not valid" }]);
  }
  return { at: date, id };
}

/** The rows after the cursor in the list's order (latest message first, then id descending). */
export function afterCursor(cursor: ConversationCursor): Prisma.ConversationWhereInput {
  return {
    OR: [
      { lastMessageAt: { lt: cursor.at } },
      { lastMessageAt: during(cursor.at), id: { lt: cursor.id } },
    ],
  };
}
