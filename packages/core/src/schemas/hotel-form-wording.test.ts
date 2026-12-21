import { describe, expect, it } from "vitest";
import type { z } from "zod";

import {
  hotelFormCodeRequest,
  hotelFormMeUpdateRequest,
  hotelFormVerifyRequest,
} from "./hotel-form";
import { hotelFormCorrectionRequest } from "./hotel-form-declarations";
import { HOTEL_FORM_SECTION_DRAFTS } from "./hotel-form-sections";

/*
 * A hotel reads every refusal of its form on the field it typed in, so each one is a sentence of ours. The
 * schema library's own words ("Invalid input: expected number, received string") mean nothing to it.
 */

/** The library's own messages, whatever they are about. */
const LIBRARY_WORDS = /invalid|expected|received|too (big|small)|character\(s\)|unrecognized/i;

const ROW_ID = "0190a3b4-0000-7000-8000-0000000000c1";

/** The messages a schema gives for one input, the field named beside each. */
function messagesFor(schema: z.ZodType, at: string, input: unknown): string[] {
  const parsed = schema.safeParse(input);
  return parsed.success ? [] : parsed.error.issues.map((issue) => `${at}: ${issue.message}`);
}

/** Text a person can leave in a field, wrong in every way one allows. */
const TEXTS: readonly unknown[] = ["", " ", "abc", "24,5", "x".repeat(20_000), "\u0000"];
/** The numbers the page reads from what they type. */
const NUMBERS: readonly unknown[] = [-1, 0, 1.234, 1e9];

/** Every message a schema gives for a field left each wrong way. */
const messagesOf = (schema: z.ZodType, at: string, wrap: (typed: unknown) => unknown): string[] =>
  TEXTS.flatMap((typed) => messagesFor(schema, at, wrap(typed)));

const DRAFTS = HOTEL_FORM_SECTION_DRAFTS;
const inRow = (field: string) => (typed: unknown) => ({
  rows: [{ rowId: ROW_ID, name: "Row", [field]: typed }],
});

/** The fields a person types in, by section; a choice is picked from a list, so it is never mistyped. */
const TYPED_FIELDS: readonly (readonly [string, z.ZodType, (typed: unknown) => unknown])[] = [
  ...["name", "groupName", "street", "locality", "city", "postalCode", "mapsUrl", "website"].map(
    (field) => [field, DRAFTS.property, (typed: unknown) => ({ [field]: typed })] as const,
  ),
  ...["accessNotes", "description", "facilitiesOther", "noLongerOffered"].map(
    (field) => [field, DRAFTS.property, (typed: unknown) => ({ [field]: typed })] as const,
  ),
  ...["name", "km", "minutes"].map(
    (field) =>
      [
        `airport ${field}`,
        DRAFTS.property,
        (typed: unknown) => ({ airport: { [field]: typed } }),
      ] as const,
  ),
  ...["name", "role", "phone", "email"].map(
    (field) =>
      [
        `contact ${field}`,
        DRAFTS.contact,
        (typed: unknown) => ({ contacts: [{ [field]: typed }] }),
      ] as const,
  ),
  ["totalRooms", DRAFTS.rooms, (totalRooms) => ({ totalRooms })],
  ...["name", "roomCount", "maxOccupancy", "viewLabel", "bedConfiguration", "notes"].map(
    (field) => [`room ${field}`, DRAFTS.rooms, inRow(field)] as const,
  ),
  ["room size", DRAFTS.rooms, (value) => inRow("size")({ unit: "sqft", value })],
  ...["name", "seated", "floating", "theatre", "lengthM", "widthM", "ceilingHeightM", "notes"].map(
    (field) => [`venue ${field}`, DRAFTS.venues, inRow(field)] as const,
  ),
  ["venue area", DRAFTS.venues, (value) => inRow("area")({ unit: "sqm", value })],
  ["seated range", DRAFTS.venues, (min) => inRow("seated")({ min, max: 300 })],
  ["layout name", DRAFTS.venues, (layout) => inRow("otherLayouts")([{ layout, max: 10 }])],
  ["layout guests", DRAFTS.venues, (max) => inRow("otherLayouts")([{ layout: "U-shape", max }])],
  ["totalEventSpace", DRAFTS.venues, (value) => ({ totalEventSpace: { unit: "sqm", value } })],
  ...["minRoomsWithoutBuyout", "minNights", "notes"].map(
    (field) => [field, DRAFTS.booking_terms, (typed: unknown) => ({ [field]: typed })] as const,
  ),
  ["cuisines", DRAFTS.food_beverage, (typed) => ({ cuisines: [typed] })],
  ["cuisinesOther", DRAFTS.food_beverage, (typed) => ({ cuisinesOther: typed })],
  ["factSheetAsOf", DRAFTS.fact_sheet_media, (typed) => ({ factSheetAsOf: typed })],
];

/** A typed field holds text; the number fields are also given the numbers the page reads from it. */
const takesNumbers = (at: string): boolean =>
  /km|minutes|Rooms|roomCount|maxOccupancy|size|area|seated|floating|theatre|M$|guests|Space|minNights|Buyout/.test(
    at,
  );

describe("the hotel form's refusals", () => {
  it.each(TYPED_FIELDS)("say what to do with %s, in our own words", (at, schema, wrap) => {
    const typed = takesNumbers(at) ? [...TEXTS, ...NUMBERS] : TEXTS;
    const messages = typed.flatMap((value) => messagesFor(schema, at, wrap(value)));
    expect(messages.filter((message) => LIBRARY_WORDS.test(message))).toEqual([]);
  });

  it("are ours on the details, the code and a correction too", () => {
    const details = { token: "hfl_x", mobile: "98765 43210", noticeVersion: "v", fullName: "Asha" };
    const messages = [
      ...messagesOf(hotelFormCodeRequest, "fullName", (fullName) => ({
        ...details,
        designation: "Manager",
        fullName,
      })),
      ...messagesOf(hotelFormCodeRequest, "mobile", (mobile) => ({
        ...details,
        designation: "Manager",
        mobile,
      })),
      ...messagesOf(hotelFormCodeRequest, "designation", (designation) => ({
        ...details,
        designation,
      })),
      ...messagesOf(hotelFormMeUpdateRequest, "own name", (fullName) => ({ fullName })),
      ...messagesOf(hotelFormVerifyRequest, "code", (oneTimeCode) => ({
        token: "hfl_x",
        challengeId: ROW_ID,
        oneTimeCode,
      })),
      ...messagesOf(hotelFormCorrectionRequest, "correction", (message) => ({ message })),
    ];
    expect(messages.filter((message) => LIBRARY_WORDS.test(message))).toEqual([]);
  });
});
