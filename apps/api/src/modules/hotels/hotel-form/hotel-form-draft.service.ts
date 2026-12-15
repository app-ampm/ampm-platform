import { Injectable } from "@nestjs/common";
import {
  HOTEL_CUISINE_OTHER,
  HOTEL_FACILITY_OPTIONS,
  HOTEL_FACILITY_OTHER,
  HOTEL_FORM_CAPS,
  HOTEL_FORM_SECTION_DRAFTS,
  hotelFormStateOf,
  isHotelFormSectionComplete,
  type HotelFormContributor,
  type HotelFormFileView,
  type HotelFormSectionFiles,
  type HotelFormDraftRequest,
  type HotelFormDraftSections,
  type HotelFormDraftView,
  type HotelFormSectionAnswers,
  type HotelFormSectionKey,
} from "@ampm/core";
import type { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { MediaService } from "../../media/media.service.js";
import { HotelFormFileBudgetsRepository } from "./hotel-form-file-budgets.repository.js";
import { budgetsOf } from "./hotel-form-file-rules.js";
import { fileViewOf } from "./hotel-form-file-views.js";
import { HotelFormFilesRepository, type FileRow } from "./hotel-form-files.repository.js";
import { HotelFormPeopleRepository, type ContributorRow } from "./hotel-form-people.repository.js";
import { HotelFormSectionsRepository, type SectionRow } from "./hotel-form-sections.repository.js";
import type { FormSession } from "./hotel-form-sessions.service.js";
import {
  storedAnswersOf,
  unreadableLogOf,
  type UnreadableIssue,
} from "./hotel-form-stored-answers.js";
import { linkClosesAt } from "./hotel-form-state.js";
import { formStatusOf, inForm } from "./hotel-form-submission-state.js";
import {
  HotelFormSubmissionsRepository,
  type FormSubmission,
} from "./hotel-form-submissions.repository.js";

/** Each section's draft, typed so a key's parse gives that section's answers. */
const DRAFTS: { readonly [K in HotelFormSectionKey]: z.ZodType<HotelFormSectionAnswers[K]> } =
  HOTEL_FORM_SECTION_DRAFTS;

type SectionView<K extends HotelFormSectionKey> = HotelFormDraftSections[K];

/** Told of a saved section that no longer reads under the current schema, with why. */
type OnUnreadable = (row: SectionRow, issues: readonly UnreadableIssue[]) => void;

/**
 * What reading the sections needs beyond their rows: whose draft it is, where a fault is told, and the
 * request's kept files a section's completeness counts (D-197 §4).
 */
interface ReadContext {
  /** The signed-in person: a section they saved last is theirs. */
  readonly personId: string;
  readonly onUnreadable: OnUnreadable;
  readonly files: HotelFormSectionFiles;
}

/**
 * A section as the draft answers it: a saved one read through its draft, an unsaved one at version 0. A
 * saved one whose stored answers no longer read (saved before a change to the form's questions) is
 * answered empty and unreadable at its version, so the page asks for it again and its next save replaces
 * it, instead of the whole draft failing (review fix D3).
 */
function sectionViewOf<K extends HotelFormSectionKey>(
  key: K,
  row: SectionRow | undefined,
  { personId, onUnreadable, files }: ReadContext,
): SectionView<K> {
  if (row === undefined) {
    const answers = DRAFTS[key].parse({});
    const isComplete = isHotelFormSectionComplete(key, answers, false, files);
    return {
      answers,
      version: 0,
      isComplete,
      noChanges: false,
      lastEditedBy: null,
      lastEditedAt: null,
      isLastSaveYours: false,
      isUnreadable: false,
    };
  }
  const stored = storedAnswersOf(key, row);
  if (stored.isUnreadable) onUnreadable(row, stored.issues);
  return {
    answers: stored.answers,
    version: row.version,
    // Counted on every read from the answers as stored, by the current schema: the stored flag is only
    // as current as its save, and answers that no longer read are never complete.
    isComplete: isHotelFormSectionComplete(key, row.answers, row.noChanges, files),
    noChanges: row.noChanges,
    lastEditedBy: row.lastEditedBy,
    lastEditedAt: row.lastEditedAt.toISOString(),
    isLastSaveYours: row.lastEditorPersonId === personId,
    isUnreadable: stored.isUnreadable,
  };
}

/**
 * A person helping as the caller sees them: by name and designation, unless another person who withdrew
 * their privacy notice consent, whom the page calls a colleague.
 */
function contributorOf(person: ContributorRow, session: FormSession): HotelFormContributor {
  const isYou = person.id === session.personId;
  if (!isYou && !person.isNamed) return { fullName: null, designation: null, isYou };
  return { fullName: person.fullName, designation: person.designation, isYou };
}

/** Every section, saved or not, in the form's model. */
function sectionsOf(rows: readonly SectionRow[], context: ReadContext): HotelFormDraftSections {
  const byKey = new Map(rows.map((row) => [row.sectionKey, row]));
  const view = <K extends HotelFormSectionKey>(key: K): SectionView<K> =>
    sectionViewOf(key, byKey.get(key), context);
  return {
    property: view("property"),
    contact: view("contact"),
    rooms: view("rooms"),
    venues: view("venues"),
    booking_terms: view("booking_terms"),
    food_beverage: view("food_beverage"),
    fact_sheet_media: view("fact_sheet_media"),
  };
}

/**
 * The request as the draft shows it: its reference, kind, status and state, who submitted, and the note
 * staff sent it back with, only while it is sent back (HF-07): a note from an earlier round is not shown
 * once the request moves on.
 */
function requestOf(request: FormSubmission): HotelFormDraftRequest {
  const status = formStatusOf(request);
  return {
    reference: request.reference,
    kind: request.kind,
    status,
    state: hotelFormStateOf(status),
    displayLabel: request.displayLabel,
    staffNote: request.staffNote,
    expiresAt: linkClosesAt(request).toISOString(),
    submittedAt: request.submittedAt?.toISOString() ?? null,
    submittedBy: request.submittedBy,
    changesRequestedNote: status === "changes_requested" ? request.changesRequestedNote : null,
  };
}

/**
 * `GET /hotel-form/draft` (D-190 §3): what the hub, the section pages, the review page and the status page
 * draw from. Every section with its answers, version, completeness (counted on read), No changes, last
 * editor's name and time and whether that was the caller (by person, never by name; a section whose stored
 * answers no longer read answered empty and unreadable, and logged without its answers); the people helping, by name and designation (never a mobile; a colleague who
 * withdrew their privacy notice consent unnamed, as everywhere on the form); AMPM's label and note; the
 * request's reference, kind, status and state, and who submitted it and when; the caps; the cuisine
 * choices (configuration `hotel.cuisine_options`) and facility choices, each with its Other; the request's
 * files still on the form (waiting for their bytes, kept or refused; each kept photo with a signed
 * 15-minute thumbnail) and their budgets (D-197 §3), the fact sheets kept counting towards their section's
 * completeness; and the API's
 * clock when it read them, which the page measures a colleague's recent save against. It reads
 * nothing from the catalogue (plan decision 16): the draft holds only what the hotel's people typed.
 */
@Injectable()
export class HotelFormDraft {
  constructor(
    private readonly submissions: HotelFormSubmissionsRepository,
    private readonly sections: HotelFormSectionsRepository,
    private readonly people: HotelFormPeopleRepository,
    private readonly config: ConfigService,
    private readonly logger: AppLogger,
    private readonly files: HotelFormFilesRepository,
    private readonly budgets: HotelFormFileBudgetsRepository,
    private readonly media: MediaService,
  ) {}

  async get(session: FormSession, now: Date = new Date()): Promise<HotelFormDraftView> {
    const [request, rows, people, cuisines, files, usage, limits] = await Promise.all([
      this.submissions.find(session.requestId),
      this.sections.list(session.requestId),
      this.people.contributors(session.requestId),
      this.config.get("hotel.cuisine_options"),
      this.files.listForDraft(session.requestId, now),
      this.budgets.usage(session.requestId, session.personId, now),
      this.config.get("hotel_form.upload_limits"),
    ]);
    const factSheets = files.filter(
      (file) => file.slot === "fact_sheet" && file.status === "stored",
    ).length;
    const onUnreadable: OnUnreadable = (row, issues) =>
      this.logger.warn(
        "hotel_form.section_unreadable",
        unreadableLogOf(session.requestId, row, issues),
      );
    return {
      request: requestOf(inForm(request)),
      sections: sectionsOf(rows, {
        personId: session.personId,
        onUnreadable,
        files: { factSheets },
      }),
      files: await this.fileViews(session, files),
      fileBudgets: budgetsOf(usage, limits),
      contributors: people.map((person) => contributorOf(person, session)),
      caps: HOTEL_FORM_CAPS,
      options: {
        cuisines: { options: cuisines.options, other: HOTEL_CUISINE_OTHER },
        facilities: { options: [...HOTEL_FACILITY_OPTIONS], other: HOTEL_FACILITY_OTHER },
      },
      readAt: now.toISOString(),
    };
  }

  /** The request's files as the page sees them, each kept photo with a signed 15-minute thumbnail. */
  private async fileViews(
    session: FormSession,
    rows: readonly FileRow[],
  ): Promise<HotelFormFileView[]> {
    const mediaIds = rows.flatMap((row) => (row.mediaId === null ? [] : [row.mediaId]));
    const thumbnails = await this.media.ownedThumbnailUrls(
      "hotel_info_request",
      session.requestId,
      mediaIds,
    );
    return rows.map((row) =>
      fileViewOf(row, session.personId, thumbnails.get(row.mediaId ?? "") ?? null),
    );
  }
}
