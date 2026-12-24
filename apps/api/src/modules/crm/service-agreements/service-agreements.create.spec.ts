import { describe, expect, it } from "vitest";

import { access, build, staff } from "./testing/agreements-service.js";

describe("ServiceAgreementsService.create", () => {
  it("rejects an unknown or inactive service type (validation, not a dangling FK)", async () => {
    const { service, repo } = build();
    repo.serviceTypeCategory.mockResolvedValueOnce(null);
    await expect(
      service.create(staff(), access, {
        accountId: "acc-1",
        serviceTypeId: "nope",
        hotelEnquiryId: null,
        scopeText: "x",
        fee: { minor: 2500000, currency: "INR" },
        feeStructure: "fixed",
        termsVersion: null,
      }),
    ).rejects.toMatchObject({ code: "validation_failed" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("creates a draft and audits it, storing the fee as a rupee decimal", async () => {
    const { service, repo, audit } = build();
    await service.create(staff(), access, {
      accountId: "acc-1",
      serviceTypeId: "st-1",
      hotelEnquiryId: "enq-1",
      scopeText: "Negotiate rates.",
      fee: { minor: 2500000, currency: "INR" },
      feeStructure: "fixed",
      termsVersion: "v1",
    });
    expect(repo.create).toHaveBeenCalledOnce();
    const data = repo.create.mock.calls[0]?.[0];
    expect(data?.feeAmount.toNumber()).toBe(25000);
    expect(audit.record).toHaveBeenCalledOnce();
  });

  it("rejects an unknown account (a bad id is a validation error, not a dangling FK)", async () => {
    const { service, repo } = build();
    repo.accountExists.mockResolvedValueOnce(false);
    await expect(
      service.create(staff(), access, {
        accountId: "ghost",
        serviceTypeId: "st-1",
        hotelEnquiryId: null,
        scopeText: "x",
        fee: { minor: 2500000, currency: "INR" },
        feeStructure: "fixed",
        termsVersion: null,
      }),
    ).rejects.toMatchObject({ code: "validation_failed" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("rejects an enquiry that belongs to another account (ownership mismatch, AC-05.7 defence)", async () => {
    const { service, repo, enquiryLookup } = build();
    enquiryLookup.ownerOf.mockResolvedValueOnce({ accountId: "acc-other", projectId: null });
    await expect(
      service.create(staff(), access, {
        accountId: "acc-1",
        serviceTypeId: "st-1",
        hotelEnquiryId: "enq-of-another-account",
        scopeText: "x",
        fee: { minor: 2500000, currency: "INR" },
        feeStructure: "fixed",
        termsVersion: null,
      }),
    ).rejects.toMatchObject({ code: "validation_failed" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("rejects a hotelEnquiryId that resolves to no live enquiry", async () => {
    const { service, repo, enquiryLookup } = build();
    enquiryLookup.ownerOf.mockResolvedValueOnce(null);
    await expect(
      service.create(staff(), access, {
        accountId: "acc-1",
        serviceTypeId: "st-1",
        hotelEnquiryId: "missing",
        scopeText: "x",
        fee: { minor: 2500000, currency: "INR" },
        feeStructure: "fixed",
        termsVersion: null,
      }),
    ).rejects.toMatchObject({ code: "validation_failed" });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("rejects a non-hotel-assistance agreement that carries an enquiry (without looking it up)", async () => {
    const { service, repo, enquiryLookup } = build();
    repo.serviceTypeCategory.mockResolvedValueOnce("design");
    await expect(
      service.create(staff(), access, {
        accountId: "acc-1",
        serviceTypeId: "st-design",
        hotelEnquiryId: "enq-1",
        scopeText: "x",
        fee: { minor: 2500000, currency: "INR" },
        feeStructure: "fixed",
        termsVersion: null,
      }),
    ).rejects.toMatchObject({ code: "validation_failed" });
    expect(enquiryLookup.ownerOf).not.toHaveBeenCalled();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("allows a hotel-assistance agreement with no enquiry (an active one grants the entitlement alone)", async () => {
    const { service, repo, enquiryLookup } = build();
    await service.create(staff(), access, {
      accountId: "acc-1",
      serviceTypeId: "st-1",
      hotelEnquiryId: null,
      scopeText: "Entitlement-granting agreement, no enquiry.",
      fee: { minor: 2500000, currency: "INR" },
      feeStructure: "fixed",
      termsVersion: null,
    });
    expect(repo.create).toHaveBeenCalledOnce();
    expect(enquiryLookup.ownerOf).not.toHaveBeenCalled();
  });
});

describe("the wedding a new agreement is for (D-347)", () => {
  const draft = (hotelEnquiryId: string | null) => ({
    accountId: "acc-1",
    serviceTypeId: "st-1",
    hotelEnquiryId,
    scopeText: "x",
    fee: { minor: 2500000, currency: "INR" as const },
    feeStructure: "fixed" as const,
    termsVersion: null,
  });

  it("is its enquiry's, even when that is none", async () => {
    const { service, repo, enquiryLookup, weddings } = build();
    enquiryLookup.ownerOf.mockResolvedValueOnce({ accountId: "acc-1", projectId: "wed-2" });
    await service.create(staff(), access, draft("enq-1"));
    await service.create(staff(), access, draft("enq-2"));
    expect(repo.create.mock.calls.map(([data]) => data.projectId)).toEqual(["wed-2", null]);
    expect(weddings.joinedBy).not.toHaveBeenCalled();
  });

  it("is the client's only one when it is about no enquiry", async () => {
    const { service, repo } = build();
    await service.create(staff(), access, draft(null));
    expect(repo.create.mock.calls[0]?.[0].projectId).toBe("wed-1");
  });
});
