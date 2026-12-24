import { describe, expect, it } from "vitest";
import type { z } from "zod";

import { functionTypeCreateRequest, functionTypeKeyFor } from "./function-types";
import {
  clientFunction,
  clientFunctionDetail,
  programmeItemCreateRequest,
  programmeItemUpdateRequest,
  timesFault,
  weddingFunctionCreateRequest,
  weddingFunctionLogisticsRequest,
  weddingFunctionLookRequest,
  weddingFunctionUpdateRequest,
} from "./wedding-functions";

const TYPE = "0192f3a0-7d3e-7b1a-9c2f-0000000000b1";
const PLACE = "0192f3a0-7d3e-7b1a-9c2f-0000000000b2";
const LEAST = { functionTypeId: TYPE, name: "Sangeet", functionDate: "2027-11-20" };

/** The fields a request is refused on. */
const faulty = (schema: z.ZodType, body: object) =>
  (schema.safeParse(body).error?.issues ?? []).map((issue) => issue.path.join("."));

describe("a wedding's functions, as requests carry them", () => {
  it("needs a kind, a name and a day, and fills in the rest", () => {
    expect(weddingFunctionCreateRequest.parse({ ...LEAST, name: " Sangeet ", theme: "" })).toEqual({
      ...LEAST,
      startTime: null,
      endTime: null,
      venueKind: "tbd",
      hotelVenueId: null,
      externalVenueId: null,
      guestEstimate: null,
      theme: null,
      dressCode: null,
      logisticsNotes: null,
      internalNotes: null,
    });
    expect(faulty(weddingFunctionCreateRequest, {})).toEqual([
      "functionTypeId",
      "name",
      "functionDate",
    ]);
  });

  it("AC-07.5: names the field when the venue does not go with its kind", () => {
    const create = (venue: object) => faulty(weddingFunctionCreateRequest, { ...LEAST, ...venue });
    expect(create({ venueKind: "hotel_venue" })).toEqual(["hotelVenueId"]);
    expect(create({ venueKind: "external_venue", hotelVenueId: PLACE })).toEqual([
      "hotelVenueId",
      "externalVenueId",
    ]);
    expect(create({ venueKind: "tbd", externalVenueId: PLACE })).toEqual(["externalVenueId"]);
    expect(create({ venueKind: "tbd" })).toEqual([]);
    expect(create({ venueKind: "hotel_venue", hotelVenueId: PLACE })).toEqual([]);
    expect(create({ venueKind: "external_venue", externalVenueId: PLACE })).toEqual([]);
  });

  it("changes a venue whole: the place never without its kind", () => {
    const update = (body: object) => faulty(weddingFunctionUpdateRequest, body);
    expect(update({ hotelVenueId: PLACE })).toEqual(["venueKind"]);
    expect(update({ externalVenueId: null })).toEqual(["venueKind"]);
    expect(update({ venueKind: "hotel_venue" })).toEqual(["hotelVenueId"]);
    expect(update({ venueKind: "tbd" })).toEqual([]);
    expect(update({ theme: "Marigold" })).toEqual([]);
    expect(weddingFunctionUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("takes an end past midnight, and refuses one before its start or with none", () => {
    expect(timesFault("19:30", "01:00")).toBeNull();
    expect(timesFault("19:30", null)).toBeNull();
    const times = (startTime: string | null, endTime: string) =>
      faulty(weddingFunctionCreateRequest, { ...LEAST, startTime, endTime });
    expect(times("19:30", "18:00")).toEqual(["endTime"]);
    expect(times(null, "22:00")).toEqual(["endTime"]);
    expect(times("7:30 pm", "22:00")).toContain("startTime");
    // One of the two alone is weighed against what is stored, which only the API knows.
    expect(faulty(weddingFunctionUpdateRequest, { endTime: "18:00" })).toEqual([]);
    expect(faulty(weddingFunctionUpdateRequest, { startTime: "19:30", endTime: "18:00" })).toEqual([
      "endTime",
    ]);
  });

  it("gives creative the look and hospitality the logistics, and neither anything else", () => {
    expect(weddingFunctionLookRequest.parse({ dressCode: " Pastels " })).toEqual({
      dressCode: "Pastels",
    });
    expect(weddingFunctionLookRequest.safeParse({}).success).toBe(false);
    expect(weddingFunctionLookRequest.safeParse({ theme: "x", name: "y" }).success).toBe(false);
    expect(weddingFunctionLogisticsRequest.parse({ logisticsNotes: "" })).toEqual({
      logisticsNotes: null,
    });
    expect(
      weddingFunctionLogisticsRequest.safeParse({ logisticsNotes: "x", theme: "y" }).success,
    ).toBe(false);
    // Neither is a status: that has routes of its own.
    expect(weddingFunctionUpdateRequest.safeParse({ status: "cancelled" }).success).toBe(false);
  });

  it("leaves it to the writer's rights whether a line with nothing said is shared", () => {
    const line = programmeItemCreateRequest.parse({ startTime: "20:00", title: "First dance" });
    expect(line).toEqual({
      startTime: "20:00",
      endTime: null,
      title: "First dance",
      description: null,
    });
    expect(faulty(programmeItemCreateRequest, { title: "First dance" })).toEqual(["startTime"]);
    expect(faulty(programmeItemUpdateRequest, { startTime: "23:30", endTime: "00:15" })).toEqual(
      [],
    );
    expect(programmeItemUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("has nothing of the team's in what the family is sent", () => {
    const sent = Object.keys({ ...clientFunction.shape, ...clientFunctionDetail.shape });
    for (const field of ["logisticsNotes", "internalNotes", "readinessStatus"]) {
      expect(sent).not.toContain(field);
    }
    expect(Object.keys(clientFunctionDetail.shape.programme.element.shape)).not.toContain(
      "clientVisible",
    );
  });

  it("files a new kind of function under a key from its name", () => {
    expect(functionTypeKeyFor("After party")).toBe("after_party");
    expect(functionTypeKeyFor("2nd reception")).toBe("function_2nd_reception");
    expect(functionTypeCreateRequest.safeParse({ name: "!!!" }).success).toBe(false);
  });
});
