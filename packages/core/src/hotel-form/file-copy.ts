import {
  capSizeText,
  contentKindFamilies,
  fileSizeText,
  spokenList,
} from "../schemas/content-kind-words";
import type { ContentKind } from "../schemas/content-kinds";
import {
  HOTEL_FORM_FILE_SLOT_RULES,
  hotelFormSlotKinds,
  isHotelFormPhotoSlot,
  type HotelFormFileSlot,
} from "../schemas/hotel-form-files";

/*
 * The words of the hotel form's upload fields (D-197; plan §4.5): each slot's name, what it takes as the
 * API checks it (read from the slot rules), and every state a file can be in. Shared by the public form's
 * sections and the staff review's file list, until the public site's i18n arrives.
 */

/** Each slot's name: the field's legend on the form, and the group's heading in the staff review. */
export const HOTEL_FORM_FILE_SLOT_NAMES: Readonly<Record<HotelFormFileSlot, string>> = {
  fact_sheet: "Property fact sheet",
  food_menu: "Food menu",
  beverage_menu: "Liquor and beverage menu",
  floor_plan: "Floor plans",
  photo_property: "Photos of the property",
  photo_room: "Photos of this room category",
  photo_venue: "Photos of this venue",
  photo_dining: "Photos of dining",
};

/** What a slot is for, before what it takes; none for the slots whose name says it. */
const SLOT_PURPOSE: Readonly<Partial<Record<HotelFormFileSlot, string>>> = {
  fact_sheet: "Your fact sheet, and a capacity chart if you have one.",
  food_menu: "With rates, if you can share them.",
  beverage_menu: "Liquor, mocktails and soft drinks, with rates if you can share them.",
  floor_plan: "Of the property, its venues or its rooms.",
  photo_dining: "Restaurants, bars and private dining.",
};

/** "PDF up to 20 MB, or PowerPoint up to 25 MB": a slot's kinds grouped by their cap. */
function capGroupsText(slot: HotelFormFileSlot): string {
  const byCap = new Map<number, ContentKind[]>();
  for (const kind of hotelFormSlotKinds(slot)) {
    const cap = HOTEL_FORM_FILE_SLOT_RULES[slot].caps[kind];
    if (cap === undefined) continue;
    byCap.set(cap, [...(byCap.get(cap) ?? []), kind]);
  }
  return [...byCap]
    .map(([cap, kinds]) => `${spokenList(contentKindFamilies(kinds))} up to ${capSizeText(cap)}`)
    .join(", or ");
}

/**
 * What a slot takes, as its field's help says it: its purpose, its kinds and caps, how many it holds, and
 * for photos that large ones are made smaller first.
 *
 * @example
 * hotelFormSlotTakes("fact_sheet");
 * // "Your fact sheet, and a capacity chart if you have one. PDF up to 20 MB, or PowerPoint up to 25 MB. Up to 2 files."
 */
export function hotelFormSlotTakes(slot: HotelFormFileSlot): string {
  const rule = HOTEL_FORM_FILE_SLOT_RULES[slot];
  const isPhoto = isHotelFormPhotoSlot(slot);
  const count = `Up to ${rule.maxLive} ${isPhoto ? "photos" : "files"}${rule.perRow ? " for each" : ""}.`;
  const purpose = SLOT_PURPOSE[slot];
  return [
    purpose,
    `${capGroupsText(slot)}.`,
    count,
    isPhoto ? HOTEL_FORM_FILE_COPY.photosMadeSmaller : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/** The words of the upload fields and their files. */
export const HOTEL_FORM_FILE_COPY = {
  choose: "Choose files",
  choosePhotos: "Choose photos",
  empty: "Nothing sent yet.",
  full: (max: number, isPhoto: boolean) =>
    `This holds ${max} ${isPhoto ? "photos" : "files"}. Remove one to add another.`,
  photosMadeSmaller: "Large photos are made smaller on this device before they are sent.",
  detail: (bytes: number, family: string | null) =>
    family ? `${fileSizeText(bytes)} · ${family}` : fileSizeText(bytes),
  states: {
    queued: "In line",
    preparing: "Getting ready",
    sending: (percent: number) => `Sending ${percent}%`,
    checking: "Checking",
    waiting: "Waiting to try again",
    kept: "Kept",
    refused: "Not accepted",
    unfinished: "Not finished",
  },
  checkingNote: "Sent. AMPM's checks are looking at it.",
  waitingNote: (seconds: number) =>
    `The server is busy. This file is sent again in ${seconds} seconds.`,
  unfinishedYours:
    "This file was not finished. Choose it again; this one leaves the form by itself.",
  unfinishedTheirs: "A colleague is sending this file.",
  sentBy: (name: string) => `Sent by ${name}`,
  needsCode: "Your session ended. Enter a new code, then try again.",
  failed: "This file could not be sent. Check your connection and try again.",
  tooManyChosen: (room: number) =>
    room === 1
      ? "This field has room for 1 more file."
      : `This field has room for ${room} more files.`,
  notTaken: (families: string) => `This field takes ${families}.`,
  tooLarge: (cap: string) => `This file is over the ${cap} limit for this field.`,
  photosOf: (name: string) => `Photos of ${name}`,
  roomPhotos: "Photos of room categories",
  venuePhotos: "Photos of venues",
  photoCount: (count: number) => (count === 1 ? "1 photo" : `${count} photos`),
  filesHeading: "Files",
  caption: "Caption",
  captionSaved: (name: string) => `Caption saved for ${name}`,
  remove: "Remove",
  removeNamed: (name: string) => `Remove ${name}`,
  replace: "Replace",
  replaceNamed: (name: string) => `Replace ${name} with another file`,
  retry: "Try again",
  retryNamed: (name: string) => `Send ${name} again`,
  dismiss: "Dismiss",
  dismissNamed: (name: string) => `Dismiss ${name}`,
  kept: (name: string) => `${name} kept`,
  removed: (name: string) => `${name} removed`,
  refusedNamed: (name: string) => `${name} not accepted`,
} as const;
