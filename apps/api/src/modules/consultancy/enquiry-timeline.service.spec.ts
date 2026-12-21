import { describe, expect, it, vi } from "vitest";
import {
  hotelEnquiryEventCreateRequest,
  type HotelEnquiryEventCreateRequest,
  type HotelEnquiryStatus,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import type { EnquiryEventRow, EnquiryEventWriteData } from "./enquiry-events.repository.js";
import { EnquiryTimeline } from "./enquiry-timeline.service.js";
import { makeEnquiryRow } from "./enquiry.fixtures.js";

const access: Access = { key: "consultancy.enquiries.update", scope: "all" };
const hotelTeam: Principal = {
  type: "staff",
  userId: "staff-1",
  name: "Hema",
  email: null,
  phone: null,
  status: "active",
  lastLoginAt: null,
  memberships: [],
  roles: ["HT"],
};
const NET_RATE = "Free, net rate 18,000";
const FOR_CLIENT = "Your dates are free.";

const entry = (over: Partial<HotelEnquiryEventCreateRequest>): HotelEnquiryEventCreateRequest =>
  hotelEnquiryEventCreateRequest.parse({
    eventType: "hotel_response",
    summary: NET_RATE,
    ...over,
  });

function build(status: HotelEnquiryStatus = "awaiting_hotel", options: { stuck?: boolean } = {}) {
  const row = makeEnquiryRow({ status });
  const saved: EnquiryEventWriteData[] = [];
  const events = {
    create: vi.fn(async (data: EnquiryEventWriteData): Promise<EnquiryEventRow> => {
      saved.push(data);
      return { ...data, id: `evt-${saved.length}`, createdAt: new Date() };
    }),
  };
  const findByIdInScope = vi.fn(async (): Promise<typeof row | null> => row);
  const audit = { record: vi.fn(async () => undefined) };
  const write = vi.fn(async () => {
    if (options.stuck) throw new Error("write failed");
  });
  const updated = vi.fn(async () => undefined);
  const warn = vi.fn();
  const transaction = vi.fn(async <T>(run: (tx: unknown) => Promise<T>): Promise<T> => run({}));
  const deps = [
    { findByIdInScope },
    events,
    { $transaction: transaction },
    audit,
    { write },
    { updated },
    { warn },
  ] as unknown as ConstructorParameters<typeof EnquiryTimeline>;
  const add = (request: HotelEnquiryEventCreateRequest) =>
    new EnquiryTimeline(...deps).add(hotelTeam, access, "enq-1", request);
  return { add, row, saved, audit, write, updated, warn, findByIdInScope, transaction };
}

describe("EnquiryTimeline: a hotel's reply (D-261)", () => {
  it("keeps the hotel's words to staff, even when the request says otherwise", async () => {
    const { add, saved, write, updated } = build();
    const event = await add(entry({ internalOnly: false }));
    expect(event).toMatchObject({ eventType: "hotel_response", internalOnly: true });
    expect(saved).toHaveLength(1);
    // Nothing for the client to read, so they are not told and the enquiry stays where it is.
    expect(updated).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it("writes the client's words apart, in the same transaction, and answers with the reply", async () => {
    const { add, saved, audit, transaction } = build();
    const event = await add(entry({ clientSummary: FOR_CLIENT }));
    expect(event.eventType).toBe("hotel_response");
    expect(saved.map((e) => [e.eventType, e.summary, e.internalOnly])).toEqual([
      ["hotel_response", NET_RATE, true],
      ["client_update", FOR_CLIENT, false],
    ]);
    expect(transaction).toHaveBeenCalledOnce();
    expect(audit.record).toHaveBeenCalledTimes(2);
  });

  it("moves a waiting enquiry to response received and tells the client once", async () => {
    const { add, row, write, updated } = build("awaiting_hotel");
    await add(entry({ clientSummary: FOR_CLIENT }));
    expect(write).toHaveBeenCalledExactlyOnceWith(
      row,
      { status: "response_received" },
      "response_received",
      null,
      "staff-1",
    );
    expect(updated).toHaveBeenCalledExactlyOnceWith("acc-1", "enq-1");
  });

  it("moves nothing when the enquiry was not waiting for the hotel", async () => {
    const { add, write, updated } = build("negotiating");
    await add(entry({ clientSummary: FOR_CLIENT }));
    expect(write).not.toHaveBeenCalled();
    expect(updated).toHaveBeenCalledOnce();
  });

  it("keeps the reply and tells the client even if the move cannot be written", async () => {
    const { add, saved, updated, warn } = build("awaiting_hotel", { stuck: true });
    await add(entry({ clientSummary: FOR_CLIENT }));
    expect(saved).toHaveLength(2);
    expect(updated).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith("consultancy.enquiry.reply_advance_failed", {
      enquiryId: "enq-1",
    });
  });
});

describe("EnquiryTimeline: the other entries", () => {
  it("keeps a negotiation note to staff and tells no one", async () => {
    const { add, updated } = build();
    const event = await add(entry({ eventType: "negotiation_note", internalOnly: false }));
    expect(event.internalOnly).toBe(true);
    expect(updated).not.toHaveBeenCalled();
  });

  it("shows the client an update written for them and tells them, moving nothing", async () => {
    const { add, write, updated } = build();
    const event = await add(entry({ eventType: "client_update", summary: FOR_CLIENT }));
    expect(event).toMatchObject({ summary: FOR_CLIENT, internalOnly: false });
    expect(updated).toHaveBeenCalledExactlyOnceWith("acc-1", "enq-1");
    expect(write).not.toHaveBeenCalled();
  });
});

describe("EnquiryTimeline: refusals", () => {
  it.each([
    ["a type the system records", { eventType: "status_change" } as const],
    ["a document, which nothing links yet", { documentId: "00000000-0000-7000-8000-000000000000" }],
  ])("refuses %s", async (_name, over) => {
    const { add, saved } = build();
    await expect(add(entry(over))).rejects.toMatchObject({ code: "validation_failed" });
    expect(saved).toHaveLength(0);
  });

  it("refuses a closed enquiry, whose history is done", async () => {
    const { add, saved, updated } = build("closed");
    await expect(add(entry({ clientSummary: FOR_CLIENT }))).rejects.toMatchObject({
      code: "conflict",
    });
    expect(saved).toHaveLength(0);
    expect(updated).not.toHaveBeenCalled();
  });

  it("answers not found for an enquiry outside the person's reach", async () => {
    const { add, saved, findByIdInScope } = build();
    findByIdInScope.mockResolvedValueOnce(null);
    await expect(add(entry({}))).rejects.toMatchObject({ code: "not_found" });
    expect(saved).toHaveLength(0);
  });
});
