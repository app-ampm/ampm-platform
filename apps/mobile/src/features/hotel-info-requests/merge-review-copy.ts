/*
 * The words of the merge review on TW-100 (D-198; plan §4.6), in one place: the screen, its sheets and the
 * result read from here, and the tests assert on these. The field, decision and group names are core's
 * (HOTEL_MERGE_FIELD_LABELS and its siblings), shared with every screen that shows a merge.
 */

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
  sections: {
    property: "Property",
    contact: "Contacts",
    rooms: "Rooms",
    venues: "Venues",
    booking_terms: "Booking terms",
    food_beverage: "Food and drink",
    fact_sheet_media: "Files",
  },
  contactTitle: (index: number) => `Contact ${index + 1}`,
  fileTitle: "File",
  blockersTitle: "Before you can apply",
  warningsTitle: "Check these",
  verifyTitle: "Record as verified by the hotel's form",
  verifyHelp: "Dated to the submission. Rates and availability are never verified this way.",
  overrideLabel: "Why write client details the hotel said No to showing",
  overrideHelp:
    "The hotel answered No to 7.5. Writing an active hotel's client fields needs a reason.",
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
