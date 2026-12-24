import type { InvitationWords } from "@ampm/core";

/** The words of a version as they are stored: one text for everyone, or one for each side. */
export interface StoredWords {
  readonly messageText: string | null;
  readonly messageTextBride: string | null;
  readonly messageTextGroom: string | null;
}

const COLUMNS = [
  ["both", "messageText"],
  ["bride", "messageTextBride"],
  ["groom", "messageTextGroom"],
] as const;

/** The words as they are read, the bride's side before the groom's; a side with none yet is not there. */
export const toWords = (row: StoredWords): InvitationWords =>
  COLUMNS.flatMap(([side, column]) => {
    const text = row[column];
    return text === null ? [] : [{ side, text }];
  });

/**
 * The columns some words fill, the others emptied: a version is written to everyone, or to each side.
 *
 * @example
 * toStoredWords([{ side: "both", text }]); // { messageText: text, messageTextBride: null, messageTextGroom: null }
 */
export function toStoredWords(words: InvitationWords): StoredWords {
  const said = new Map(words.map(({ side, text }) => [side, text] as const));
  return {
    messageText: said.get("both") ?? null,
    messageTextBride: said.get("bride") ?? null,
    messageTextGroom: said.get("groom") ?? null,
  };
}
