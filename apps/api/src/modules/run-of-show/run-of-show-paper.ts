import {
  dayInFull,
  formatDay,
  indiaClock,
  indiaDate,
  indiaDay,
  type DayFunction,
  type SentCue,
} from "@ampm/core";

import { PdfSheet } from "../../pdf/pdf-sheet.js";
import type { PdfTable } from "../../pdf/pdf-table.js";

const KIND = "Run of show";

/** What a run of show is printed from: what its reader has on the page, and nothing else. */
export interface PaperOf {
  readonly wedding: string;
  readonly function: DayFunction;
  readonly cues: readonly SentCue[];
  /** Which version of it this is: "Version 3", or that it is not sent yet. */
  readonly standing: string;
}

const timeOf = ({ startsAt, endsAt }: SentCue): string =>
  endsAt === null ? indiaClock(startsAt) : `${indiaClock(startsAt)} to ${indiaClock(endsAt)}`;

const whoseOf = ({ caller, vendor }: SentCue): string =>
  [caller?.name, vendor?.name].filter(Boolean).join(", ");

const tableOf = (cues: readonly SentCue[]): PdfTable => ({
  columns: [
    { header: "When", share: 2 },
    { header: "What happens", share: 5 },
    { header: "Who calls it", share: 3 },
  ],
  rows: cues.map((cue) => ({
    cells: [timeOf(cue), cue.title, whoseOf(cue)],
    ...(cue.notes === null ? {} : { detail: cue.notes }),
  })),
  detailUnder: 1,
});

const whenOf = ({ functionDate, startTime }: DayFunction): string =>
  [dayInFull(functionDate), startTime].filter(Boolean).join(", ");

/**
 * A function's run of show on paper, for whoever stands on a lawn without a screen (TW-73). The same sheet on the same day
 * is the same file to the byte.
 *
 * @example
 * const bytes = await renderRunOfShow({ wedding, function: sangeet, cues, standing: "Version 3" }, new Date());
 */
export function renderRunOfShow(paper: PaperOf, now: Date): Promise<Buffer> {
  const { wedding, function: fn, cues, standing } = paper;
  const foot = `For AMPM’s crew only, as it stood on ${formatDay(indiaDay(now))}.`;
  const sheet = new PdfSheet({ title: `${KIND}, ${fn.name}`, madeOn: indiaDate(now), foot });
  sheet.masthead(KIND);
  sheet.title(fn.name);
  sheet.note(wedding);
  sheet.paragraph(whenOf(fn));
  if (fn.venue !== null) sheet.paragraph(fn.venue);
  sheet.note(standing);
  sheet.y += 8;
  sheet.table(tableOf(cues));
  return sheet.finish();
}
