import {
  capSizeText,
  chosenFileKind,
  CONTENT_KIND_FAMILY,
  contentKind,
  contentKindAccept,
  contentKindFamilies,
  contentKindOfMimeType,
  DOCUMENT_TYPE_RULES,
  documentTypeKinds,
  documentTypeLabel,
  documentTypeMaxBytes,
  fileSizeText,
  formatDay,
  HOTEL_DOCUMENT_TYPES,
  HOTEL_DOCUMENTS_MAX,
  spokenList,
  type ContentKind,
  type DocumentType,
  type HotelDocumentType,
  type HotelDocumentVersionView,
  type HotelDocumentView,
} from "@ampm/core";
import type { PickedFile } from "@ampm/ui";

/*
 * The words and rules of the staff hotel record's Files tab (D-187 §6): the groups by type, each
 * version's line, what a type takes and the picker's filter (both read from the core rules the API
 * checks, D-187 §3), the kind and size checks before an upload, and the draft F&B card a menu starts.
 * Pure; tested beside it.
 */

/** Each group's heading, plural; lower-cased, it is what a size limit is "for". */
const GROUP_HEADING: Readonly<Record<HotelDocumentType, string>> = {
  fact_sheet: "Fact sheets",
  menu: "Food menus",
  beverage_menu: "Beverage menus",
  floor_plan: "Floor plans",
  other: "Other files",
};

export interface DocumentGroup {
  readonly type: HotelDocumentType;
  readonly heading: string;
  readonly documents: readonly HotelDocumentView[];
}

/**
 * The documents by type, in the library's order (fact sheet, food menu, beverage menu, floor plan,
 * other), keeping the API's newest-first order inside each; a type without documents has no group.
 */
export function documentGroups(documents: readonly HotelDocumentView[]): DocumentGroup[] {
  return HOTEL_DOCUMENT_TYPES.map((type) => ({
    type,
    heading: GROUP_HEADING[type],
    documents: documents.filter((document) => document.documentType === type),
  })).filter((group) => group.documents.length > 0);
}

/** "PDF", "PowerPoint", "Excel": a stored version's kind, from the type its bytes were found to be. */
export function documentKindLabel(mimeType: string): string {
  const kind = contentKindOfMimeType(mimeType);
  return kind ? CONTENT_KIND_FAMILY[kind] : "File";
}

/**
 * Whether a version opens in the browser: a PDF or an image, which the link serves inline; an Office
 * file is served as a download (D-187 §5), so its action says Download.
 */
export function opensInBrowser(mimeType: string): boolean {
  const kind = contentKindOfMimeType(mimeType);
  return kind === "pdf" || kind === "jpeg" || kind === "png";
}

/** "2.4 MB", "820 KB", "512 bytes" (core's `fileSizeText`). */
export const documentSizeText = fileSizeText;

/** "PDF, 1.2 MB, added 3 Oct 2026": a version's format, size and the day it was uploaded. */
export function versionFacts(version: HotelDocumentVersionView): string {
  return [
    documentKindLabel(version.mimeType),
    documentSizeText(version.sizeBytes),
    `added ${formatDay(version.createdAt)}`,
  ].join(", ");
}

/**
 * The line under a file's title: its version once there is more than one, then its facts.
 *
 * @example
 * documentMeta(menu); // "Version 2, PDF, 2.4 MB, added 12 Nov 2026"
 */
export function documentMeta(document: HotelDocumentView): string {
  const facts = versionFacts(document);
  return document.versions.length > 0 ? `Version ${document.versionNumber}, ${facts}` : facts;
}

/** The kinds a type takes grouped by their cap, in `contentKind` order, each family named once. */
function capGroups(type: DocumentType): { readonly cap: number; readonly families: string[] }[] {
  const byCap = new Map<number, string[]>();
  for (const kind of documentTypeKinds(type)) {
    const cap = DOCUMENT_TYPE_RULES[type][kind];
    if (cap === undefined) continue;
    const families = byCap.get(cap) ?? [];
    if (!families.includes(CONTENT_KIND_FAMILY[kind])) families.push(CONTENT_KIND_FAMILY[kind]);
    byCap.set(cap, families);
  }
  return [...byCap].map(([cap, families]) => ({ cap, families }));
}

/** "PDF or PowerPoint": the families a type takes, each named once, in `contentKind` order. */
function typeFamilies(type: HotelDocumentType): string {
  return spokenList(contentKindFamilies(documentTypeKinds(type)));
}

/**
 * What a type takes, as the API checks it: "PDF, JPEG or PNG up to 20 MB, or Excel up to 10 MB".
 *
 * @example
 * documentTypeTakes("fact_sheet"); // "PDF up to 20 MB, or PowerPoint up to 25 MB"
 */
export function documentTypeTakes(type: DocumentType): string {
  return capGroups(type)
    .map(({ cap, families }) => `${spokenList(families)} up to ${capSizeText(cap)}`)
    .join(", or ");
}

/** Every kind the library takes, for a picker opened before a type is chosen. */
const LIBRARY_KINDS: readonly ContentKind[] = contentKind.options.filter((kind) =>
  HOTEL_DOCUMENT_TYPES.some((type) => DOCUMENT_TYPE_RULES[type][kind] !== undefined),
);

/**
 * The file picker's filter for a type: each kind's media type and extensions, so the dialog offers an
 * Office file by its extension where a browser does not know its media type. Before a type is chosen,
 * every kind the library takes. It only narrows the dialog: the server types the bytes by content.
 *
 * @example
 * documentAccept("floor_plan"); // "application/pdf,.pdf,image/jpeg,.jpg,.jpeg,image/png,.png"
 */
export function documentAccept(type: DocumentType | null): string {
  return contentKindAccept(type ? documentTypeKinds(type) : LIBRARY_KINDS);
}

/** The kind a picked file appears to be, by its media type or else its extension; null when neither says. */
export function pickedFileKind(file: Pick<PickedFile, "name" | "mimeType">): ContentKind | null {
  return chosenFileKind(file);
}

/**
 * Why a picked file cannot be uploaded as a type, or undefined when it can: a kind the type does not
 * take ("Floor plans take PDF, JPEG or PNG"), else a file over its kind's cap for the type (a food
 * menu's workbook, 10 MB), or over the largest file the type takes when its kind is unknown. Checked
 * before anything is sent; the server checks again after typing the bytes.
 *
 * @example
 * documentFileError("menu", picked); // "This Excel file is over the 10 MB limit for food menus"
 */
export function documentFileError(
  type: HotelDocumentType,
  file: Pick<PickedFile, "name" | "mimeType" | "sizeBytes">,
): string | undefined {
  const kind = pickedFileKind(file);
  const kindCap = kind ? DOCUMENT_TYPE_RULES[type][kind] : undefined;
  if (kind && kindCap === undefined) return `${GROUP_HEADING[type]} take ${typeFamilies(type)}`;
  const cap = kindCap ?? documentTypeMaxBytes(type);
  if (file.sizeBytes <= cap) return undefined;
  const subject = kind ? `This ${CONTENT_KIND_FAMILY[kind]} file` : "This file";
  return `${subject} is over the ${capSizeText(cap)} limit for ${GROUP_HEADING[type].toLowerCase()}`;
}

/** Whether a type is a menu a draft F&B rate card can start from: the food and the beverage menu. */
export function isMenuType(type: HotelDocumentType): boolean {
  return type === "menu" || type === "beverage_menu";
}

/**
 * The new rate card a menu starts (D-187 §6): named after the menu, and its restricted `source` naming
 * the document and the version its prices are copied from. No rate-card column is added for it.
 *
 * @example
 * fbCardPrefill(menu); // { name: "Food and drink, Banquet menu", source: "Food menu v2 (document <id>)" }
 */
export function fbCardPrefill(document: HotelDocumentView): {
  readonly name: string;
  readonly source: string;
} {
  const label = documentTypeLabel(document.documentType);
  return {
    name: `Food and drink, ${document.title}`,
    source: `${label} v${document.versionNumber} (document ${document.id})`,
  };
}

/** The delete confirm's warning: every version of the document goes with it. */
export function deleteDocumentWarning(document: HotelDocumentView): string {
  const count = document.versions.length + 1;
  const versions = count === 1 ? "its only version" : `all ${count} of its versions`;
  const them = count === 1 ? "it" : "them";
  return `This deletes ${document.title} from the hotel with ${versions}. Nobody can open ${them} afterwards.`;
}

/** The toast once a file is filed: a new document, or the version a replacement became. */
export function uploadedMessage(document: HotelDocumentView, replaced: boolean): string {
  return replaced
    ? `${document.title} is now version ${document.versionNumber}`
    : `${document.title} uploaded`;
}

/** The toast when an upload is refused after its sheet has closed: which file was not filed. */
export function notUploadedMessage(fileName: string): string {
  return `${fileName} was not uploaded`;
}

/** "4 of 100 files": how close the hotel is to the library's cap. */
export function documentCount(count: number): string {
  return `${count} of ${HOTEL_DOCUMENTS_MAX} files`;
}
