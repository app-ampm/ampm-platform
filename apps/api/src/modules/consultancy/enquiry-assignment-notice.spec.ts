import type { StaffRole } from "@ampm/policy";
import { describe, expect, it, vi } from "vitest";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import type { EnquiryRow } from "./enquiries.repository.js";
import { EnquiriesService } from "./enquiries.service.js";
import { NO_EXTRAS } from "./enquiry-insights.repository.js";
import type { EnquiryNotices } from "./enquiry-notices.js";
import { makeEnquiryRow } from "./enquiry.fixtures.js";

type Deps = ConstructorParameters<typeof EnquiriesService>;
const access: Access = { key: "consultancy.enquiries.read", scope: "all" };

function staff(roles: StaffRole[] = ["HT"]): Principal {
  return {
    type: "staff",
    userId: "staff-1",
    name: "S",
    email: null,
    phone: null,
    status: "active",
    lastLoginAt: null,
    memberships: [],
    roles,
  };
}

/** Only what updateStaffFields touches; every other dependency is unused here. */
function build(row: EnquiryRow) {
  const notices = { assigned: vi.fn(async () => undefined) };
  const unused = {};
  const deps = [
    { findByIdInScope: vi.fn(async () => row), updateStaffFields: vi.fn(async () => undefined) },
    unused,
    { $transaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}) },
    { record: vi.fn(async () => undefined) },
    unused,
    unused,
    unused,
    unused,
    { extrasOf: vi.fn(async () => NO_EXTRAS) },
    { warn: vi.fn() },
    { assertAssignable: vi.fn(async () => undefined) },
    notices as unknown as EnquiryNotices,
  ] as unknown as Deps;
  return { service: new EnquiriesService(...deps), notices };
}

describe("EnquiriesService.updateStaffFields — the assignment notice (Flow 2, D-203)", () => {
  it("tells a newly assigned owner", async () => {
    const { service, notices } = build(makeEnquiryRow({ assignedUserId: null }));
    await service.updateStaffFields(staff(), access, "enq-1", { assignedUserId: "ht-2" });
    expect(notices.assigned).toHaveBeenCalledWith("enq-1", "ht-2");
  });

  it("tells no one when staff take it themselves, re-save the owner, or change only notes", async () => {
    const cases: [string | null, { assignedUserId?: string; notesInternal?: string }][] = [
      [null, { assignedUserId: "staff-1" }],
      ["ht-2", { assignedUserId: "ht-2" }],
      [null, { notesInternal: "called the hotel" }],
    ];
    for (const [owner, request] of cases) {
      const { service, notices } = build(makeEnquiryRow({ assignedUserId: owner }));
      await service.updateStaffFields(staff(), access, "enq-1", request);
      expect(notices.assigned).not.toHaveBeenCalled();
    }
  });
});
