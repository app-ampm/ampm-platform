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
  /** Under the first cell, smaller. */
  readonly detail?: string | undefined;
  /** `group` heads the rows after it; `total` closes the table. */
  readonly kind?: "group" | "total";
}

export interface PdfTable {
  readonly columns: readonly PdfColumn[];
  readonly rows: readonly PdfRow[];
}

const PAD = 7;
const GAP = 10;
const DETAIL: PdfText = { size: 9, color: printColors.muted };
const HEAD: PdfText = { size: 9, color: printColors.muted };

/** Where each column starts and how wide its text may be. */
function placed(sheet: PdfSheet, columns: readonly PdfColumn[]) {
  const shares = columns.reduce((sum, { share }) => sum + share, 0);
  let x = sheet.left;
  return columns.map((column, index) => {
    const width = (sheet.width * column.share) / shares;
    const place = { ...column, x, inner: width - (index === columns.length - 1 ? 0 : GAP) };
    x += width;
    return place;
  });
}
type Place = ReturnType<typeof placed>[number];

const lookOf = ({ kind }: PdfRow): PdfText => ({ font: kind ? "bold" : "body" });

function heightOf(sheet: PdfSheet, places: readonly Place[], row: PdfRow): number {
  const cells = places.map(({ inner }, index) =>
    sheet.heightOf(row.cells[index] ?? "", inner, lookOf(row)),
  );
  const detail = row.detail ? sheet.heightOf(row.detail, places[0]?.inner ?? 0, DETAIL) : 0;
  return Math.max((cells[0] ?? 0) + detail, ...cells) + 2 * PAD;
}

function drawHead(sheet: PdfSheet, places: readonly Place[]): void {
  for (const { header, x, inner, align } of places) {
    sheet.text(header, x, { ...HEAD, width: inner, ...(align ? { align } : {}) });
  }
  sheet.y += 18;
  sheet.rule();
}

function drawRow(sheet: PdfSheet, places: readonly Place[], row: PdfRow, height: number): void {
  if (row.kind === "group") sheet.band(height);
  if (row.kind === "total") sheet.rule(printColors.ink);
  places.forEach(({ x, inner, align }, index) => {
    const look = { ...lookOf(row), width: inner, ...(align ? { align } : {}) };
    sheet.text(row.cells[index] ?? "", x, look, PAD);
  });
  if (row.detail) {
    const width = places[0]?.inner ?? 0;
    const under = PAD + sheet.heightOf(row.cells[0] ?? "", width, lookOf(row));
    sheet.text(row.detail, sheet.left, { ...DETAIL, width }, under);
  }
  sheet.y += height;
  if (row.kind !== "total") sheet.rule();
}

/**
 * A table that may run over several pages: its head stands on each of them, no row is cut in two, and the row that
 * heads a group stays with the first one under it.
 */
export function drawTable(sheet: PdfSheet, { columns, rows }: PdfTable): void {
  const places = placed(sheet, columns);
  const heights = rows.map((row) => heightOf(sheet, places, row));
  drawHead(sheet, places);
  rows.forEach((row, index) => {
    const height = heights[index] ?? 0;
    const withNext = row.kind === "group" ? (heights[index + 1] ?? 0) : 0;
    if (!sheet.fits(height + withNext)) {
      sheet.room(Infinity);
      drawHead(sheet, places);
    }
    drawRow(sheet, places, row, height);
  });
}
