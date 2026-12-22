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
  capacityNotes: "Capacity notes:",
  otherLayouts: "Other layouts",
  lengthM: "m long",
  widthM: "m wide",
  ceilingHeightM: "m ceiling",
  prefunctionAreaSqm: "m² pre-function",
  prefunctionAreaSqft: "sq ft pre-function",
};

export const MERGE_REVIEW_COPY = {
  title: "Add it to our hotels",
  intro:
    "For each one, keep ours, use the hotel’s, or write your own. Nothing changes until you save at the end.",
  columns: {
    current: "We have",
    incoming: "The hotel says",
    decision: "What to do",
    final: "We will save",
  },
  empty: "Not given",
  undecided: "Not chosen yet",
  same: "Same as ours",
  moved: "Ours changed, so choose again",
  identity: "Who it is, so choose with care",
  clientText: "Clients read this, so write your own",
  flags: { phone: "Has a phone number", email: "Has an email address", url: "Has a web link" },
  matchedBy: {
    email: "Matches by email",
    phone: "Matches by phone",
    name: "Matches by name",
    similar: "A similar name",
  },
  makePrimary: "Ask this person first",
  confirmed: "Checked by phone",
  needsConfirmation: "Call them before you save",
  confirmAction: "I called them",
  editAction: "Change it",
  bulk: (count: number) => `Use the hotel’s for ${count} simple ${count === 1 ? "one" : "ones"}`,
  bulkHelp:
    "Leaves out names, contacts, what clients read, and anything with a phone or an email in it.",
  noItems: "There is nothing in the answers to add yet.",
  changedOnly: "Only what is different",
  changedOnlyHelp: (hidden: number) =>
    hidden === 1
      ? "Hides 1 that is the same as ours."
      : `Hides ${hidden} that are the same as ours.`,
  allSame: "Everything the hotel wrote is the same as ours.",
  sections: {
    property: "The hotel",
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
    rowHelp: "The one of ours it updates. Its name stays.",
    venueTypeLabel: "Venue type",
    venueTypeSuggested: (label: string) => `Suggested from its name: ${label}`,
    settingLabel: "Indoors or out",
    descriptionAction: "Write its description",
    descriptionHelp: "Clients read this, so write it yourself from the hotel’s notes.",
    purposeLabel: "What it shows",
    photoRowLabel: { room: "The room it shows", venue: "The venue it shows" },
    sentRow: "The one it was sent with",
    showToClients: "Show it to clients",
    showHelp: "The hotel said yes to showing what it sent (question 7.5).",
    notShowable:
      "Only for the team. The hotel did not say yes to showing it, or took that back (question 7.5).",
    captionAction: "Write its caption",
    noPicture: "No small picture of this one. Open it from the files above before you choose.",
    choose: "Choose",
  },
  contactTitle: (index: number) => `Contact ${index + 1}`,
  fileTitle: "File",
  blockersTitle: "Before you can save",
  warningsTitle: "Check these",
  finishTitle: "Save what you chose",
  verifyTitle: "Mark as checked with the hotel",
  verifyHelp: "Dated to the day the form came back. Rates and dates are never checked this way.",
  overrideLabel: "Why save details the hotel has not agreed to show",
  overrideHelp:
    "The hotel has not said yes to question 7.5, and clients can see this hotel, so give a reason.",
  newHotelTitle: "The new hotel",
  destinationLabel: "Where it is",
  destinationPlaceholder: "Choose a place",
  /** Beside the place: what the hotel said in its form (D-281). */
  hotelSays: (place: string) => `The hotel says: ${place}`,
  addPlace: "Add a new place",
  newPlaceLabel: "New place",
  newPlaceHelp: "It is added as a draft. Fill in its details later in Destinations.",
  newPlaceRefused: "Could not add this place. It may be in the list already.",
  addPlaceSubmit: "Add place",
  slugLabel: "Web address",
  slugHelp: "Small letters, numbers and hyphens. The hotel starts as a draft.",
  saveLabel: "Save",
  apply: "Add to our hotels",
  applyActiveTitle: "Change a hotel clients can see?",
  applyActive: "Clients see these changes at once.",
  applyDraftTitle: "Save these changes?",
  applyDraft: "Clients don’t see this hotel while it is a draft.",
  applyNewTitle: "Add this hotel?",
  applyNew: "It starts as a draft. Clients see nothing until you turn it on.",
  saving: "Saving…",
  draftMoved: "Someone else changed this. We loaded it again, so check it and choose again.",
  hotelMoved: "Someone changed this hotel while you were choosing. Check it, then save again.",
  saveFailed: "Could not save that choice",
  mergeFailed: "Could not add it to our hotels",
  merged: (reference: string) => `${reference} is in our list`,
  edit: {
    title: (label: string) => `Change ${label}`,
    valueLabel: "What to save",
    listHelp: "One on each line.",
    numberHelp: "A number.",
    invalid: "This does not fit here. Check it and try again.",
    save: "Use this",
  },
  confirm: {
    title: "Did you call them?",
    intro:
      "A contact’s phone, email or place is changing. Call first to check, on a number we already have.",
    methodLabel: "Who you called",
    methods: { called_contact: "The contact", called_switchboard: "The hotel’s main number" },
    noteLabel: "A note, if you like",
    save: "Yes, I called",
    failed: "Could not save the call",
  },
  result: {
    title: "In our list",
    newHotel: "The hotel is added, as a draft.",
    existingHotel: "The hotel’s details are updated.",
    counts: (fields: number, contacts: number, documents: number) =>
      `${fields} ${fields === 1 ? "field" : "fields"}, ${contacts} ${contacts === 1 ? "contact" : "contacts"}, ${documents} ${documents === 1 ? "document" : "documents"}`,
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
      return `${rooms} ${rooms === 1 ? "room" : "rooms"}, ${venues} ${venues === 1 ? "venue" : "venues"}, ${counts.photosAdopted} ${counts.photosAdopted === 1 ? "photo" : "photos"} (${counts.photosShown} shown to clients)`;
    },
    openHotel: "Open the hotel",
    checklistTitle: "Before clients can see it",
    checklistHelp: "Keep it a draft until each of these is done.",
  },
  checklist: {
    description: "A few words for clients",
    destination: "A place that is switched on",
    roomOrVenue: "At least one room or venue",
    photo: "At least one photo clients can see",
    sevenFive: "Nothing the hotel said no to showing, unless there is a reason",
  },
} as const;
