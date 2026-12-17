import type {
  DestinationListItemView,
  DestinationView,
  HotelCatalogueKey,
  HotelContactView,
  HotelCuisineOptionsView,
  HotelStaffDetailFullView,
  HotelStaffDetailView,
  HotelStaffNotesView,
  MediaAssetView,
  RateCardView,
  RateItemView,
  RoomCategoryView,
  VenueView,
  VerificationView,
  WeddingReferenceView,
} from "@ampm/core";

export { failure, ok, renderWithApi, routedFetch, type FetchFn } from "../../test/api";

/** The D-178 fields of a staff hotel view. */
type HotelCatalogueFields = Pick<HotelStaffNotesView, HotelCatalogueKey>;

/*
 * Test helpers for the staff hotel catalogue + photo manager: a hotel and a media asset in the shapes
 * the staff endpoints return, and a method-aware fetch that answers by path. Imported by tests only.
 */

export const HOTEL_ID = "018f0000-0000-7000-8000-0000000c0001";
export const DESTINATION_ID = "018f0000-0000-7000-8000-0000000c0002";
export const ROOM_ID = "018f0000-0000-7000-8000-0000000c0d01";
export const VENUE_ID = "018f0000-0000-7000-8000-0000000c0e01";
export const CONTACT_ID = "018f0000-0000-7000-8000-0000000c0f01";
export const RATE_CARD_ID = "018f0000-0000-7000-8000-0000000c1001";
export const RATE_ITEM_ID = "018f0000-0000-7000-8000-0000000c1101";
export const VERIFICATION_ID = "018f0000-0000-7000-8000-0000000c1201";
export const REFERENCE_ID = "018f0000-0000-7000-8000-0000000c1301";
export const CONSENT_DOCUMENT_ID = "018f0000-0000-7000-8000-0000000c1302";
const UPLOADER_ID = "018f0000-0000-7000-8000-0000000c00aa";

/**
 * A hotel as `GET /hotels-admin/hotels` returns it to a reader of the internal notes (the Hotel team,
 * the Super Admin); override for the other states.
 */
export function hotelStaffViewFixture(
  overrides: Partial<HotelStaffNotesView> = {},
): HotelStaffNotesView {
  return {
    id: HOTEL_ID,
    destinationId: DESTINATION_ID,
    name: "The Lakeside Palace",
    slug: "the-lakeside-palace",
    brand: null,
    starCategory: "5",
    address: null,
    latitude: null,
    longitude: null,
    descriptionClient: null,
    website: null,
    status: "active",
    demoVisible: false,
    publicShowcase: false,
    internalRating: null,
    internalNotes: null,
    totalRooms: 120,
    streetViewRef: null,
    lastVerifiedAt: null,
    facilities: null,
    ...hotelCatalogueFieldsFixture(),
    ...overrides,
  };
}

/** The D-178 catalogue fields as a hotel nobody has filled in yet carries them: every one null. */
export function hotelCatalogueFieldsFixture(): HotelCatalogueFields {
  return {
    parentGroup: null,
    nameAliases: null,
    locality: null,
    city: null,
    state: null,
    postalCode: null,
    mapsUrl: null,
    airportName: null,
    airportDistanceKm: null,
    airportDriveMinutes: null,
    railwayStationName: null,
    railwayDistanceKm: null,
    railwayDriveMinutes: null,
    cityCentreDistanceKm: null,
    cityCentreDriveMinutes: null,
    accessNotes: null,
    totalEventSpaceSqm: null,
    totalEventSpaceSqft: null,
    weddingBuyoutPolicy: null,
    minRoomsWithoutBuyout: null,
    minNights: null,
    parallelFunctions: null,
    bookingNotes: null,
    cuisines: null,
    isPureVegetarian: null,
    hasSeparateVegKitchen: null,
    servesAlcohol: null,
  };
}

/** The cuisine choices as `GET /hotels-admin/cuisine-options` returns them. */
export function hotelCuisineOptionsFixture(
  overrides: Partial<HotelCuisineOptionsView> = {},
): HotelCuisineOptionsView {
  return { options: ["Indian", "Continental", "Asian"], other: "Other", ...overrides };
}

/** A destination as a hotel's detail and the destination writes return it. */
export function destinationViewFixture(overrides: Partial<DestinationView> = {}): DestinationView {
  return {
    id: DESTINATION_ID,
    name: "Udaipur",
    slug: "udaipur",
    region: null,
    state: "Rajasthan",
    country: "India",
    description: null,
    bestSeason: null,
    gettingThere: null,
    status: "active",
    publicVisible: true,
    ...overrides,
  };
}

/** A destination as `GET /hotels-admin/destinations` lists it: the destination plus its hotel count. */
export function destinationListItemFixture(
  overrides: Partial<DestinationListItemView> = {},
): DestinationListItemView {
  return { ...destinationViewFixture(), hotelCount: 3, ...overrides };
}

/**
 * A hotel with its (empty) nested collections, as create / update / detail return it to a reader of
 * both restricted groups (the Hotel team, the Super Admin): the internal notes and the contacts.
 */
export function hotelStaffDetailViewFixture(
  overrides: Partial<HotelStaffDetailFullView> = {},
): HotelStaffDetailFullView {
  return {
    ...hotelStaffViewFixture(),
    destination: destinationViewFixture(),
    rooms: [],
    venues: [],
    contacts: [],
    ...overrides,
  };
}

/**
 * The same hotel as a reader of neither restricted group gets it (Finance, Creative; D-171): no internal
 * rating, notes or contacts at all, not even as null.
 */
export function hotelProfileDetailFixture(
  overrides: Partial<HotelStaffDetailView> = {},
): HotelStaffDetailView {
  const {
    internalRating: _rating,
    internalNotes: _notes,
    contacts: _contacts,
    ...profile
  } = hotelStaffDetailViewFixture();
  return { ...profile, ...overrides };
}

/** A room category as the staff hotel detail nests it; its D-178 fields not given yet. */
export function roomCategoryViewFixture(
  overrides: Partial<RoomCategoryView> = {},
): RoomCategoryView {
  return {
    id: ROOM_ID,
    hotelId: HOTEL_ID,
    name: "Deluxe Lake View",
    roomCount: 20,
    maxOccupancy: 3,
    sizeSqm: 45,
    facilities: ["wifi", "minibar"],
    description: null,
    unitType: null,
    viewLabel: null,
    bedConfiguration: null,
    sizeSqft: null,
    ...overrides,
  };
}

/** A venue as the staff hotel detail nests it: indoor, its other D-178 fields not given yet. */
export function venueViewFixture(overrides: Partial<VenueView> = {}): VenueView {
  return {
    id: VENUE_ID,
    hotelId: HOTEL_ID,
    name: "Grand Ballroom",
    venueType: "ballroom",
    isIndoor: true,
    areaSqm: 500,
    capacityBanquet: 300,
    capacityTheatre: 400,
    capacityReception: 500,
    facilities: ["stage", "AV"],
    description: null,
    setting: "indoor",
    areaSqft: null,
    lengthM: null,
    widthM: null,
    ceilingHeightM: null,
    prefunctionAreaSqm: null,
    prefunctionAreaSqft: null,
    otherLayouts: null,
    capacityNotes: null,
    ...overrides,
  };
}

/** A hotel contact as the staff hotel detail nests it (RESTRICTED-CONTACT), its phone in E.164. */
export function hotelContactViewFixture(
  overrides: Partial<HotelContactView> = {},
): HotelContactView {
  return {
    id: CONTACT_ID,
    hotelId: HOTEL_ID,
    name: "Priya Sharma",
    roleTitle: "Events Manager",
    phone: "+911234567801",
    email: "priya@lakeside.example",
    isPrimary: true,
    ...overrides,
  };
}

/** A rate item as a card nests it; a client-visible indicative range ₹16,000–24,000 per night. */
export function rateItemViewFixture(overrides: Partial<RateItemView> = {}): RateItemView {
  return {
    id: RATE_ITEM_ID,
    rateCardId: RATE_CARD_ID,
    itemType: "room_rate",
    roomCategoryId: null,
    venueId: null,
    amount: { minor: 1600000, currency: "INR" },
    amountMax: { minor: 2400000, currency: "INR" },
    isIndicative: true,
    unit: "per_night",
    minQuantity: null,
    inclusionsText: null,
    clientVisible: true,
    ...overrides,
  };
}

/** A rate card as `GET …/rate-cards` returns it (draft, with one item). */
export function rateCardViewFixture(overrides: Partial<RateCardView> = {}): RateCardView {
  return {
    id: RATE_CARD_ID,
    hotelId: HOTEL_ID,
    name: "Wedding season 2027",
    validFrom: null,
    validTo: null,
    currency: "INR",
    status: "draft",
    verificationId: null,
    source: null,
    internalNotes: null,
    items: [rateItemViewFixture()],
    ...overrides,
  };
}

/** A verification record as `GET …/verifications` returns it (a verified "rates" group). */
export function verificationViewFixture(
  overrides: Partial<VerificationView> = {},
): VerificationView {
  return {
    id: VERIFICATION_ID,
    hotelId: HOTEL_ID,
    fieldGroup: "rates",
    verifiedAt: "2026-11-01T09:00:00Z",
    verifiedBy: null,
    source: "phone",
    status: "verified",
    nextDueAt: null,
    notes: null,
    ...overrides,
  };
}

/** A previous-wedding reference as `GET …/wedding-references` returns it: internal, no consent yet. */
export function weddingReferenceFixture(
  overrides: Partial<WeddingReferenceView> = {},
): WeddingReferenceView {
  return {
    id: REFERENCE_ID,
    hotelId: HOTEL_ID,
    projectId: null,
    eventYear: 2024,
    guestCount: 320,
    descriptionClient: "A three-day lakeside celebration",
    clientVisible: false,
    consentDocumentId: null,
    createdAt: "2026-11-01T09:00:00Z",
    ...overrides,
  };
}

/** A media asset as `GET /media` returns it (staff view); a scanned-clean, internal-only photo. */
export function mediaAssetFixture(overrides: Partial<MediaAssetView> = {}): MediaAssetView {
  return {
    id: "018f0000-0000-7000-8000-0000000c0a01",
    ownerType: "hotel",
    ownerId: HOTEL_ID,
    kind: "image",
    mimeType: "image/jpeg",
    sizeBytes: 1024,
    scanStatus: "clean",
    caption: "Lobby at dusk",
    sortOrder: 0,
    visibility: "internal",
    rightsStatus: "consent_required",
    consentSourceProjectId: null,
    consentDocumentId: null,
    uploadedBy: UPLOADER_ID,
    purpose: null,
    subjectType: null,
    subjectId: null,
    createdAt: "2026-11-01T09:00:00Z",
    ...overrides,
  };
}
