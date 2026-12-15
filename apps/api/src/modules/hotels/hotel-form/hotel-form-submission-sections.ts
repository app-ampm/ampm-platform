import {
  AppError,
  canonicalJson,
  HOTEL_FORM_ERRORS,
  HOTEL_FORM_SECTION_KEYS,
  contentKind,
  hotelFormRevisionAnswersOf,
  hotelFormRevisionHashInput,
  hotelFormSectionsChangedDetails,
  type HotelFormRevisionFile,
  type HotelFormSavedSection,
  type HotelFormSectionKey,
  type HotelFormSectionVersions,
} from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { sha256Hex, wholeContentOf } from "./hotel-form-content.js";
import type { FileRow } from "./hotel-form-files.repository.js";
import type { SectionRow } from "./hotel-form-sections.repository.js";

/*
 * The saved sections as a submit reads them under the request's lock (D-190 §3), pure: against the
 * versions the review page read (a colleague's later save is 409 sectionsChanged, D-190 as decided after
 * the reviews), as submit's strict check reads them, and as the revision that keeps them whole and hashes
 * them for both declarations.
 */

/** The saved sections by key, as submit's check and a revision read them. */
export function savedSectionsOf(
  rows: readonly SectionRow[],
): Partial<Record<HotelFormSectionKey, HotelFormSavedSection>> {
  return Object.fromEntries(
    rows.map((row) => [
      row.sectionKey,
      { schemaVersion: row.schemaVersion, noChanges: row.noChanges, answers: row.answers },
    ]),
  );
}

/** A revision as it is kept: every section's answers, the kept files, and the hash of both. */
export interface RevisionContent {
  /** The answers whole, in the shape core's revision schema reads (`answers_json`). */
  readonly answers: Prisma.InputJsonObject;
  /** The kept files, by id (`files_json`). */
  readonly files: readonly HotelFormRevisionFile[];
  /** The SHA-256 the declarations bind to (`answers_hash`): of the answers alone with no files. */
  readonly hash: string;
}

/**
 * A kept file as a revision lists it (D-197 §4): what its checks found, never its name, keys or who sent
 * it. A kept file always has its kind, size and SHA-256 (the table's CHECK).
 */
export function revisionFileOf(file: FileRow): HotelFormRevisionFile {
  if (file.sizeBytes === null || file.sha256 === null) {
    throw new Error("A kept file has no size or checksum");
  }
  return {
    id: file.id,
    slot: file.slot,
    rowId: file.rowId,
    kind: contentKind.parse(file.detectedType),
    sizeBytes: file.sizeBytes,
    sha256: file.sha256,
    caption: file.caption,
  };
}

/**
 * A revision of the saved sections (every section, saved or not) and the request's kept files, as it is
 * kept and hashed: the answers alone when no file is kept, so a revision without files keeps the hash it
 * had before files (D-197 §4), else the answers and the files by id.
 */
export function revisionOf(
  rows: readonly SectionRow[],
  keptFiles: readonly FileRow[],
): RevisionContent {
  const answers = hotelFormRevisionAnswersOf(savedSectionsOf(rows));
  const files = keptFiles
    .map(revisionFileOf)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const hash = sha256Hex(canonicalJson(hotelFormRevisionHashInput(answers, files)));
  return { answers: wholeContentOf(answers).json, files, hash };
}

/** The hash the saved sections and kept files would submit under, or null when a section no longer reads. */
export function revisionHashOrNull(
  rows: readonly SectionRow[],
  keptFiles: readonly FileRow[],
): string | null {
  try {
    return revisionOf(rows, keptFiles).hash;
  } catch {
    return null;
  }
}

/**
 * The sections, in the form's order, whose version is not the one the review page read (0 for a section
 * it read unsaved).
 *
 * @example
 * changedSectionsOf(rows, body.sectionVersions); // ["contact"]
 */
export function changedSectionsOf(
  rows: readonly SectionRow[],
  read: HotelFormSectionVersions,
): HotelFormSectionKey[] {
  const current = new Map(rows.map((row) => [row.sectionKey, row.version]));
  return HOTEL_FORM_SECTION_KEYS.filter((key) => (current.get(key) ?? 0) !== read[key]);
}

/** 409 `sectionsChanged`: the sections a colleague saved since the review page read them. */
export function sectionsChangedRefusal(changed: readonly HotelFormSectionKey[]): AppError {
  const details = hotelFormSectionsChangedDetails(changed);
  return new AppError("conflict", HOTEL_FORM_ERRORS.sectionsChanged, details);
}
