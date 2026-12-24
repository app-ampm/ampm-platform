import type { ServiceAgreementClientView } from "@ampm/core";

const STAMP = "2026-11-01T10:00:00.000Z";

/** Planning the whole wedding for a fee, sent to the client and not accepted yet. */
export const agreementFixture = (
  over: Partial<ServiceAgreementClientView> = {},
): ServiceAgreementClientView => ({
  id: "018f0000-0000-7000-8000-0000000000d7",
  serviceKey: "full_management",
  serviceName: "Full management",
  category: "full_management",
  hotelEnquiryId: null,
  projectId: null,
  scopeText: "Every function, from the first call to the last guest",
  fee: { minor: 15_000_000, currency: "INR" },
  feeStructure: "milestones",
  termsVersion: null,
  status: "sent",
  acceptedAt: null,
  createdAt: STAMP,
  updatedAt: STAMP,
  ...over,
});
