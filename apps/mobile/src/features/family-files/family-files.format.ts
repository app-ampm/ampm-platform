import {
  countWord,
  documentTypeLabel,
  formatNearDay,
  listInWords,
  WEDDING_FILE_SHELVES,
  weddingFileShelf,
  type ClientFamilyMember,
  type FamilyFile,
  type WeddingFileShelf,
} from "@ampm/core";

import { kindAndSize } from "@/features/files/file-look";
import { priceText } from "@/features/own-weddings/family-payment.format";

/* The words of a wedding's files, as its own family reads them (Portal-Files, App-Documents, D-339). No fetching. */

/** Which of them to look at: all, or those of one shelf. */
export type FamilyFilesView = "all" | WeddingFileShelf;

const VIEW_LABEL: Readonly<Record<FamilyFilesView, string>> = {
  all: "All",
  contracts: "Contracts",
  invoices: "Invoices",
  offers: "Prices",
  plans: "Plans",
  others: "Other files",
};

export const familyFilesIn = (
  view: FamilyFilesView,
  files: readonly FamilyFile[],
): readonly FamilyFile[] =>
  view === "all" ? files : files.filter((file) => weddingFileShelf(file) === view);

export interface FamilyFilesChip {
  readonly view: FamilyFilesView;
  readonly label: string;
  readonly count: number;
}

/** The chips over them: all, and each shelf once there is more than one to choose between. */
export function familyFilesChips(files: readonly FamilyFile[]): FamilyFilesChip[] {
  const shelves = WEDDING_FILE_SHELVES.map((view) => ({
    view,
    label: VIEW_LABEL[view],
    count: familyFilesIn(view, files).length,
  })).filter(({ count }) => count > 0);
  if (shelves.length < 2) return [];
  return [{ view: "all", label: VIEW_LABEL.all, count: files.length }, ...shelves];
}

const whatItIs = ({ source, type }: FamilyFile): string =>
  source === "vendor_proposal" ? "Price" : documentTypeLabel(type);

/**
 * Under a file's name: what an invoice asks for; of any other, what it is, who of them sent it, and the file itself.
 *
 * @example
 * familyFileLine(invoice, now); // "₹12,50,000, due 15 December"
 * familyFileLine(guests, now); // "Guest list from Rhea. Excel, 24 KB"
 */
export function familyFileLine(file: FamilyFile, now: Date): string {
  const { asks, addedBy } = file;
  if (asks) {
    const until = asks.isPaid ? "paid" : `due ${formatNearDay(asks.dueDate, now)}`;
    return `${priceText(asks.amount)}, ${until}`;
  }
  return `${whatItIs(file)}${addedBy ? ` from ${addedBy}` : ""}. ${kindAndSize(file)}`;
}

/**
 * Who can open them, under the page's title: everyone who signs in for the wedding, and AMPM.
 *
 * @example
 * whoOpens(family); // "Only you, Kabir and AMPM can open these."
 */
export function whoOpens(family: readonly ClientFamilyMember[]): string {
  const others = family
    .filter(({ represents, isYou }) => represents !== null && !isYou)
    .map(({ name }) => name);
  return `Only ${listInWords(["you", ...others, "AMPM"])} can open these.`;
}

/** What the programme's first row is called: "All four functions", "Both functions"; a lone one's is the whole of it. */
export function wholeProgramme(functions: number): string {
  if (functions === 1) return "The whole programme";
  return functions === 2 ? "Both functions" : `All ${countWord(functions)} functions`;
}
