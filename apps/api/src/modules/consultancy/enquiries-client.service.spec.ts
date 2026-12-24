import type { Entitlements } from "@ampm/policy";
import { describe, expect, it, vi } from "vitest";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { EventBus } from "../../jobs/event-bus.js";
import type { AuditService } from "../../policy/audit.service.js";
import { ClientWeddingGate } from "../../policy/client-wedding-gate.js";
import type { PrincipalRepository } from "../../policy/principal.repository.js";
import type { Principal } from "../../policy/principal.types.js";
import { HotelsService } from "../hotels/hotels.service.js";
import type { EnquiryDraftsRepository } from "./enquiry-drafts.repository.js";
import { EnquiryCreator } from "./enquiry-creator.js";
import { EnquiriesClientService } from "./enquiries-client.service.js";
import { NO_CLIENT_EXTRAS, type EnquiryInsightsRepository } from "./enquiry-insights.repository.js";
import type { EnquiryNotices } from "./enquiry-notices.js";
import { EnquiryWithdrawal } from "./enquiry-withdrawal.js";
import { ProposalApprovals } from "./proposal-approvals.service.js";
import { EnquiryEventsRepository } from "./enquiry-events.repository.js";
import { EnquiriesRepository, type EnquiryRow } from "./enquiries.repository.js";

function makeRow(over: Partial<EnquiryRow> = {}): EnquiryRow {
  return {
    id: "enq-1",
    accountId: "acc-1",
    projectId: null,
    hotelId: "hot-1",
    requestedByUserId: "usr-1",
    assignedUserId: null,
    serviceAgreementId: null,
    status: "submitted",
    dateFrom: new Date("2027-02-14"),
    dateTo: new Date("2027-02-16"),
    datesFlexible: false,
    guestEstimate: 120,
    roomsRequired: 40,
    budgetAmountMin: null,
    budgetAmountMax: null,
    budgetCurrency: "INR",
    functionsSummary: null,
    contactPreference: null,
    notesClient: null,
    requestedServices: [],
    notesInternal: null,
    submittedAt: new Date(),
    closedAt: null,
    outcome: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  };
}

function entitlements(over: Partial<Entitlements> = {}): Entitlements {
  return {
    modules: ["hotel_assistance"],
    readOnlyModules: [],
    hotelReach: ["all_hotels"],
    financeReach: [],
    requestTypes: { wedding: [], account: [] },
    signInRefused: false,
    ...over,
  };
}

const NOBODY = {
  email: null,
  phone: null,
  status: "active",
  lastLoginAt: null,
  memberships: [],
} as const;

function client(type: "client" | "demo", ent: Entitlements): Principal {
  return { ...NOBODY, type, userId: "usr-1", name: "T", entitlements: ent };
}

const staff: Principal = {
  ...NOBODY,
  type: "staff",
  userId: "staff-1",
  name: "S",
  roles: ["HT"],
};

const request = {
  hotelId: "hot-1",
  dateFrom: "2099-02-14",
  dateTo: "2099-02-16",
  datesFlexible: false,
  guestEstimate: 120,
  roomsRequired: 40,
  budgetMin: null,
  budgetMax: null,
  functionsSummary: null,
  contactPreference: null,
  notesClient: null,
};

function build(overrides: Partial<Record<string, unknown>> = {}) {
  const enquiries = {
    accountIdForUser: vi.fn(async () => "acc-1"),
    findOpenForAccountHotel: vi.fn(async () => null as EnquiryRow | null),
    create: vi.fn(async () => makeRow()),
    findByIdForAccount: vi.fn(async () => makeRow()),
    updateNotesClient: vi.fn(async () => undefined),
    updateStatusFrom: vi.fn(async () => 1),
    listForAccount: vi.fn(async () => ({ rows: [], nextCursor: null })),
    ...overrides,
  };
  const events = {
    create: vi.fn(async () => undefined),
    listByEnquiry: vi.fn(async () => []),
  };
  const hotels = { requireHotelInReach: vi.fn(async () => undefined) };
  const bus = { emit: vi.fn(async () => undefined) };
  const prisma = { $transaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}) };
  const notices = { submitted: vi.fn(async () => undefined) };
  const insights = {
    hotelNamesInOrder: vi.fn(async () => ["Lake Pavilion"]),
    clientExtrasOf: vi.fn(async () => NO_CLIENT_EXTRAS),
    clientExtrasFor: vi.fn(async () => new Map()),
  };
  const audit = { record: vi.fn(async () => undefined) };
  const weddings = { weddingStates: async () => [] } as unknown as PrincipalRepository;
  const service = new EnquiriesClientService(
    enquiries as unknown as EnquiriesRepository,
    events as unknown as EnquiryEventsRepository,
    hotels as unknown as HotelsService,
    bus as unknown as EventBus,
    prisma as unknown as PrismaService,
    { warn: vi.fn() } as unknown as AppLogger,
    notices as unknown as EnquiryNotices,
    new EnquiryCreator(
      enquiries as unknown as EnquiriesRepository,
      events as unknown as EnquiryEventsRepository,
      notices as unknown as EnquiryNotices,
      prisma as unknown as PrismaService,
      {} as unknown as EnquiryDraftsRepository,
    ),
    new EnquiryWithdrawal(
      enquiries as unknown as EnquiriesRepository,
      events as unknown as EnquiryEventsRepository,
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      { enquiryClosed: vi.fn(async () => undefined) } as unknown as ProposalApprovals,
    ),
    insights as unknown as EnquiryInsightsRepository,
    new ClientWeddingGate(weddings),
  );
  return { service, enquiries, hotels, bus, events, notices, audit };
}

describe("EnquiriesClientService.requestAssistance", () => {
  it("is absence (404) for a staff principal — clients/demo only", async () => {
    await expect(build().service.requestAssistance(staff, request)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("is absence (404) for a client without the hotel_assistance module (trial/none)", async () => {
    const principal = client("client", entitlements({ modules: [] }));
    await expect(build().service.requestAssistance(principal, request)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("is absence (404) for a read-only hotel_assistance (lapsed) on a create", async () => {
    const principal = client("client", entitlements({ readOnlyModules: ["hotel_assistance"] }));
    await expect(build().service.requestAssistance(principal, request)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("routes a demo prospect to Sales and creates no enquiry (P-7, AC-03.4)", async () => {
    const { service, enquiries, bus } = build();
    const result = await service.requestAssistance(client("demo", entitlements()), request);
    expect(result).toEqual({ kind: "routed_to_sales" });
    expect(bus.emit).toHaveBeenCalledTimes(1);
    // Sales reads what was asked for on the lead, since there is no enquiry to open (D-250).
    expect(bus.emit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ requestNote: expect.stringMatching(/^Lake Pavilion\. .*guests/) }),
    );
    expect(enquiries.create).not.toHaveBeenCalled();
  });

  it.each(["client", "demo"] as const)("refuses a %s's passed stay (D-264)", async (type) => {
    const { service, enquiries, bus } = build();
    const past = { ...request, dateFrom: "2020-02-14" };
    const asked = service.requestAssistance(client(type, entitlements()), past);
    await expect(asked).rejects.toMatchObject({ details: [{ path: "dateFrom" }] });
    expect(enquiries.create).not.toHaveBeenCalled();
    expect(bus.emit).not.toHaveBeenCalled();
  });

  it("creates an enquiry for a subscriber and checks the hotel is in reach", async () => {
    const { service, enquiries, hotels } = build();
    const result = await service.requestAssistance(client("client", entitlements()), request);
    expect(result.kind).toBe("enquiry");
    expect(hotels.requireHotelInReach).toHaveBeenCalledOnce();
    expect(enquiries.create).toHaveBeenCalledOnce();
  });

  it("tells the Hotel team about a new enquiry, and only a new one (Flow 2, D-203)", async () => {
    const fresh = build();
    await fresh.service.requestAssistance(client("client", entitlements()), request);
    expect(fresh.notices.submitted).toHaveBeenCalledWith(makeRow().id);
    const again = build({ findOpenForAccountHotel: vi.fn(async () => makeRow()) });
    await again.service.requestAssistance(client("client", entitlements()), request);
    expect(again.notices.submitted).not.toHaveBeenCalled();
  });

  it("is idempotent: an existing open enquiry for the hotel is returned, not duplicated (AC-26)", async () => {
    const existing = makeRow({ id: "enq-existing" });
    const { service, enquiries } = build({
      findOpenForAccountHotel: vi.fn(async () => existing),
    });
    const result = await service.requestAssistance(client("client", entitlements()), request);
    expect(result).toEqual({
      kind: "enquiry",
      enquiry: expect.objectContaining({ id: "enq-existing" }),
    });
    expect(enquiries.create).not.toHaveBeenCalled();
  });

  it("never serialises an internal field onto the client view", async () => {
    const { service } = build();
    const result = await service.requestAssistance(client("client", entitlements()), request);
    if (result.kind !== "enquiry") throw new Error("expected an enquiry");
    expect(result.enquiry).not.toHaveProperty("notesInternal");
    expect(result.enquiry).not.toHaveProperty("accountId");
    expect(result.enquiry).not.toHaveProperty("assignedUserId");
    expect(result.enquiry).not.toHaveProperty("serviceAgreementId");
    expect(result.enquiry).not.toHaveProperty("requestedByUserId");
  });
});

describe("EnquiriesClientService.withdrawOwn (CP-09)", () => {
  it("closes an active enquiry withdrawn and records a client-visible status event", async () => {
    const { service, enquiries, events, audit } = build({
      findByIdForAccount: vi.fn(async () => makeRow({ status: "negotiating" })),
    });
    const result = await service.withdrawOwn(client("client", entitlements()), "enq-1");
    // §7 "any → closed", the client's clause (D-229): audited like every §7 move.
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "update",
        entityType: "hotel_enquiry",
        entityId: "enq-1",
        before: { status: "negotiating", outcome: null },
        after: { status: "closed", outcome: "withdrawn" },
      }),
      expect.anything(),
    );
    expect(enquiries.updateStatusFrom).toHaveBeenCalledWith(
      "enq-1",
      expect.arrayContaining(["submitted", "client_decision"]),
      expect.objectContaining({
        status: "closed",
        outcome: "withdrawn",
        closedAt: expect.any(Date),
      }),
      "usr-1",
      expect.anything(),
    );
    expect(events.create).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "status_change", internalOnly: false, summary: null }),
      "usr-1",
      expect.anything(),
    );
    expect(result).not.toHaveProperty("notesInternal");
  });

  it("is a 409 with no event when the guarded write moves 0 rows (a lost race)", async () => {
    const { service, events } = build({
      findByIdForAccount: vi.fn(async () => makeRow({ status: "negotiating" })),
      updateStatusFrom: vi.fn(async () => 0),
    });
    await expect(
      service.withdrawOwn(client("client", entitlements()), "enq-1"),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(events.create).not.toHaveBeenCalled();
  });

  it("refuses a closed enquiry (409) and a confirmed booking (409), writing nothing", async () => {
    const closed = build({
      findByIdForAccount: vi.fn(async () => makeRow({ status: "closed", outcome: "declined" })),
    });
    await expect(
      closed.service.withdrawOwn(client("client", entitlements()), "enq-1"),
    ).rejects.toMatchObject({ code: "conflict" });

    const confirmed = build({
      findByIdForAccount: vi.fn(async () => makeRow({ status: "confirmed" })),
    });
    await expect(
      confirmed.service.withdrawOwn(client("client", entitlements()), "enq-1"),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(confirmed.enquiries.updateStatusFrom).not.toHaveBeenCalled();
  });

  it("is absence (404) for the demo, whom §7 does not let withdraw, writing nothing", async () => {
    const { service, enquiries } = build();
    await expect(
      service.withdrawOwn(client("demo", entitlements()), "enq-1"),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(enquiries.updateStatusFrom).not.toHaveBeenCalled();
  });

  it("is absence (404) for an enquiry on another account", async () => {
    const { service } = build({ findByIdForAccount: vi.fn(async () => null) });
    await expect(
      service.withdrawOwn(client("client", entitlements()), "enq-x"),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("is absence (404) for a read-only hotel_assistance (lapsed) — withdraw is a write", async () => {
    const principal = client("client", entitlements({ readOnlyModules: ["hotel_assistance"] }));
    await expect(build().service.withdrawOwn(principal, "enq-1")).rejects.toMatchObject({
      code: "not_found",
    });
  });
});
