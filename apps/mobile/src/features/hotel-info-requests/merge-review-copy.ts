/*
 * The words of the merge review on TW-100 (D-198; plan §4.6), in one place: the screen, its sheets and the
 * result read from here, and the tests assert on these. The field, decision and group names are core's
 * (HOTEL_MERGE_FIELD_LABELS and its siblings), shared with every screen that shows a merge.
 */

/** A room or venue column as its review line names it. */
const ROW_COLUMN_LABELS: Readonly<Record<string, string>> = {
  roomCount: "Rooms",
  unitType: "Type",
  sizeSqm: "m²",
  sizeSqft: "sq ft",
  maxOccupancy: "Sleeps",
  viewLabel: "View",
  bedConfiguration: "Beds",
  venueType: "Type",
  setting: "Setting",
  areaSqm: "m²",
  areaSqft: "sq ft",
  capacityBanquet: "Seated",
  capacityReception: "Floating",
  capacityTheatre: "Theatre",
  otherLayouts: "Other layouts",
  lengthM: "m long",
  widthM: "m wide",
  ceilingHeightM: "m ceiling",
  prefunctionAreaSqm: "m² pre-function",
  prefunctionAreaSqft: "sq ft pre-function",
};

export const MERGE_REVIEW_COPY = {
  title: "Merge into the catalogue",
  intro:
    "Decide each value: keep what AMPM has, use the hotel's, or edit it. Apply writes every decision at once.",
  columns: {
    current: "AMPM has",
    incoming: "The hotel says",
    decision: "Decision",
    final: "Final value",
  },
  empty: "Not given",
  undecided: "Not decided yet",
  same: "Same as AMPM's",
  identity: "Identity: decide on its own",
  clientText: "Client text: edit before using",
  flags: { phone: "Has a phone number", email: "Has an email address", url: "Has a web link" },
  matchedBy: {
    email: "Matches by email",
    phone: "Matches by phone",
    name: "Matches by name",
    similar: "A similar name",
  },
  makePrimary: "Make this the primary contact",
  confirmed: "Confirmed by phone",
  needsConfirmation: "Needs a call before Apply",
  confirmAction: "Record the call",
  editAction: "Edit value",
  bulk: (count: number) =>
    `Use the hotel's for ${count} simple ${count === 1 ? "field" : "fields"}`,
  bulkHelp: "Skips identity fields, contacts, client text and anything with contact details in it.",
  noItems: "The hotel's answers hold nothing the catalogue can take yet.",
  changedOnly: "Changed only",
  changedOnlyHelp: (hidden: number) =>
    hidden === 1
      ? "Hides 1 value the hotel gave as the catalogue already has it. It needs no decision."
      : `Hides ${hidden} values the hotel gave as the catalogue already has them. They need no decision.`,
  allSame: "Every value the hotel gave matches the catalogue: nothing to decide here.",
  sections: {
    property: "Property",
    contact: "Contacts",
    rooms: "Rooms",
    venues: "Venues",
    booking_terms: "Booking terms",
    food_beverage: "Food and drink",
    fact_sheet_media: "Files",
    photos: "Photos",
  },
  rowTitle: { room: "A room", venue: "A venue" },
  rowColumns: ROW_COLUMN_LABELS,
  rows: {
    rowLabel: { room: "Room to update", venue: "Venue to update" },
    rowHelp: "The hotel's room or venue this one replaces the details of. Its name stays.",
    venueTypeLabel: "Venue type",
    venueTypeSuggested: (label: string) => `Suggested from its name: ${label}`,
    settingLabel: "Setting",
    descriptionAction: "Write its description",
    descriptionHelp:
      "The hotel's notes are never written as they are: write the client description.",
    purposeLabel: "What it shows",
    photoRowLabel: { room: "The room it shows", venue: "The venue it shows" },
    sentRow: "The one it was sent with",
    showToClients: "Show to clients",
    showHelp: "Allowed: the hotel said Yes to showing what it sent (7.5).",
    notShowable:
      "Kept internal: the hotel did not say Yes to showing this photo, or took it back (7.5).",
    captionAction: "Write its caption",
    choose: "Choose",
  },
  contactTitle: (index: number) => `Contact ${index + 1}`,
  fileTitle: "File",
  blockersTitle: "Before you can apply",
  warningsTitle: "Check these",
  verifyTitle: "Record as verified by the hotel's form",
  verifyHelp: "Dated to the submission. Rates and availability are never verified this way.",
  overrideLabel: "Why write client details the hotel has not agreed to show",
  overrideHelp:
    "The hotel has no Yes to 7.5: it said No, gave no answer or took its Yes back. Writing an active hotel's client fields needs a reason.",
  newHotelTitle: "The new hotel",
  destinationLabel: "Destination",
  slugLabel: "Web address",
  slugHelp: "Lower-case letters, digits and hyphens. The hotel is created as a draft.",
  saveLabel: "Save",
  apply: "Apply",
  applyActiveTitle: "Apply to a live hotel?",
  applyActive: "These changes are visible to clients at once.",
  applyDraftTitle: "Apply the review?",
  applyDraft:
    "The changes are written to the hotel, which stays out of clients' sight while it is a draft.",
  applyNewTitle: "Create the hotel?",
  applyNew:
    "The hotel is created as a draft with these values. Clients see nothing until it is switched on.",
  saving: "Saving…",
  draftMoved: "A colleague changed this review. It has been reloaded: check it and decide again.",
  saveFailed: "Could not save the decision",
  mergeFailed: "Could not apply the review",
  merged: (reference: string) => `${reference} merged into the catalogue`,
  edit: {
    title: (label: string) => `Edit ${label}`,
    valueLabel: "Value",
    listHelp: "One item per line.",
    numberHelp: "A number.",
    invalid: "Enter a value that fits this field.",
    save: "Use this value",
  },
  confirm: {
    title: "Record the call",
    intro:
      "A contact's phone, email or primary status is changing. Call to check it first, on a number AMPM already holds.",
    methodLabel: "How you checked",
    methods: { called_contact: "Called the contact", called_switchboard: "Called the switchboard" },
    noteLabel: "Note (optional)",
    save: "Record it",
    failed: "Could not record the call",
  },
  result: {
    title: "Merged",
    newHotel: "A new draft hotel was created.",
    existingHotel: "The hotel's record was updated.",
    counts: (fields: number, contacts: number, documents: number) =>
      `${fields} ${fields === 1 ? "field" : "fields"} · ${contacts} ${contacts === 1 ? "contact" : "contacts"} · ${documents} ${documents === 1 ? "document" : "documents"}`,
    rowCounts: (counts: {
      readonly roomsCreated: number;
      readonly roomsUpdated: number;
      readonly venuesCreated: number;
      readonly venuesUpdated: number;
      readonly photosAdopted: number;
      readonly photosShown: number;
    }) => {
      const rooms = counts.roomsCreated + counts.roomsUpdated;
      const venues = counts.venuesCreated + counts.venuesUpdated;
      return `${rooms} ${rooms === 1 ? "room" : "rooms"} · ${venues} ${venues === 1 ? "venue" : "venues"} · ${counts.photosAdopted} ${counts.photosAdopted === 1 ? "photo" : "photos"} (${counts.photosShown} shown to clients)`;
    },
    openHotel: "Open the hotel",
    checklistTitle: "Before switching the hotel on",
    checklistHelp: "The hotel stays a draft until each of these is done.",
  },
  checklist: {
    description: "A client description",
    destination: "An active destination",
    roomOrVenue: "At least one room or venue",
    photo: "At least one photo shown to clients",
    sevenFive: "No client details the hotel said No to showing, unless a reason is recorded",
  },
} as const;
