import { PdfSheet } from "../../../pdf/pdf-sheet.js";
import type { StatementContent } from "./statement-content.js";

const KIND = "Budget statement";

/**
 * The statement as a PDF. The same content made for the same day is the same file to the byte.
 *
 * @example
 * const bytes = await renderStatement(statementContent(of, now), indiaDate(now));
 */
export function renderStatement(content: StatementContent, madeOn: Date): Promise<Buffer> {
  const { title, about, figures, lines, milestones, received, foot } = content;
  const sheet = new PdfSheet({ title: `${KIND}, ${title}`, madeOn, foot });
  sheet.masthead(KIND);
  sheet.title(title);
  sheet.note(about);
  sheet.figures(figures);
  sheet.heading("Your budget");
  if (lines) sheet.table(lines);
  else sheet.note("AMPM hasn’t shared any of it with you yet.");
  sheet.heading("What you pay AMPM");
  if (milestones) sheet.table(milestones);
  else sheet.note("AMPM hasn’t asked for anything yet.");
  if (received) {
    sheet.heading("What you’ve paid");
    sheet.table(received);
  }
  return sheet.finish();
}
