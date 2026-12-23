import { printColors } from "@ampm/tokens/print";

import type { PdfSheet, PdfText } from "./pdf-sheet.js";

/** One column: what stands over it, its share of the page's width, and where its text sits. */
export interface PdfColumn {
  readonly header: string;
  readonly share: number;
  readonly align?: "left" | "right";
}

/** One row, a cell for each column. */
export interface PdfRow {
  readonly cells: readonly string[];
  /** Under the first cell, or the one its table says, smaller. */
  readonly detail?: string | undefined;
  /** `group` heads the rows after it; `total` closes the table. */
  readonly kind?: "group" | "total";
}

export interface PdfTable {
  readonly columns: readonly PdfColumn[];
  readonly rows: readonly PdfRow[];
  /** The column a row's detail goes under, counted from 0; the first unless it is said. */
  readonly detailUnder?: number;
}

const PAD = 7;
const GAP = 10;
const HEAD_HEIGHT = 18;
const DETAIL: PdfText = { size: 9, color: printColors.muted };
const HEAD: PdfText = { size: 9, color: printColors.muted };

/** Where each column starts, how wide its text may be, and which one the details go under. */
function placed(sheet: PdfSheet, { columns, detailUnder = 0 }: PdfTable) {
  const shares = columns.reduce((sum, { share }) => sum + share, 0);
  let x = sheet.left;
  return columns.map((column, index) => {
    const width = (sheet.width * column.share) / shares;
    const inner = width - (index === columns.length - 1 ? 0 : GAP);
    const place = { ...column, x, inner, hasDetail: index === detailUnder };
    x += width;
    return place;
  });
}
type Place = ReturnType<typeof placed>[number];

const lookOf = ({ kind }: PdfRow): PdfText => ({ font: kind ? "bold" : "body" });

function heightOf(sheet: PdfSheet, places: readonly Place[], row: PdfRow): number {
  const cells = places.map(({ inner, hasDetail }, index) => {
    const words = sheet.heightOf(row.cells[index] ?? "", inner, lookOf(row));
    return hasDetail && row.detail ? words + sheet.heightOf(row.detail, inner, DETAIL) : words;
  });
  return Math.max(...cells) + 2 * PAD;
}

function drawHead(sheet: PdfSheet, places: readonly Place[]): void {
  for (const { header, x, inner, align } of places) {
    sheet.text(header, x, { ...HEAD, width: inner, ...(align ? { align } : {}) });
  }
  sheet.y += HEAD_HEIGHT;
  sheet.rule();
}

function drawRow(sheet: PdfSheet, places: readonly Place[], row: PdfRow, height: number): void {
  if (row.kind === "group") sheet.band(height);
  if (row.kind === "total") sheet.rule(printColors.ink);
  places.forEach(({ x, inner, align, hasDetail }, index) => {
    const look = { ...lookOf(row), width: inner, ...(align ? { align } : {}) };
    const words = row.cells[index] ?? "";
    sheet.text(words, x, look, PAD);
    if (!hasDetail || !row.detail) return;
    const under = PAD + sheet.heightOf(words, inner, lookOf(row));
    sheet.text(row.detail, x, { ...DETAIL, width: inner }, under);
  });
  sheet.y += height;
  if (row.kind !== "total") sheet.rule();
}

/**
 * A table that may run over several pages: its head stands on each of them and never without a row under it, no row is
 * cut in two, and the row that heads a group stays with the first one under it.
 */
export function drawTable(sheet: PdfSheet, table: PdfTable): void {
  const { rows } = table;
  const places = placed(sheet, table);
  const heights = rows.map((row) => heightOf(sheet, places, row));
  /** How much a row needs under it: its own height, and that of the first of the group it heads. */
  const needed = (index: number): number =>
    (heights[index] ?? 0) + (rows[index]?.kind === "group" ? (heights[index + 1] ?? 0) : 0);
  sheet.room(HEAD_HEIGHT + needed(0));
  drawHead(sheet, places);
  rows.forEach((row, index) => {
    if (!sheet.fits(needed(index))) {
      sheet.room(Infinity);
      drawHead(sheet, places);
    }
    drawRow(sheet, places, row, heights[index] ?? 0);
  });
}
