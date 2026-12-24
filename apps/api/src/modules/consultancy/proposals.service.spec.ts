import { describe, expect, it, vi } from "vitest";
import type { StaffRole } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { EventBus } from "../../jobs/event-bus.js";
import { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { EnquiriesRepository, type EnquiryRow } from "./enquiries.repository.js";
import { makeEnquiryRow } from "./enquiry.fixtures.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import { EnquiryShareAdvance } from "./enquiry-share-advance.js";
import { makeProposal } from "./proposal.fixtures.js";
import { ProposalApprovals, type ProposalAsk } from "./proposal-approvals.service.js";
import { ProposalHistory } from "./proposal-history.js";
import {
  type ProposalRow,
  ProposalsRepository,
  type ProposalWriteData,
} from "./proposals.repository.js";
import { ProposalsService } from "./proposals.service.js";

function staff(roles: StaffRole[], userId = "sa-1"): Principal {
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

const access: Access = { key: "consultancy.proposals.update", scope: "all" };
const INR = (minor: number) => ({ minor, currency: "INR" as const });

function build(
  proposal: ProposalRow = makeProposal(),
  enquiry: EnquiryRow = makeEnquiryRow({ status: "proposal_received" }),
) {
  const created = makeProposal({ id: "prop-2", versionNumber: 2, supersedesProposalId: "prop-1" });
  const proposals = {
    nextVersion: vi.fn(async () => 2),
    create: vi.fn(async (_d: ProposalWriteData) => created),
    findById: vi.fn(async () => proposal),
    findByIdInScope: vi.fn(async () => proposal),
    listStaff: vi.fn(async () => ({ rows: [proposal], nextCursor: null })),
    listForEnquiry: vi.fn(async () => ({ rows: [proposal], nextCursor: null })),
    liveProposalExists: vi.fn(async () => false),
    updateDraft: vi.fn(async () => 1),
    updateStatus: vi.fn(async () => 1),
  };
  const enquiriesRepo = { findByIdInScope: vi.fn(async (): Promise<EnquiryRow | null> => enquiry) };
  const shareAdvance = { advance: vi.fn(async () => undefined) };
  const history = { sent: vi.fn(async () => undefined) };
  const notices = { shared: vi.fn(async () => undefined) };
  const approvals = {
    plan: vi.fn(async (): Promise<ProposalAsk> => null),
    ask: vi.fn(async (): Promise<string | null> => null),
    asked: vi.fn(async () => undefined),
    replaced: vi.fn(async () => undefined),
  };
  const prisma = { $transaction: <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn({}) };
  const audit = { record: vi.fn(async () => undefined) };
  const bus = { emit: vi.fn(async () => undefined) };
  const logger = { warn: vi.fn() };
  const service = new ProposalsService(
    proposals as unknown as ProposalsRepository,
    enquiriesRepo as unknown as EnquiriesRepository,
    shareAdvance as unknown as EnquiryShareAdvance,
    history as unknown as ProposalHistory,
    notices as unknown as EnquiryNotices,
    approvals as unknown as ProposalApprovals,
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    bus as unknown as EventBus,
    logger as unknown as AppLogger,
  );
  return { service, proposals, shareAdvance, approvals, notices, bus };
}

describe("ProposalsService.get — internal total gated on read_internal_amount", () => {
  it("includes internalTotal + margin for a holder (SA)", async () => {
    const { service } = build();
    const view = await service.get(staff(["SA"]), access, "prop-1");
    expect(view.internalTotal).toMatchObject(INR(4200000));
    expect(view.margin).toMatchObject(INR(800000)); // 50000 − 42000 = 8000 rupees
  });

  it("omits internalTotal + margin for a reader without the grant (SM)", async () => {
    const { service } = build();
    const view = await service.get(staff(["SM"]), access, "prop-1");
    expect(view).not.toHaveProperty("internalTotal");
    expect(view).not.toHaveProperty("margin");
    expect(view.clientTotal).toMatchObject(INR(5000000)); // SM still sees the client total
  });
});

describe("ProposalsService.create", () => {
  const req = {
    enquiryId: "enq-1",
    validUntil: null,
    clientTotal: INR(5000000),
    internalTotal: INR(4200000),
    lines: [],
  };

  it("creates version 1 with the enquiry's hotel", async () => {
    const { service, proposals } = build();
    await service.create(staff(["SA"]), access, req);
    const [data] = proposals.create.mock.calls[0]!;
    expect(data.hotelId).toBe("hot-1");
    expect(data.clientTotalAmount).toBe("50000.00");
  });

  it("refuses a second live proposal for an enquiry (revise instead)", async () => {
    const { service, proposals } = build();
    proposals.liveProposalExists.mockResolvedValueOnce(true);
    await expect(service.create(staff(["SA"]), access, req)).rejects.toMatchObject({
      code: "conflict",
    });
    expect(proposals.create).not.toHaveBeenCalled();
  });
});

describe("ProposalsService.update — draft-only (AC-09)", () => {
  it("refuses to edit a shared proposal", async () => {
    const { service } = build(makeProposal({ status: "shared" }));
    await expect(
      service.update(staff(["SA"]), access, "prop-1", { clientTotal: INR(1) }),
    ).rejects.toMatchObject({
      code: "conflict",
    });
  });

  it("fails cleanly (409) when a concurrent share flipped the draft mid-edit (CAS miss)", async () => {
    const { service, proposals } = build(makeProposal({ status: "draft" }));
    proposals.updateDraft.mockResolvedValueOnce(0); // the row moved to shared between the read and the write
    await expect(
      service.update(staff(["SA"]), access, "prop-1", { clientTotal: INR(1) }),
    ).rejects.toMatchObject({
      code: "conflict",
    });
  });
});

describe("ProposalsService.share", () => {
  it("shares a draft, moves the enquiry on to the client's decision and emits the event", async () => {
    const draft = makeProposal({ status: "draft" });
    const { service, proposals, shareAdvance, approvals, notices, bus } = build(draft);
    await service.share(staff(["HT", "SA"]), access, "prop-1");
    expect(notices.shared).toHaveBeenCalledWith("acc-1", "prop-1");
    expect(approvals.asked).not.toHaveBeenCalled();
    expect(proposals.updateStatus).toHaveBeenCalledWith(
      draft,
      expect.objectContaining({ status: "shared", approvalId: null }),
      "sa-1",
      expect.anything(),
    );
    expect(shareAdvance.advance).toHaveBeenCalledWith(
      expect.objectContaining({ id: "enq-1" }),
      "sa-1",
      1,
    );
    expect(bus.emit).toHaveBeenCalled();
  });

  it("asks a wedding's family to approve it, and tells them instead of the account", async () => {
    const { service, proposals, approvals, notices } = build();
    const ask = { projectId: "w-1", answerBy: new Date("2027-02-12"), requiredDecisions: 1 };
    approvals.plan.mockResolvedValueOnce(ask);
    approvals.ask.mockResolvedValueOnce("appr-1");
    await service.share(staff(["HT"]), access, "prop-1", { answerBy: "2027-02-12" });
    expect(approvals.plan).toHaveBeenCalledWith(
      expect.objectContaining({ id: "enq-1" }),
      expect.objectContaining({ id: "prop-1" }),
      "2027-02-12",
    );
    expect(proposals.updateStatus).toHaveBeenCalledWith(
      expect.objectContaining({ id: "prop-1" }),
      expect.objectContaining({ status: "shared", approvalId: "appr-1" }),
      "sa-1",
      expect.anything(),
    );
    expect(approvals.asked).toHaveBeenCalledWith(ask, "prop-1", "sa-1");
    expect(notices.shared).not.toHaveBeenCalled();
  });

  it("refuses to share a non-draft proposal", async () => {
    const { service } = build(makeProposal({ status: "shared" }));
    await expect(service.share(staff(["HT"]), access, "prop-1")).rejects.toMatchObject({
      code: "conflict",
    });
  });
});

describe("ProposalsService.revise", () => {
  it("creates a new version that supersedes the predecessor, its approval first", async () => {
    const old = makeProposal({ status: "shared", approvalId: "appr-1" });
    const { service, proposals, approvals } = build(old);
    await service.revise(staff(["SA"]), access, "prop-1");
    const [data] = proposals.create.mock.calls[0]!;
    expect(data.supersedesProposalId).toBe("prop-1");
    expect(approvals.replaced).toHaveBeenCalledWith(old, "sa-1", expect.anything());
    expect(approvals.replaced.mock.invocationCallOrder[0]).toBeLessThan(
      proposals.updateStatus.mock.invocationCallOrder[0]!,
    );
    expect(proposals.updateStatus).toHaveBeenCalledWith(
      old,
      { status: "superseded" },
      "sa-1",
      expect.anything(),
    );
  });

  it("refuses to revise a draft (nothing to supersede yet)", async () => {
    const { service } = build(makeProposal({ status: "draft" }));
    await expect(service.revise(staff(["SA"]), access, "prop-1")).rejects.toMatchObject({
      code: "conflict",
    });
  });
});
