import {
  documentTypeLabel,
  formatShortDay,
  WEDDING_FILE_SHELVES,
  weddingFileShelf,
  type WeddingFile,
  type WeddingFileShelf,
  type WeddingFileSource,
  type WeddingFileVersion,
} from "@ampm/core";
import type { IconName, StatusChipProps } from "@ampm/ui";

import { fileIcon, kindAndSize } from "@/features/files/file-look";

/* The words of a wedding's files, as its team reads them (Admin-Files, D-339). No fetching. */

/** Which of them to look at: all, those of one shelf, or those the family doesn't see. */
export type FilesView = "all" | WeddingFileShelf | "team";

const VIEW_LABEL: Readonly<Record<FilesView, string>> = {
  all: "Everything",
  contracts: "Contracts",
  invoices: "Invoices",
  offers: "Prices",
  plans: "Plans",
  others: "Other files",
  team: "Only for the team",
};

const isIn = (view: FilesView, file: WeddingFile): boolean => {
  if (view === "all") return true;
  if (view === "team") return file.familyVersion === null;
  return weddingFileShelf(file) === view;
};

export const filesIn = (view: FilesView, files: readonly WeddingFile[]): readonly WeddingFile[] =>
  files.filter((file) => isIn(view, file));

export interface FilesChip {
  readonly view: FilesView;
  readonly label: string;
  readonly count: number;
}

/**
 * The chips over the list: everything, each shelf that has something on it, and what only the team sees.
 *
 * @example
 * filesChips(files).map(({ label }) => label); // ["Everything", "Contracts", "Only for the team"]
 */
export function filesChips(files: readonly WeddingFile[]): FilesChip[] {
  const views: readonly FilesView[] = ["all", ...WEDDING_FILE_SHELVES, "team"];
  return views
    .map((view) => ({ view, label: VIEW_LABEL[view], count: filesIn(view, files).length }))
    .filter(({ view, count }) => view === "all" || count > 0);
}

const SOURCE_LABEL: Readonly<Record<Exclude<WeddingFileSource, "wedding">, string>> = {
  contract: "Contract",
  invoice: "Invoice",
  bill: "Bill to AMPM",
  vendor_proposal: "Price for the family",
  vendor_quote: "What a vendor asks AMPM",
};

/** What a file is: by the record it hangs on, or by its own kind. */
export const whatItIs = ({ source, type }: Pick<WeddingFile, "source" | "type">): string =>
  source === "wedding" ? documentTypeLabel(type) : SOURCE_LABEL[source];

/**
 * Under a file's name: what it is, whom it is about, and the file itself.
 *
 * @example
 * fileLine(contract); // "Contract, Raj Niwas Palace. PDF, 2.4 MB"
 */
export function fileLine(file: WeddingFile): string {
  const what = [whatItIs(file), file.about].filter(Boolean).join(", ");
  const version = file.versionNumber > 1 ? `, version ${file.versionNumber}` : "";
  return `${what}${version}. ${kindAndSize(file)}`;
}

/** "2 Nov, Meera". */
export const addedLine = (
  { addedAt, addedBy }: Pick<WeddingFileVersion, "addedAt" | "addedBy">,
  now: Date,
): string => [formatShortDay(addedAt, now), addedBy].filter(Boolean).join(", ");

/** Who can open a file, as a chip: an older copy the family still has is said, since they don't see the newest. */
export function whoChip({
  familyVersion,
  versionNumber,
}: WeddingFile): Pick<StatusChipProps, "label" | "tone" | "icon"> {
  if (familyVersion === null) return { label: "Only the team", tone: "info", icon: "eye-off" };
  if (familyVersion === versionNumber)
    return { label: "The family", tone: "success", icon: "users" };
  return { label: `Family has version ${familyVersion}`, tone: "warning", icon: "users" };
}

/** The drawing beside its name: a closed eye on what the family doesn't see (Admin-Files). */
export const teamFileIcon = (file: WeddingFile): IconName =>
  file.familyVersion === null ? "eye-off" : fileIcon(file);

/** A row read out as one phrase. */
export const fileSpoken = (file: WeddingFile, now: Date): string =>
  [
    file.title,
    fileLine(file),
    `added ${addedLine(file, now)}`,
    `who can open it: ${whoChip(file).label.toLowerCase()}`,
  ].join(", ");

/** Said in a file's own sheet, of who can open it and why it says so. */
export function whoWords({ byFamily, familyVersion, versionNumber }: WeddingFile): string {
  if (byFamily) return "The family sent this, so they and the team open it.";
  if (familyVersion === null)
    return "Only the team opens this. The family doesn’t know it is here.";
  if (familyVersion === versionNumber) return "The family and the team open this.";
  return `The family opens version ${familyVersion}. They don’t know there is a newer one until you share it.`;
}

/** Under the fields of a file on its way here. */
export const TEAM_ONLY = "Only the team opens it until somebody shares it with the family.";
