import { describe, expect, it, vi } from "vitest";

import type { Prisma } from "../../generated/prisma/client.js";
import type {
  EnquiryEventsRepository,
  EnquiryEventWriteData,
} from "./enquiry-events.repository.js";
import { ProposalHistory } from "./proposal-history.js";

function build() {
  const create = vi.fn(async (_data: EnquiryEventWriteData) => ({}));
  const history = new ProposalHistory({ create } as unknown as EnquiryEventsRepository);
  const entries = () => create.mock.calls.map(([data]) => [data.eventType, data.summary]);
  return { history, create, entries };
}

const TX = {} as Prisma.TransactionClient;
const VERSION_2 = { enquiryId: "enq-1", versionNumber: 2 };

describe("what a proposal adds to its enquiry's history (D-273)", () => {
  it("is each answer the client gives, by version, for the client to read too", async () => {
    const { history, create, entries } = build();
    for (const decision of ["revision_requested", "declined", "accepted"] as const)
      await history.answered(VERSION_2, decision, "client-1", TX);
    expect(entries()).toEqual([
      ["proposal", "Changes asked for on proposal version 2"],
      ["proposal", "Proposal version 2 declined"],
      ["proposal", "Proposal version 2 accepted"],
    ]);
    const visible = { enquiryId: "enq-1", userId: "client-1", internalOnly: false };
    expect(create).toHaveBeenLastCalledWith(expect.objectContaining(visible), "client-1", TX);
  });

  it("is a later version sent, and not the first, whose move is an entry already", async () => {
    const { history, entries } = build();
    await history.sent(VERSION_2, { id: "enq-1", status: "response_received" }, "ht-1", TX);
    expect(entries()).toEqual([]);
    await history.sent(VERSION_2, { id: "enq-1", status: "client_decision" }, "ht-1", TX);
    expect(entries()).toEqual([["client_update", "Proposal version 2 is ready to read"]]);
  });
});
