import {
  hasDayPassed,
  isIsoDate,
  type WeddingAccountSetup,
  type WeddingProjectCreateInput,
  type WeddingProjectLinkChoice,
  type WeddingProjectStaffView,
  type WeddingProjectUpdateRequest,
} from "@ampm/core";

/*
 * What the wedding form holds and what it sends (TW-31). Text while it is typed, checked and turned into
 * the request on save. No fetching, no rendering.
 */

/** A client, a hotel or an agreement someone chose, with the name to show for it. */
export interface NamedRecord {
  readonly id: string;
  readonly name: string;
}

export interface ChosenHotel extends NamedRecord {
  /** Where it is. */
  readonly destinationId: string;
}

export interface WeddingDraft {
  readonly client: NamedRecord | null;
  readonly name: string;
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly datesTentative: boolean;
  readonly destinationId: string | null;
  /** The main hotel of a new wedding; one that is made has its hotels on a tab of their own. */
  readonly hotel: ChosenHotel | null;
  readonly guests: string;
  readonly guestsConfirmed: boolean;
  readonly leadId: string | null;
  readonly agreementId: string | null;
  /** The client's records left where they are: unticked, by id. */
  readonly leftOut: readonly string[];
  readonly notes: string;
}

const BLANK: WeddingDraft = {
  client: null,
  name: "",
  dateFrom: "",
  dateTo: "",
  datesTentative: true,
  destinationId: null,
  hotel: null,
  guests: "",
  guestsConfirmed: false,
  leadId: null,
  agreementId: null,
  leftOut: [],
  notes: "",
};

/** The form as it opens: blank, or a wedding as it is saved. */
export function draftFromWedding(wedding: WeddingProjectStaffView | null): WeddingDraft {
  if (!wedding) return BLANK;
  return {
    ...BLANK,
    client: wedding.account,
    name: wedding.name,
    dateFrom: wedding.dateFrom,
    dateTo: wedding.dateTo,
    datesTentative: wedding.datesTentative,
    destinationId: wedding.destination?.id ?? null,
    guests: wedding.guestEstimate === null ? "" : String(wedding.guestEstimate),
    guestsConfirmed: wedding.guestEstimateConfirmed,
    leadId: wedding.projectLead.id,
    notes: wedding.internalNotes ?? "",
  };
}

export const isDraftChanged = (draft: WeddingDraft, opened: WeddingDraft): boolean =>
  JSON.stringify(draft) !== JSON.stringify(opened);

/**
 * The form once another client is chosen: the wedding takes their name unless someone wrote one, and what
 * came from the client before (their dates, their records) goes with them.
 */
export function withClient(
  draft: WeddingDraft,
  client: NamedRecord | null,
  before: WeddingAccountSetup | undefined,
): Partial<WeddingDraft> {
  const isTheirName = draft.name.trim() === "" || draft.name === draft.client?.name;
  const areTheirDates =
    before !== undefined &&
    draft.dateFrom === (before.tentativeDateFrom ?? "") &&
    draft.dateTo === (before.tentativeDateTo ?? "");
  return {
    client,
    agreementId: null,
    leftOut: [],
    ...(isTheirName ? { name: client?.name ?? "" } : {}),
    ...(areTheirDates ? { dateFrom: "", dateTo: "" } : {}),
  };
}

/** The client's rough dates, for a form with none yet; nothing once those days have passed. */
export function clientDates(
  draft: WeddingDraft,
  { tentativeDateFrom: dateFrom, tentativeDateTo: dateTo }: WeddingAccountSetup,
  now: Date,
): Partial<WeddingDraft> {
  if (draft.dateFrom !== "" || draft.dateTo !== "") return {};
  if (!dateFrom || !dateTo || hasDayPassed(dateTo, now)) return {};
  return { dateFrom, dateTo };
}

/**
 * The agreement a new wedding is planned under, for a form that names none: the only one the client has said yes to.
 * Of two, somebody chooses.
 */
export function clientAgreement(
  draft: WeddingDraft,
  { serviceAgreements }: WeddingAccountSetup,
): Partial<WeddingDraft> {
  const [only, second] = serviceAgreements.filter(
    ({ status }) => status === "accepted" || status === "active",
  );
  return draft.agreementId === null && only && !second ? { agreementId: only.id } : {};
}

/** A place chosen: a hotel known to be somewhere else no longer fits. */
export function withPlace(draft: WeddingDraft, destinationId: string): Partial<WeddingDraft> {
  const isElsewhere = draft.hotel !== null && draft.hotel.destinationId !== destinationId;
  return isElsewhere ? { destinationId, hotel: null } : { destinationId };
}

/** A hotel chosen: it says where the wedding is, when nobody has yet. */
export function withHotel(draft: WeddingDraft, hotel: ChosenHotel | null): Partial<WeddingDraft> {
  const place = draft.destinationId ?? hotel?.destinationId ?? null;
  return { hotel, destinationId: place };
}

const guestCount = (guests: string): number | null =>
  guests.trim() === "" ? null : Number(guests.trim());

/** Which of the client's records come along, or undefined for all of them, which the server then takes. */
function linkChoice(
  { leftOut }: WeddingDraft,
  setup: WeddingAccountSetup | undefined,
): WeddingProjectLinkChoice | undefined {
  if (leftOut.length === 0 || !setup) return undefined;
  const kept = (records: readonly { readonly id: string }[]) =>
    records.map(({ id }) => id).filter((id) => !leftOut.includes(id));
  return {
    savedHotelIds: kept(setup.savedHotels),
    enquiryIds: kept(setup.enquiries),
    serviceAgreementIds: kept(setup.serviceAgreements),
  };
}

/** What a new wedding sends, once the draft has passed its checks; null for one that has not. */
export function createBody(
  draft: WeddingDraft,
  setup: WeddingAccountSetup | undefined,
): WeddingProjectCreateInput | null {
  if (!draft.client || !draft.leadId) return null;
  const link = linkChoice(draft, setup);
  return {
    accountId: draft.client.id,
    name: draft.name.trim(),
    dateFrom: draft.dateFrom,
    dateTo: draft.dateTo,
    datesTentative: draft.datesTentative,
    projectLeadUserId: draft.leadId,
    destinationId: draft.destinationId,
    primaryHotelId: draft.hotel?.id ?? null,
    guestEstimate: guestCount(draft.guests),
    primaryServiceAgreementId: draft.agreementId,
    ...(link ? { link } : {}),
  };
}

/** The fields an edit may change, as they stand in a draft. */
function editable(draft: WeddingDraft) {
  return {
    name: draft.name.trim(),
    dateFrom: draft.dateFrom,
    dateTo: draft.dateTo,
    datesTentative: draft.datesTentative,
    projectLeadUserId: draft.leadId ?? undefined,
    destinationId: draft.destinationId,
    guestEstimate: guestCount(draft.guests),
    guestEstimateConfirmed: draft.guestsConfirmed,
    internalNotes: draft.notes.trim() || null,
  } satisfies WeddingProjectUpdateRequest;
}

/**
 * What an edit sends: only what this person changed since the form opened, so a colleague's change to
 * another field stays.
 *
 * @example
 * updateBody({ ...opened, guests: "350" }, opened); // { guestEstimate: 350 }
 */
export function updateBody(draft: WeddingDraft, opened: WeddingDraft): WeddingProjectUpdateRequest {
  const before = editable(opened);
  return Object.fromEntries(
    Object.entries(editable(draft)).filter(
      ([key, value]) => value !== before[key as keyof typeof before],
    ),
  );
}

const WHOLE_NUMBER = /^\d{1,6}$/;
const MOST_GUESTS = 100_000;

export interface DraftFaults {
  readonly accountId?: string;
  readonly name?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly guestEstimate?: string;
  readonly projectLeadUserId?: string;
}

function lastDayFault({ dateFrom, dateTo }: WeddingDraft, isNew: boolean, now: Date) {
  if (!isIsoDate(dateTo)) return "Enter the last day";
  if (isIsoDate(dateFrom) && dateTo < dateFrom) return "The last day can’t be before the first day";
  if (isNew && hasDayPassed(dateTo, now)) {
    return "This day has passed. Enter today or a later day.";
  }
  return undefined;
}

/** What is still wrong with the form, by the field it is about; the server checks all of it again. */
export function checkDraft(draft: WeddingDraft, isNew: boolean, now: Date): DraftFaults {
  const guests = draft.guests.trim();
  const isGuestCount = WHOLE_NUMBER.test(guests) && Number(guests) <= MOST_GUESTS;
  const faults = {
    accountId: draft.client ? undefined : "Choose the client",
    name: draft.name.trim() ? undefined : "Give the wedding a name",
    dateFrom: isIsoDate(draft.dateFrom) ? undefined : "Enter the first day",
    dateTo: lastDayFault(draft, isNew, now),
    guestEstimate: guests === "" || isGuestCount ? undefined : "Enter a whole number, such as 350",
    projectLeadUserId: draft.leadId ? undefined : "Choose who runs it",
  };
  return Object.fromEntries(
    Object.entries(faults).filter(([, message]) => message !== undefined),
  ) as DraftFaults;
}
