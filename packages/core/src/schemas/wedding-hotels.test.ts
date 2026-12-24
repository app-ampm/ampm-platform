import { describe, expect, it } from "vitest";

import {
  externalVenueCreateRequest,
  externalVenueUpdateRequest,
  VENUE_PHONE_REFUSAL,
  weddingHotelAddRequest,
  weddingHotelUpdateRequest,
} from "./wedding-hotels";
import { weddingProjectUpdateRequest } from "./wedding-projects";

const HOTEL = "0192f3a0-7d3e-7b1a-9c2f-0000000000b1";

describe("a wedding's hotels and venues, as requests carry them (D-311)", () => {
  it("fills in what a form may leave out, and keeps blank text as nothing", () => {
    expect(weddingHotelAddRequest.parse({ hotelId: HOTEL, role: "primary" })).toEqual({
      hotelId: HOTEL,
      role: "primary",
      notes: null,
    });
    expect(weddingHotelUpdateRequest.parse({ notes: "  " })).toEqual({ notes: null });
    expect(externalVenueCreateRequest.parse({ name: " Temple lawn ", address: "" })).toEqual({
      name: "Temple lawn",
      address: null,
      capacity: null,
      notes: null,
      contactName: null,
      contactPhone: null,
    });
  });

  it("stores a venue's phone in full, a landline or a mobile, and says so when it can't", () => {
    const phone = (contactPhone: string) => externalVenueUpdateRequest.safeParse({ contactPhone });
    expect(phone("0141-234 5678").data).toEqual({ contactPhone: "+911412345678" });
    expect(phone("98765 43210").data).toEqual({ contactPhone: "+919876543210" });
    // What is stored may be sent back as it is.
    expect(phone("+911412345678").data).toEqual({ contactPhone: "+911412345678" });
    expect(phone("").data).toEqual({ contactPhone: null });
    const refused = phone("ext 12").error?.issues[0];
    expect(refused).toMatchObject({ path: ["contactPhone"], message: VENUE_PHONE_REFUSAL });
  });

  it("refuses an empty change, a role that is none, and room for nobody", () => {
    expect(weddingHotelUpdateRequest.safeParse({}).success).toBe(false);
    expect(externalVenueUpdateRequest.safeParse({}).success).toBe(false);
    expect(weddingHotelUpdateRequest.safeParse({ role: "main" }).success).toBe(false);
    expect(externalVenueUpdateRequest.safeParse({ capacity: 0 }).success).toBe(false);
  });

  it("leaves the hotel out of the wedding's own edit: it is changed on the list of hotels", () => {
    expect(weddingProjectUpdateRequest.safeParse({ primaryHotelId: HOTEL }).success).toBe(false);
  });
});
