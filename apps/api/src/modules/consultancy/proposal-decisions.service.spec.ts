import { describe, expect, it, vi } from "vitest";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { EventBus } from "../../jobs/event-bus.js";
import { AuditService } from "../../policy/audit.service.js";
import { makeProposal } from "./proposal.fixtures.js";
import { ProposalDecisions } from "./proposal-decisions.service.js";
import { ProposalHistory } from "./proposal-history.js";
import { ProposalsRepository } from "./proposals.repository.js";

function build() {
  const proposals = { updateStatus: vi.fn(async () => 1) };
  const history = { answered: vi.fn(async () => undefined) };
  const prisma = { $transaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}) };
  const bus = { emit: vi.fn(async () => undefined) };
  const service = new ProposalDecisions(
    proposals as unknown as ProposalsRepository,
    history as unknown as ProposalHistory,
    prisma as unknown as PrismaService,
    { record: vi.fn(async () => undefined) } as unknown as AuditService,
    bus as unknown as EventBus,
    { warn: vi.fn() } as unknown as AppLogger,
  );
  return { service, proposals, history, bus };
}

describe("ProposalDecisions.decide", () => {
  it("accepts a shared proposal and records who decided", async () => {
    const { service, proposals, history } = build();
    const shared = makeProposal({ status: "shared" });
    await service.decide(shared, "client-1", "acc-1", { decision: "accepted" });
    expect(history.answered).toHaveBeenCalledWith(shared, { decision: "accepted" }, "client-1", {});
    expect(proposals.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ id: "prop-1", status: "shared" }),
      expect.objectContaining({ status: "accepted", decidedByUserId: "client-1" }),
      "client-1",
      expect.anything(),
    );
  });

  it("takes the client's yes until midnight in India on the offer's last day, and not after (D-282)", async () => {
    const offer = makeProposal({ status: "shared", validUntil: new Date("2026-12-25") });
    const acceptAt = (moment: string) => {
      vi.useFakeTimers({ now: new Date(moment), toFake: ["Date"] });
      return build().service.decide(offer, "client-1", "acc-1", { decision: "accepted" });
    };
    try {
      await expect(acceptAt("2026-12-25T18:29:59.000Z")).resolves.toBeUndefined();
      await expect(acceptAt("2026-12-25T18:30:00.000Z")).rejects.toMatchObject({
        code: "conflict",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("blocks accept/decline of an expired proposal (409) but allows a revision request", async () => {
    const { service, proposals } = build();
    const expired = makeProposal({ status: "shared", validUntil: new Date("2020-01-01") });
    await expect(
      service.decide(expired, "client-1", "acc-1", { decision: "accepted" }),
    ).rejects.toMatchObject({
      code: "conflict",
    });
    await service.decide(expired, "client-1", "acc-1", { decision: "revision_requested" });
    expect(proposals.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ id: "prop-1", status: "shared" }),
      { status: "revision_requested" },
      "client-1",
      expect.anything(),
    );
  });

  it("hands what should change to the history with the answer", async () => {
    const { service, history } = build();
    const shared = makeProposal({ status: "shared" });
    const answer = { decision: "revision_requested", note: "Ten rooms fewer, please." } as const;
    await service.decide(shared, "client-1", "acc-1", answer);
    expect(history.answered).toHaveBeenCalledWith(shared, answer, "client-1", {});
  });

  it("refuses to decide a non-shared proposal", async () => {
    const { service } = build();
    await expect(
      service.decide(makeProposal({ status: "draft" }), "client-1", "acc-1", {
        decision: "accepted",
      }),
    ).rejects.toMatchObject({
      code: "conflict",
    });
  });

  it("fails cleanly (409) on a concurrent CAS miss", async () => {
    const { service, proposals } = build();
    proposals.updateStatus.mockResolvedValueOnce(0);
    await expect(
      service.decide(makeProposal({ status: "shared" }), "client-1", "acc-1", {
        decision: "accepted",
      }),
    ).rejects.toMatchObject({
      code: "conflict",
    });
  });
});

describe("ProposalDecisions.write", () => {
  it("keeps whose answer it is apart from who wrote it down for them", async () => {
    const { service, proposals, history } = build();
    const shared = makeProposal({ status: "shared", approvalId: "appr-1" });
    const answer = { decision: "declined", note: "Priya called: too far from home." } as const;
    const tx = {} as Parameters<ProposalDecisions["write"]>[3];
    await service.write(shared, answer, { decidedBy: "client-1", writtenBy: "pm-1" }, tx);
    expect(proposals.updateStatus).toHaveBeenCalledWith(
      shared,
      expect.objectContaining({ status: "declined", decidedByUserId: "client-1" }),
      "pm-1",
      tx,
    );
    expect(history.answered).toHaveBeenCalledWith(shared, answer, "pm-1", tx);
  });
});
