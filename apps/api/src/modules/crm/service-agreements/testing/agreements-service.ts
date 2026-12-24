import { vi } from "vitest";
import type { StaffRole } from "@ampm/policy";

import type { Access } from "../../../../common/request-context.js";
import { PrismaService } from "../../../../db/prisma.service.js";
import { Prisma } from "../../../../generated/prisma/client.js";
import { AuditService } from "../../../../policy/audit.service.js";
import { PrincipalService } from "../../../../policy/principal.service.js";
import type { Principal } from "../../../../policy/principal.types.js";
import { EnquiryLookupService } from "../../../consultancy/enquiry-lookup.service.js";
import type { WeddingAbout } from "../../../projects/wedding-about.service.js";
import {
  type AgreementRow,
  type AgreementWriteData,
  ServiceAgreementsRepository,
} from "../service-agreements.repository.js";
import { ServiceAgreementsService } from "../service-agreements.service.js";
import type { AgreementNotices } from "../agreement-notices.js";

/** An agreement still in draft, for a client's enquiry; override any field through `over`. */
export function makeRow(over: Partial<AgreementRow> = {}): AgreementRow {
  return {
    id: "agr-1",
    accountId: "acc-1",
    projectId: null,
    serviceTypeId: "st-1",
    hotelEnquiryId: "enq-1",
    scopeText: "Negotiate rates and block for the February wedding.",
    feeAmount: new Prisma.Decimal("25000"),
    feeStructure: "fixed",
    currency: "INR",
    termsVersion: "v1",
    status: "draft",
    acceptedAt: null,
    acceptedByUserId: null,
    documentId: null,
    createdBy: "sales-1",
    createdAt: new Date("2026-11-05T00:00:00Z"),
    updatedAt: new Date("2026-11-05T00:00:00Z"),
    serviceType: {
      serviceKey: "negotiation",
      name: "Rate negotiation",
      category: "hotel_assistance",
    },
    ...over,
  };
}

/** Sales, unless other roles are given. */
export function staff(roles: StaffRole[] = ["SM"], userId = "sales-1"): Principal {
  return {
    type: "staff",
    userId,
    name: "S",
    email: null,
    phone: null,
    status: "active",
    lastLoginAt: null,
    memberships: [],
    roles,
  };
}

/** The reach of someone who may change every agreement. */
export const access: Access = { key: "crm.service_agreements.update", scope: "all" };

/** The service over stand-ins that answer for `row`, and those stand-ins to look into. */
export function build(row: AgreementRow = makeRow()) {
  const repo = {
    accountExists: vi.fn(async () => true),
    serviceTypeCategory: vi.fn(async (): Promise<string | null> => "hotel_assistance"),
    create: vi.fn(async (_data: AgreementWriteData) => row),
    findByIdInScope: vi.fn(async () => row),
    findByIdForAccount: vi.fn(async () => row),
    updateTerms: vi.fn(async () => undefined),
    updateStatus: vi.fn(async () => 1),
    accountClientUserIds: vi.fn(async () => ["client-user-1", "client-user-2"]),
    hasActiveForEnquiry: vi.fn(async () => true),
  };
  const prisma = { $transaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}) };
  const audit = { record: vi.fn(async () => undefined) };
  const principals = { invalidateEntitlements: vi.fn((_userId: string) => undefined) };
  // Resolves to makeRow()'s default account, so the happy-path create passes the ownership check.
  const enquiryLookup = {
    ownerOf: vi.fn(async (): Promise<{ accountId: string; projectId: string | null } | null> => ({
      accountId: "acc-1",
      projectId: null,
    })),
  };
  const weddings = { joinedBy: vi.fn(async () => "wed-1") };
  const notices = { sent: vi.fn(async () => undefined), accepted: vi.fn(async () => undefined) };
  const service = new ServiceAgreementsService(
    repo as unknown as ServiceAgreementsRepository,
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    principals as unknown as PrincipalService,
    enquiryLookup as unknown as EnquiryLookupService,
    notices as unknown as AgreementNotices,
    weddings as unknown as WeddingAbout,
  );
  return { service, repo, audit, principals, enquiryLookup, notices, weddings };
}
