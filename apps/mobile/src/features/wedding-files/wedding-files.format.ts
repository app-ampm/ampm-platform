import {
  capitalised,
  documentTypeLabel,
  formatShortDay,
  WEDDING_FILE_SHELVES,
  weddingFileShelf,
  type WeddingFile,
  type WeddingFileShelf,
  type WeddingFileSource,
  type WeddingFileVersion,
} from "@ampm/core";

import { kindAndSize } from "@/features/files/file-look";

/* The words of a wedding's files, as its team reads them (AFilesTeam, D-339). No fetching. */

/** Which of them to look at: all, those the family sees or doesn't, or those of one shelf. */
export type FilesView = "all" | "family" | "team" | WeddingFileShelf;

const VIEW_LABEL: Readonly<Record<FilesView, string>> = {
  all: "All",
  family: "Family sees",
  team: "Team only",
  contracts: "Contracts",
  invoices: "Invoices",
  offers: "Prices",
  plans: "Plans",
  others: "Other files",
};

const isIn = (view: FilesView, file: WeddingFile): boolean => {
  if (view === "all") return true;
  if (view === "family") return file.familyVersion !== null;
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
 * The chips over the list: all of them, what the family sees and what only the team does, and each shelf that has
 * something on it.
 *
 * @example
 * filesChips(files).map(({ label }) => label); // ["All", "Family sees", "Team only", "Contracts"]
 */
export function filesChips(files: readonly WeddingFile[]): FilesChip[] {
  const views: readonly FilesView[] = ["all", "family", "team", ...WEDDING_FILE_SHELVES];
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

const versionWords = ({ versionNumber }: Pick<WeddingFile, "versionNumber">): string | null =>
  versionNumber > 1 ? `version ${versionNumber}` : null;

/**
 * A file read out: what it is, whom it is about, its version, and the file itself.
 *
 * @example
 * fileLine(contract); // "Contract, Raj Niwas Palace. PDF, 2.4 MB"
 */
export function fileLine(file: WeddingFile): string {
  const what = [whatItIs(file), file.about, versionWords(file)].filter(Boolean).join(", ");
  return `${what}. ${kindAndSize(file)}`;
}

/** "2 Nov, Meera". */
export const addedLine = (
  { addedAt, addedBy }: Pick<WeddingFileVersion, "addedAt" | "addedBy">,
  now: Date,
): string => [formatShortDay(addedAt, now), addedBy].filter(Boolean).join(", ");

/**
 * Under a file's name in the table: whom it is about, its version, and when it was added and by whom.
 *
 * @example
 * aboutLine(contract, now); // "Raj Niwas Palace. 2 Nov, Meera Rao"
 */
export function aboutLine(file: WeddingFile, now: Date): string {
  const about = capitalised([file.about, versionWords(file)].filter(Boolean).join(", "));
  return [about, addedLine(file, now)].filter(Boolean).join(". ");
}

export interface WhoSees {
  readonly label: string;
  /** Only the team opens it. */
  readonly isOurs: boolean;
  /** The family still has a copy that has been replaced, and doesn't know. */
  readonly isOlder: boolean;
}

/** Who sees a file: an older copy the family still has is said, since they don't see the newest. */
export function whoSees({
  familyVersion,
  versionNumber,
}: Pick<WeddingFile, "familyVersion" | "versionNumber">): WhoSees {
  if (familyVersion === null) return { label: "Team only", isOurs: true, isOlder: false };
  const isOlder = familyVersion !== versionNumber;
  return {
    label: isOlder ? `Family has version ${familyVersion}` : "The family",
    isOurs: false,
    isOlder,
  };
}

/** A row read out as one phrase. */
export const fileSpoken = (file: WeddingFile, now: Date): string =>
  [
    file.title,
    fileLine(file),
    `added ${addedLine(file, now)}`,
    `who sees it: ${whoSees(file).label.toLowerCase()}`,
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
