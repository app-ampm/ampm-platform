import { describe, expect, it } from "vitest";

import { access, build, makeRow, staff } from "./testing/agreements-service.js";

describe("ServiceAgreementsService.updateTerms", () => {
  it("edits a draft's terms", async () => {
    const { service, repo } = build(makeRow({ status: "draft" }));
    await service.updateTerms(staff(), access, "agr-1", { scopeText: "New scope" });
    expect(repo.updateTerms).toHaveBeenCalledOnce();
  });

  it("refuses to edit terms once the agreement is past draft (immutable once shared)", async () => {
    const { service, repo } = build(makeRow({ status: "sent" }));
    await expect(
      service.updateTerms(staff(), access, "agr-1", { scopeText: "New scope" }),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(repo.updateTerms).not.toHaveBeenCalled();
  });
});

describe("ServiceAgreementsService.transition (hand-rolled machine)", () => {
  it("allows a defined move (draft → sent) and does not touch entitlements", async () => {
    const { service, repo, principals } = build(makeRow({ status: "draft" }));
    await service.transition(staff(), access, "agr-1", { status: "sent" });
    expect(repo.updateStatus).toHaveBeenCalledWith(
      "agr-1",
      "draft",
      expect.objectContaining({ status: "sent" }),
      "sales-1",
      expect.anything(),
    );
    expect(principals.invalidateEntitlements).not.toHaveBeenCalled();
  });

  it("tells the client once the agreement is sent, and no one on another move (D-203)", async () => {
    const sent = build(makeRow({ status: "draft" }));
    await sent.service.transition(staff(), access, "agr-1", { status: "sent" });
    expect(sent.notices.sent).toHaveBeenCalledOnce();
    const cancelled = build(makeRow({ status: "draft" }));
    await cancelled.service.transition(staff(), access, "agr-1", { status: "cancelled" });
    expect(cancelled.notices.sent).not.toHaveBeenCalled();
    expect(cancelled.notices.accepted).not.toHaveBeenCalled();
  });

  it("refuses an undefined move (draft → active) with a 409", async () => {
    const { service } = build(makeRow({ status: "draft" }));
    await expect(
      service.transition(staff(), access, "agr-1", { status: "active" }),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("never lets staff accept: only the client does, or a signed copy records it (D-135)", async () => {
    const { service, repo } = build(makeRow({ status: "sent" }));
    await expect(
      service.transition(staff(), access, "agr-1", { status: "accepted" }),
    ).rejects.toMatchObject({ code: "conflict", message: expect.stringMatching(/signed copy/) });
    expect(repo.updateStatus).not.toHaveBeenCalled();
  });

  it("refuses any move on a terminal agreement", async () => {
    const { service } = build(makeRow({ status: "completed" }));
    await expect(
      service.transition(staff(), access, "agr-1", { status: "cancelled" }),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("AC-32.4: busts the entitlement cache for every account client user when activating (accepted → active)", async () => {
    const { service, principals } = build(makeRow({ status: "accepted" }));
    await service.transition(staff(), access, "agr-1", { status: "active" });
    expect(principals.invalidateEntitlements).toHaveBeenCalledWith("client-user-1");
    expect(principals.invalidateEntitlements).toHaveBeenCalledWith("client-user-2");
  });

  it("busts the entitlement cache when leaving active (active → completed)", async () => {
    const { service, principals } = build(makeRow({ status: "active" }));
    await service.transition(staff(), access, "agr-1", { status: "completed" });
    expect(principals.invalidateEntitlements).toHaveBeenCalledTimes(2);
  });

  it("fails cleanly (409) when the row moved underneath a concurrent transition (CAS miss)", async () => {
    const { service, repo, principals } = build(makeRow({ status: "accepted" }));
    repo.updateStatus.mockResolvedValueOnce(0); // another transaction already moved it
    await expect(
      service.transition(staff(), access, "agr-1", { status: "active" }),
    ).rejects.toMatchObject({ code: "conflict" });
    // No entitlement bust on a lost race.
    expect(principals.invalidateEntitlements).not.toHaveBeenCalled();
  });
});

describe("ServiceAgreementsService.accept (client path)", () => {
  it("moves a sent agreement to accepted, records who accepted and tells AMPM (D-265)", async () => {
    const { service, repo, notices } = build(makeRow({ status: "sent" }));
    await service.accept(makeRow({ status: "sent" }), "client-user-1");
    expect(repo.updateStatus).toHaveBeenCalledWith(
      "agr-1",
      "sent",
      expect.objectContaining({ status: "accepted", acceptedByUserId: "client-user-1" }),
      "client-user-1",
      expect.anything(),
    );
    expect(notices.accepted).toHaveBeenCalledOnce();
  });

  it("refuses to accept an agreement that was not sent", async () => {
    const { service, notices } = build();
    await expect(
      service.accept(makeRow({ status: "draft" }), "client-user-1"),
    ).rejects.toMatchObject({ code: "conflict" });
    expect(notices.accepted).not.toHaveBeenCalled();
  });
});

describe("ServiceAgreementsService.hasActiveForEnquiry", () => {
  it("delegates the AC-05.7 gate query to the repository", async () => {
    const { service, repo } = build();
    await expect(service.hasActiveForEnquiry("enq-1")).resolves.toBe(true);
    expect(repo.hasActiveForEnquiry).toHaveBeenCalledWith("enq-1");
  });
});
