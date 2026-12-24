import { capitalised, type Money, type ReportedWedding } from "@ampm/core";
import type { VisibilityClass } from "@ampm/policy";

/*
 * What the files of the reports are written in (D-342): rupees as plain numbers a spreadsheet adds up, days as
 * "2027-04-21", and the words of a status as they are kept. People sort and filter these files by them, so they stay as
 * they are when a screen's words change.
 */

/** One column of a report's file, and the class of what it holds: whoever may not take that class has no such column. */
export interface ReportColumn<Row> {
  readonly header: string;
  readonly visibility: VisibilityClass;
  readonly text: (row: Row) => string;
}

/** A column that says what a client may read too. */
export const open = <Row>(header: string, text: (row: Row) => string): ReportColumn<Row> => ({
  header,
  visibility: "CLIENT",
  text,
});

/** A column of AMPM's own work, which no client is shown. */
export const internal = <Row>(header: string, text: (row: Row) => string): ReportColumn<Row> => ({
  header,
  visibility: "INTERNAL",
  text,
});

/** A column of what AMPM pays or keeps: Finance's and the Super Admin's alone. */
export const finance = <Row>(header: string, text: (row: Row) => string): ReportColumn<Row> => ({
  header,
  visibility: "RESTRICTED-FINANCE",
  text,
});

/** "125000.00", with no sign or comma of its own. */
export const rupees = (amount: Money): string => (amount.minor / 100).toFixed(2);

/** "Pre production" for `pre_production`. */
export const inWords = (code: string): string => capitalised(code.replaceAll("_", " "));

export const yesOrNo = (is: boolean): string => (is ? "Yes" : "No");

/** The columns that name a wedding, first in the file of every report whose rows are weddings. */
export const weddingColumns = <
  Row extends { readonly wedding: ReportedWedding },
>(): readonly ReportColumn<Row>[] => [
  open("Code", ({ wedding }) => wedding.code),
  open("Wedding", ({ wedding }) => wedding.name),
  open("Client", ({ wedding }) => wedding.client),
  open("From", ({ wedding }) => wedding.dateFrom),
  open("To", ({ wedding }) => wedding.dateTo),
  open("Dates settled", ({ wedding }) => yesOrNo(!wedding.datesTentative)),
  open("Status", ({ wedding }) => inWords(wedding.status)),
];
