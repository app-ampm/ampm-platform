import { formatDay, indiaDate, indiaDay } from "@ampm/core";

import { PdfSheet } from "../../../pdf/pdf-sheet.js";
import type { PdfTable } from "../../../pdf/pdf-table.js";
import { aboutOf, lineTime, whenOf, whereOf, type ProgrammeFunction } from "./programme-words.js";

const KIND = "Programme";
const NO_PLACE = "The venue is still to come";

/** What a programme is printed from: what its reader sees on their own pages, and nothing else. */
export interface ProgrammeOf {
  /** The wedding's name, as the family and its guests read it. */
  readonly wedding: string;
  readonly functions: readonly ProgrammeFunction[];
}

const tableOf = (programme: NonNullable<ProgrammeFunction["programme"]>): PdfTable => ({
  columns: [
    { header: "When", share: 2 },
    { header: "What happens", share: 5 },
  ],
  rows: programme.map((line) => ({
    cells: [lineTime(line), line.title],
    ...(line.description === null ? {} : { detail: line.description }),
  })),
  detailUnder: 1,
});

/** When and where a function is, what to wear, and how it goes. */
function body(sheet: PdfSheet, fn: ProgrammeFunction): void {
  sheet.paragraph(whenOf(fn));
  sheet.paragraph(whereOf(fn) ?? NO_PLACE);
  for (const words of aboutOf(fn)) sheet.note(words);
  sheet.y += 8;
  if (fn.programme === null) return;
  if (fn.programme.length > 0) sheet.table(tableOf(fn.programme));
  else sheet.note("How it goes is still to come.");
}

/**
 * The programme as a PDF: one function under its own name, or every one of the wedding in the order they happen. The
 * same programme on the same day is the same file to the byte.
 *
 * @example
 * const bytes = await renderProgramme({ wedding: "Rhea & Aarav", functions: [sangeet] }, new Date());
 */
export function renderProgramme({ wedding, functions }: ProgrammeOf, now: Date): Promise<Buffer> {
  const [only, ...others] = functions;
  const isOne = only !== undefined && others.length === 0;
  const title = isOne ? only.name : wedding;
  const day = formatDay(indiaDay(now));
  const foot = `${wedding}, as it stood on ${day}. Times may still change.`;
  const sheet = new PdfSheet({ title: `${KIND}, ${title}`, madeOn: indiaDate(now), foot });
  sheet.masthead(KIND);
  sheet.title(title);
  if (isOne) sheet.note(wedding);
  for (const fn of functions) {
    if (!isOne) sheet.heading(fn.name);
    body(sheet, fn);
  }
  return sheet.finish();
}
