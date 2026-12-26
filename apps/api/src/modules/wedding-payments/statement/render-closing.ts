import { PdfSheet } from "../../../pdf/pdf-sheet.js";
import type { ClosingContent } from "./closing-content.js";

const KIND = "Closing statement";

/**
 * The closing statement as a PDF. The same content made for the same day is the same file to the byte.
 *
 * @example
 * const bytes = await renderClosing(closingContent(of, now), indiaDate(now));
 */
export function renderClosing(content: ClosingContent, madeOn: Date): Promise<Buffer> {
  const { title, about, figures, milestones, received, foot } = content;
  const sheet = new PdfSheet({ title: `${KIND}, ${title}`, madeOn, foot });
  sheet.masthead(KIND);
  sheet.title(title);
  sheet.note(about);
  sheet.figures(figures);
  sheet.heading("What AMPM asked for");
  if (milestones) sheet.table(milestones);
  else sheet.note("AMPM asked for nothing.");
  if (received) {
    sheet.heading("What you’ve paid");
    sheet.table(received);
  }
  return sheet.finish();
}
