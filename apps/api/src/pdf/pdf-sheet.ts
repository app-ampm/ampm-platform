import { printColors } from "@ampm/tokens/print";
import PDFDocument from "pdfkit";

import { fontFor, PDF_FONTS, type PdfFont } from "./pdf-fonts.js";
import { drawTable, type PdfTable } from "./pdf-table.js";

/** A4, in points, with the same margin all round; the foot keeps a line for the page's number. */
const PAGE_EDGE = 48;
const FOOT = 30;
const SIZE = { small: 8.5, body: 10, lead: 11, heading: 18, figure: 21, title: 33 } as const;
/** What a heading needs under it to stay on its page: itself, a table's head and a row. */
const WITH_HEADING = 96;

/** How a piece of text is set. */
export interface PdfText {
  readonly font?: PdfFont;
  readonly size?: number;
  readonly color?: string;
  readonly width?: number;
  readonly align?: "left" | "right";
}

export interface PdfSheetOptions {
  /** What the file is, for its reader's title bar and for a screen reader. */
  readonly title: string;
  /** The day it speaks of. The file says it was made on it, so the same content twice is the same file. */
  readonly madeOn: Date;
  /** Beside the number of every page. */
  readonly foot: string;
}

/** One figure of a row of them. */
export interface PdfFigure {
  readonly label: string;
  readonly value: string;
}

/**
 * A document AMPM prints: headings, figures, tables that run over several pages, and a foot with the page's number,
 * in the brand's faces on white paper (D-326). It lays things out from top to bottom and knows nothing of what
 * they say; the caller brings words that are ready to print. The only user of PDFKit.
 *
 * @example
 * const sheet = new PdfSheet({ title: "Budget statement", madeOn, foot: "AMPM-UDR-0217" });
 * sheet.masthead("Budget statement");
 * sheet.table({ columns, rows });
 * const bytes = await sheet.finish();
 */
export class PdfSheet {
  private readonly doc: PDFKit.PDFDocument;
  private readonly bytes: Promise<Buffer>;
  private readonly foot: string;
  /** Where the next thing goes, from the top of the page. */
  y = PAGE_EDGE;

  constructor({ title, madeOn, foot }: PdfSheetOptions) {
    this.foot = foot;
    this.doc = new PDFDocument({
      size: "A4",
      margin: PAGE_EDGE,
      bufferPages: true,
      displayTitle: true,
      lang: "en-IN",
      font: "",
      info: {
        Title: title,
        Author: "AMPM",
        Creator: "AMPM",
        Producer: "AMPM",
        CreationDate: madeOn,
      },
    });
    for (const [name, file] of PDF_FONTS) this.doc.registerFont(name, file);
    this.bytes = collect(this.doc);
  }

  get left(): number {
    return PAGE_EDGE;
  }

  get width(): number {
    return this.doc.page.width - 2 * PAGE_EDGE;
  }

  /** The wordmark, what this document is, and a line under both. */
  masthead(kind: string): void {
    this.text("AMPM", this.left, { font: "display", size: SIZE.figure, color: printColors.accent });
    const beside = { color: printColors.muted, width: this.width, align: "right" } as const;
    this.text(kind, this.left, beside, 7);
    this.y += 28;
    this.rule(printColors.accent);
    this.y += 22;
  }

  title(words: string): void {
    this.paragraph(words, { font: "display", size: SIZE.title });
    this.y += 4;
  }

  /** Some lines of plain text, and the space after them. */
  paragraph(words: string, look: PdfText = {}): void {
    const height = this.heightOf(words, this.width, look);
    this.room(height);
    this.text(words, this.left, { ...look, width: this.width });
    this.y += height + 4;
  }

  note(words: string): void {
    this.paragraph(words, { color: printColors.muted });
  }

  heading(words: string): void {
    this.room(WITH_HEADING);
    this.y += 18;
    this.paragraph(words, { font: "display", size: SIZE.heading });
    this.y += 4;
  }

  /** A few figures side by side, each under what it is. */
  figures(figures: readonly PdfFigure[]): void {
    const width = this.width / Math.max(figures.length, 1);
    this.y += 14;
    this.room(52);
    figures.forEach(({ label, value }, index) => {
      const x = this.left + index * width;
      this.text(label, x, { color: printColors.muted, width });
      this.text(value, x, { font: "display", size: SIZE.figure, width }, 15);
    });
    this.y += 44;
  }

  table(table: PdfTable): void {
    drawTable(this, table);
  }

  /** How tall this text stands in this width. */
  heightOf(
    words: string,
    width: number,
    { font = "body", size = SIZE.body }: PdfText = {},
  ): number {
    this.doc.font(fontFor(words, font), size);
    return this.doc.heightOfString(words, { width });
  }

  /** Text at this height of the page, or a little under it. It never moves the sheet on by itself. */
  text(words: string, x: number, look: PdfText = {}, under = 0): void {
    const { font = "body", size = SIZE.body, color = printColors.ink, width, align } = look;
    this.doc.font(fontFor(words, font), size).fillColor(color);
    // Figures of one height and one width, so that a column of amounts lines up.
    this.doc.text(words, x, this.y + under, {
      features: ["lnum", "tnum", "kern", "liga"],
      ...(width === undefined ? { lineBreak: false } : { width }),
      ...(align ? { align } : {}),
    });
  }

  /** A hairline across the page. */
  rule(color: string = printColors.line): void {
    const { left, width, y } = this;
    this.doc
      .moveTo(left, y)
      .lineTo(left + width, y)
      .lineWidth(0.75)
      .strokeColor(color)
      .stroke();
  }

  /** A faint band across the page, for the row that is about to be written. */
  band(height: number): void {
    this.doc.rect(this.left, this.y, this.width, height).fill(printColors.shade);
  }

  /** Whether this much still fits on the page. */
  fits(height: number): boolean {
    return this.y + height <= this.doc.page.height - PAGE_EDGE - FOOT;
  }

  /** Goes on to a new page unless this much still fits. */
  room(height: number): void {
    if (this.fits(height)) return;
    this.doc.addPage();
    this.y = PAGE_EDGE;
  }

  /** Numbers the pages and answers with the file. */
  async finish(): Promise<Buffer> {
    const { count } = this.doc.bufferedPageRange();
    for (let page = 0; page < count; page += 1) {
      this.doc.switchToPage(page);
      // The foot is under the margin, where PDFKit would start a new page.
      this.doc.page.margins.bottom = 0;
      this.y = this.doc.page.height - PAGE_EDGE;
      const look = { size: SIZE.small, color: printColors.muted, width: this.width } as const;
      this.text(this.foot, this.left, look);
      this.text(`Page ${page + 1} of ${count}`, this.left, { ...look, align: "right" });
    }
    this.doc.end();
    return this.bytes;
  }
}

/** Everything the document writes, once it ends. */
function collect(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
}
