import { formatDay, indiaDate, indiaDay, listInWords } from "@ampm/core";

import type { Held, HeldPart } from "../../common/guest-record.js";
import { PdfSheet } from "../../pdf/pdf-sheet.js";

const KIND = "What we hold about you";

/** Everything AMPM holds of one guest, as it is printed for them. */
export interface HeldSheet {
  readonly guest: string;
  readonly wedding: string;
  readonly held: readonly Held[];
}

function partOf(sheet: PdfSheet, { title, facts }: HeldPart): void {
  sheet.heading(title);
  sheet.table({
    columns: [
      { header: "What", share: 5 },
      { header: "What it says", share: 7 },
    ],
    rows: facts.map(({ label, value }) => ({ cells: [label, value] })),
  });
}

/** What is held and stands in no file, in a sentence; null when there is no such thing. */
export function apartWords(held: readonly Held[]): string | null {
  const apart = held.flatMap(({ apart: names }) => [...(names ?? [])]);
  if (apart.length === 0) return null;
  return `We also hold ${listInWords(apart)}. That is never put into a file: ask us, and we tell you what it says.`;
}

/**
 * The file a guest is given when they ask what AMPM holds of them (AC-27.2, D-394): a heading for each kind, and at its
 * end what is held besides and not printed. It speaks to the guest, and names nobody else.
 *
 * @example
 * const bytes = await renderHeldSheet({ guest: "Rohan Kapoor", wedding, held }, new Date());
 */
export function renderHeldSheet({ guest, wedding, held }: HeldSheet, now: Date): Promise<Buffer> {
  const day = formatDay(indiaDay(now));
  const foot = `${guest}, ${wedding}. As it stood on ${day}.`;
  const sheet = new PdfSheet({ title: `${KIND}, ${guest}`, madeOn: indiaDate(now), foot });
  sheet.masthead(KIND);
  sheet.title(guest);
  sheet.note(`For ${wedding}, as it stood on ${day}`);
  const parts = held.flatMap((one) => one.parts).filter(({ facts }) => facts.length > 0);
  for (const part of parts) partOf(sheet, part);
  const apart = apartWords(held);
  if (apart !== null) {
    sheet.heading("Not in this file");
    sheet.paragraph(apart);
  }
  return sheet.finish();
}
