import {
  CONTENT_KINDS,
  contentKind,
  contentKindOfMimeType,
  type ContentKind,
} from "./content-kinds";

/*
 * How a kind of file and its size read to people, and how a picker narrows to and guesses kinds before
 * anything is sent (D-187 §2, D-197): shared by the staff app's documents library and the hotel form's
 * upload fields. A guess only lets a page refuse a file early: the API decides a file's kind by its bytes.
 */

const KIB = 1024;
const MIB = 1024 * 1024;

/**
 * How a kind reads: by the program that makes it, not every variant of it.
 *
 * @example
 * CONTENT_KIND_FAMILY.ppsx; // "PowerPoint"
 */
export const CONTENT_KIND_FAMILY: Readonly<Record<ContentKind, string>> = {
  pdf: "PDF",
  jpeg: "JPEG",
  png: "PNG",
  webp: "WebP",
  gif: "GIF",
  mp4: "MP4",
  pptx: "PowerPoint",
  ppsx: "PowerPoint",
  potx: "PowerPoint",
  ppt: "PowerPoint",
  xlsx: "Excel",
  xltx: "Excel",
  xls: "Excel",
  ics: "Calendar",
};

/** Extensions a kind's files also carry beyond the one a download is named with. */
const OTHER_EXTENSIONS: Readonly<Partial<Record<ContentKind, readonly string[]>>> = {
  jpeg: ["jpeg"],
};

/**
 * The extensions a kind's files carry, the download's first.
 *
 * @example
 * contentKindExtensions("jpeg"); // ["jpg", "jpeg"]
 */
export function contentKindExtensions(kind: ContentKind): readonly string[] {
  return [CONTENT_KINDS[kind].extension, ...(OTHER_EXTENSIONS[kind] ?? [])];
}

/**
 * A list as a sentence says it.
 *
 * @example
 * spokenList(["PDF", "JPEG", "PNG"]); // "PDF, JPEG or PNG"
 */
export function spokenList(items: readonly string[]): string {
  const last = items[items.length - 1] ?? "";
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} or ${last}` : last;
}

/**
 * The families of some kinds, each named once, in the order given.
 *
 * @example
 * contentKindFamilies(["pdf", "pptx", "ppsx"]); // ["PDF", "PowerPoint"]
 */
export function contentKindFamilies(kinds: readonly ContentKind[]): string[] {
  const families: string[] = [];
  for (const kind of kinds) {
    if (!families.includes(CONTENT_KIND_FAMILY[kind])) families.push(CONTENT_KIND_FAMILY[kind]);
  }
  return families;
}

/**
 * A file picker's filter for some kinds: each kind's media type and extensions, so the dialog offers an
 * Office file by its extension where a browser does not know its media type.
 *
 * @example
 * contentKindAccept(["pdf", "jpeg"]); // "application/pdf,.pdf,image/jpeg,.jpg,.jpeg"
 */
export function contentKindAccept(kinds: readonly ContentKind[]): string {
  return kinds
    .flatMap((kind) => [
      CONTENT_KINDS[kind].mimeType,
      ...contentKindExtensions(kind).map((extension) => `.${extension}`),
    ])
    .join(",");
}

/**
 * The kind a chosen file appears to be, by its media type or else its extension; null when neither says.
 *
 * @example
 * chosenFileKind({ name: "menu.XLSX", mimeType: "" }); // "xlsx"
 */
export function chosenFileKind(file: {
  readonly name: string;
  readonly mimeType: string;
}): ContentKind | null {
  const byType = contentKindOfMimeType(file.mimeType);
  if (byType) return byType;
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase();
  if (!extension) return null;
  return (
    contentKind.options.find((kind) => contentKindExtensions(kind).includes(extension)) ?? null
  );
}

/**
 * A file's size as people read it.
 *
 * @example
 * fileSizeText(2_516_582); // "2.4 MB"
 * fileSizeText(839_680); // "820 KB"
 */
export function fileSizeText(bytes: number): string {
  if (bytes >= MIB) return `${Math.round((bytes / MIB) * 10) / 10} MB`;
  if (bytes >= KIB) return `${Math.round(bytes / KIB)} KB`;
  return bytes === 1 ? "1 byte" : `${bytes} bytes`;
}

/**
 * A cap as limits are written (every cap is a whole number of mebibytes).
 *
 * @example
 * capSizeText(25 * 1024 * 1024); // "25 MB"
 */
export function capSizeText(bytes: number): string {
  return `${Math.round(bytes / MIB)} MB`;
}
