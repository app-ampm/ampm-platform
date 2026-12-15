import {
  CONTENT_KIND_FAMILY,
  fileSizeText,
  formatDay,
  HOTEL_FORM_FILE_COPY,
  HOTEL_FORM_FILE_SLOT_NAMES,
  HOTEL_FORM_FILE_SLOTS,
  type HotelFormFileSlot,
  type HotelFormRevisionAnswers,
  type HotelInfoRequestSubmissionFile,
} from "@ampm/core";

/*
 * The files a hotel sent with its form, as the staff review lists them (D-197 §3; TW-100): grouped by
 * where on the form they were sent, a room's or a venue's photos under that row's name, each with its
 * kind, size, sender and day. Pure; tested beside it.
 */

/** One group of the list: a slot, or one row's photos. */
export interface FileGroup {
  readonly key: string;
  readonly heading: string;
  readonly files: readonly HotelInfoRequestSubmissionFile[];
}

/** The names of the submitted rooms and venues, by row id; a row without a name has none. */
function rowNamesOf(answers: HotelFormRevisionAnswers): ReadonlyMap<string, string> {
  const names = new Map<string, string>();
  for (const row of [...(answers.rooms.answers.rows ?? []), ...(answers.venues.answers.rows ?? [])])
    if (row.name) names.set(row.rowId, row.name);
  return names;
}

/** A group's heading: the slot's name, or for a row's photos the row's ("Photos of Deluxe"). */
function headingOf(
  slot: HotelFormFileSlot,
  rowId: string | null,
  rows: ReadonlyMap<string, string>,
): string {
  const row = rowId === null ? undefined : rows.get(rowId);
  return row === undefined ? HOTEL_FORM_FILE_SLOT_NAMES[slot] : HOTEL_FORM_FILE_COPY.photosOf(row);
}

/**
 * The submission's files by slot, in the form's order, a row's photos as a group of their own; a slot
 * with no files has no group.
 *
 * @example
 * fileGroupsOf(submission.files, submission.answers); // [{ key: "fact_sheet", heading: "Property fact sheet", files }]
 */
export function fileGroupsOf(
  files: readonly HotelInfoRequestSubmissionFile[],
  answers: HotelFormRevisionAnswers,
): FileGroup[] {
  const rows = rowNamesOf(answers);
  const groups = new Map<string, FileGroup>();
  for (const slot of HOTEL_FORM_FILE_SLOTS) {
    for (const file of files.filter((each) => each.slot === slot)) {
      const key = file.rowId === null ? slot : `${slot}-${file.rowId}`;
      const group = groups.get(key);
      groups.set(key, {
        key,
        heading: group?.heading ?? headingOf(slot, file.rowId, rows),
        files: [...(group?.files ?? []), file],
      });
    }
  }
  return [...groups.values()];
}

/**
 * "PDF · 2.4 MB · Sent by Asha Rao · 15 DEC 2026": a file's kind, size, sender and the day it was kept.
 *
 * @example
 * fileFacts(file); // "Excel · 820 KB · Sent by Asha Rao · 15 DEC 2026"
 */
export function fileFacts(file: HotelInfoRequestSubmissionFile): string {
  return [
    CONTENT_KIND_FAMILY[file.kind],
    fileSizeText(file.sizeBytes),
    HOTEL_FORM_FILE_COPY.sentBy(file.uploadedBy),
    formatDay(file.storedAt, { style: "data" }),
  ].join(" · ");
}

/**
 * Whether a file's link serves it inline: a photo (a media link), or a document the library serves inline
 * (a PDF, JPEG or PNG, D-187 §5); an Office file downloads.
 */
export function opensFileInBrowser(file: HotelInfoRequestSubmissionFile): boolean {
  return file.keptAs === "photo" || ["pdf", "jpeg", "png"].includes(file.kind);
}
