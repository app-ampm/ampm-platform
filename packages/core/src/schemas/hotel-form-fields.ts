import { z } from "zod";

import { indiaDay } from "../dates";
import {
  INDIA_POSTAL_CODE,
  isGoogleMapsUrl,
  MAPS_URL_MAX_LENGTH,
  normalisePostalCode,
} from "../hotel-location";
import { HOTEL_PHONE_REFUSAL, normaliseHotelPhone } from "../hotel-phone";
import { hasAtMostDecimals } from "../hotel-units";
import { readHttpsWebsite, WEBSITE_MAX_LENGTH, type HttpsWebsiteProblem } from "../web-address";
import { storableJsonText, uuid } from "./common";
import { VENUE_CAPACITY_MAX } from "./hotel-rooms-venues";

/*
 * The fields of the hotel form's section drafts (D-190 §2; plan §5.1 and §5.3). A draft is lenient about
 * what is missing, never about what is there: every field may be absent or null, blank text is stored as
 * null, and a filled field keeps the catalogue's bounds and the form's rules (a Google Maps link, an https
 * website, a PIN, a phone in E.164, an area with its unit). A field that breaks its rule is refused on its
 * own path, so the page shows where; text is refused when jsonb could not store it (`storableJsonText`).
 * The merge (Slice 10) reads these values; units are converted there, never here.
 */

const tooLong = (max: number): string => `Use at most ${max} characters`;

/** What a field's rule makes of filled text: the value to keep, or the words it is refused with. */
type Reading = { readonly value: string } | { readonly refusal: string };

/**
 * Blank-or-read text: trimmed, at most `max` characters, blank as null, otherwise the value `read` keeps,
 * or refused with the words it gives.
 */
function readText(max: number, read: (text: string) => Reading) {
  return storableJsonText()
    .max(max, tooLong(max))
    .transform((text, ctx) => {
      if (text === "") return null;
      const reading = read(text);
      if ("value" in reading) return reading.value;
      ctx.addIssue({ code: "custom", message: reading.refusal });
      return z.NEVER;
    })
    .nullish();
}

/**
 * Blank-or-formatted text: trimmed, at most `max` characters, blank as null, otherwise what `normalise`
 * makes of it, or refused with `refusal` when it makes nothing.
 */
function formatted(max: number, normalise: (text: string) => string | null, refusal: string) {
  return readText(max, (text) => {
    const value = normalise(text);
    return value === null ? { refusal } : { value };
  });
}

/**
 * Free text of a draft: trimmed, at most `max` characters (the catalogue's bound for the column it goes
 * to), blank as null.
 *
 * @example
 * z.object({ locality: hotelFormText(255) }).parse({ locality: "  " }); // { locality: null }
 */
export function hotelFormText(max: number) {
  return formatted(max, (text) => text, tooLong(max));
}

/** A phone as typed, read into E.164 by the catalogue's rule (`normaliseHotelPhone`). */
export const hotelFormPhone = formatted(64, normaliseHotelPhone, HOTEL_PHONE_REFUSAL);

const EMAIL = z.email();

/** An email address, stored lower-case, at most 255 characters (as `hotel_contacts.email`). */
export const hotelFormEmail = formatted(
  255,
  (text) => {
    const email = text.toLowerCase();
    return EMAIL.safeParse(email).success ? email : null;
  },
  "Enter an email address such as name@hotel.example",
);

/** Why a PIN is refused: the words the catalogue's `postalCodeProblem` uses. */
export const HOTEL_FORM_PIN_REFUSAL = "A PIN code is 6 digits and does not start with 0";

/** India's PIN: 6 digits, the first not 0, the spaces people type inside it dropped. */
export const hotelFormPostalCode = formatted(
  16,
  (text) => {
    const pin = normalisePostalCode(text);
    return INDIA_POSTAL_CODE.test(pin) ? pin : null;
  },
  HOTEL_FORM_PIN_REFUSAL,
);

/** A Google Maps link (`isGoogleMapsUrl`): never fetched, so a short link is never resolved. */
export const hotelFormMapsUrl = formatted(
  MAPS_URL_MAX_LENGTH,
  (text) => (isGoogleMapsUrl(text) ? text : null),
  "Use an https Google Maps link",
);

/** Why a website is refused, by what is wrong with it. */
const WEBSITE_REFUSALS: Readonly<Record<HttpsWebsiteProblem, string>> = {
  not_https: "Use the hotel's https address, such as https://www.hotel.example",
  too_long: `Use an address of at most ${WEBSITE_MAX_LENGTH} characters, https:// included`,
};

/**
 * The hotel's official website, https only (`readHttpsWebsite`): typed without a scheme it reads as https,
 * and it is kept as the URL parser writes it, its host in punycode.
 */
export const hotelFormWebsite = readText(WEBSITE_MAX_LENGTH, (text) => {
  const reading = readHttpsWebsite(text);
  return "website" in reading
    ? { value: reading.website }
    : { refusal: WEBSITE_REFUSALS[reading.problem] };
});

const MONTH = /^20\d{2}-(?:0[1-9]|1[0-2])$/;
const MONTH_NAMES = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** "2026-09" of a month as people write one: "September 2026", "Sep 2026", "09/2026". Null for anything else. */
function monthOf(text: string): string | null {
  if (MONTH.test(text)) return text;
  const named = /^([a-z]{3,9})\.?,? (20\d{2})$/i.exec(text);
  const numbered = /^(\d{1,2})[/.-](20\d{2})$/.exec(text);
  const [, month = "", year = ""] = named ?? numbered ?? [];
  const position = named ? MONTH_NAMES.indexOf(month.slice(0, 3).toLowerCase()) + 1 : Number(month);
  const read = `${year}-${String(position).padStart(2, "0")}`;
  return MONTH.test(read) ? read : null;
}

/** A month, kept as `YYYY-MM`, from 2000 to 2099: when the fact sheet was last updated. */
export const hotelFormMonth = formatted(32, monthOf, "Give the month, such as September 2026");

/** What a month that has not come yet is refused with, as when a fact sheet was last updated. */
export const HOTEL_FORM_FUTURE_MONTH_REFUSAL = "That month has not come yet. Check the date.";

/**
 * Whether a month (`YYYY-MM`) has not come yet by India's calendar. Asked as an answer is typed and saved,
 * never as a stored one is read, so a saved draft always reads back.
 *
 * @example
 * isFutureMonth("2099-01", new Date()); // true
 */
export function isFutureMonth(month: string | null | undefined, now: Date): boolean {
  return typeof month === "string" && month > indiaDay(now).slice(0, 7);
}

/** A number that may have a decimal part, from 0 to `max`, or no answer, in words a hotel can act on. */
function decimal(max: number, places: 1 | 2, example: string) {
  return z
    .number({ error: `Enter a number, such as ${example}` })
    .min(0, "Use 0 or more")
    .max(max, `Use ${max} or less`)
    .refine((value) => hasAtMostDecimals(value, places), {
      error: `Use at most ${places === 1 ? "one decimal place" : "two decimal places"}, such as ${example}`,
    })
    .nullish();
}

/** A length in metres, 0 to `max`, to two decimal places, as the venue's columns hold it. */
export function hotelFormMetres(max: number) {
  return decimal(max, 2, "12.5");
}

/** A whole number from `min` to `max`, or no answer. */
export function hotelFormCount(min: number, max: number) {
  return z
    .number({ error: "Enter a number" })
    .int({ error: "Enter a whole number" })
    .min(min, `Use ${min} or more`)
    .max(max, `Use ${max} or less`)
    .nullish();
}

/** The unit an area is given in: square feet or square metres. */
export const hotelFormAreaUnit = z.enum(["sqft", "sqm"]);
export type HotelFormAreaUnit = z.infer<typeof hotelFormAreaUnit>;

/** The largest whole area in each unit a kind of space may give, as the catalogue's columns hold it. */
export interface HotelFormAreaLimits {
  readonly sqft: number;
  readonly sqm: number;
}

/** A room's size: `size_sqft` and `size_sqm` of `hotel_room_categories`. */
export const ROOM_AREA_LIMITS: HotelFormAreaLimits = { sqft: 1_000_000, sqm: 100_000 };

/** A venue's area or pre-function area, and the total event space: the venue and hotel columns. */
export const VENUE_AREA_LIMITS: HotelFormAreaLimits = { sqft: 10_000_000, sqm: 1_000_000 };

const areaValue = (max: number) =>
  z
    .number({ error: "Enter the area" })
    .int({ error: "Give the area as a whole number" })
    .min(0, "Use 0 or more")
    .max(max, `Use ${max} or less`);

/**
 * An area as the hotel gives it: a whole number and its unit, held as given and converted to the
 * catalogue's square metres at the merge (`sqmFromSqft`, Slice 10). A draft keeps a unit whose number is
 * not given yet, a half-filled pair that the section's completeness and the submit check name
 * (hotel-form-pairs.ts), so it never blocks the rest of the section's save.
 *
 * @example
 * hotelFormArea(ROOM_AREA_LIMITS).parse({ value: 450, unit: "sqft" });
 */
export function hotelFormArea(limits: HotelFormAreaLimits) {
  return z
    .discriminatedUnion("unit", [
      z.object({ unit: z.literal("sqft"), value: areaValue(limits.sqft).nullish() }).strict(),
      z.object({ unit: z.literal("sqm"), value: areaValue(limits.sqm).nullish() }).strict(),
    ])
    .nullish();
}
export type HotelFormArea = NonNullable<z.output<ReturnType<typeof hotelFormArea>>>;

const guests = z
  .number({ error: "Enter a number of guests" })
  .int("Give a whole number of guests")
  .min(0, "Use 0 or more")
  .max(VENUE_CAPACITY_MAX, `Use ${VENUE_CAPACITY_MAX} or less`);

/** A range of guests as a draft holds it: either end may not be given yet. */
export interface HotelFormRange {
  readonly min?: number | null | undefined;
  readonly max?: number | null | undefined;
}

/** Whether a range's two ends, where both are given, run from the fewest to the most. */
export function isRangeInOrder({ min, max }: HotelFormRange): boolean {
  return min === null || min === undefined || max === null || max === undefined || min <= max;
}

/**
 * A venue's seated or floating capacity: a number of guests, or a range as a minimum and a maximum
 * (`{ min, max }`). The merge keeps the maximum in the catalogue's capacity column and the range in its
 * `capacity_notes`. A draft keeps a range with one end not given yet, a half-filled pair that the
 * section's completeness and the submit check name (hotel-form-pairs.ts).
 *
 * @example
 * hotelFormCapacity.parse({ min: 250, max: 300 });
 */
export const hotelFormCapacity = z
  .union([guests, z.object({ min: guests.nullish(), max: guests.nullish() }).strict()], {
    error: "Give a number of guests, or a minimum and a maximum",
  })
  .refine((capacity) => typeof capacity === "number" || isRangeInOrder(capacity), {
    message: "The minimum is above the maximum",
    path: ["min"],
  })
  .nullish();
export type HotelFormCapacity = NonNullable<z.output<typeof hotelFormCapacity>>;

/**
 * A place a guest travels from (the airport, the railway station, the city centre): its name, the
 * distance in km to one decimal and the drive in minutes, as the catalogue's access columns.
 */
export const hotelFormAccessPoint = z
  .object({
    name: hotelFormText(255),
    km: decimal(999.9, 1, "24.5"),
    minutes: hotelFormCount(0, 600),
  })
  .strict()
  .nullish();

/**
 * A room or venue row's key: a UUID the page makes when the row is added, kept while it is renamed or
 * moved, so a photo (Slice 9) and the merge name the row and never its place in the list. Kept lower-case,
 * so two ids that differ only in case are one row's, which a section refuses twice.
 */
export const hotelFormRowId = uuid.transform((id) => id.toLowerCase());
