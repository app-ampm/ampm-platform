import type { FinalAccount } from "@ampm/core";

import { accountSteps, stepsAhead } from "./account-steps";
import { accountFixture, BILL_ID, FARAH, prepared } from "./closing.test-utils";
import { inr } from "../wedding-rooms/wedding-rooms.test-utils";

/* What comes next for a wedding's final account, as the page numbers it (AFinal, D-426). */

const ALL = {
  ...{ canRead: true, canPrepare: true, canApprove: true, canSendBack: true, canTakeBack: true },
};
const reader = { may: ALL, myId: "somebody-else", isClosing: true };
const ahead = (account: FinalAccount, more: Partial<typeof reader> = {}) =>
  stepsAhead(account, accountSteps(account, { ...reader, ...more })).map(
    ({ title, detail }) => `${title}. ${detail ?? ""}`,
  );
const STATEMENT = "The family gets its statement. One page, with nothing of what we paid";

describe("what comes next for the final account", () => {
  it("is preparing it, once the wedding is over and nothing is missing", () => {
    expect(ahead(accountFixture())).toEqual([
      "You prepare it. It keeps the figures as they are now",
      "Somebody else approves it. In Finance, or a Super Admin",
      STATEMENT,
    ]);
    expect(ahead(accountFixture(), { isClosing: false })[0]).toMatch(/Once the wedding is over$/);
    const amount = inr(1_000);
    const bills = [{ id: BILL_ID, supplier: "Marigold", number: "1", amount, rest: amount }];
    const missing = { milestones: [], bills };
    expect(ahead(accountFixture({ missing }))[0]).toMatch(/Once nothing is missing$/);
  });

  it("is a yes from somebody else, or from the reader", () => {
    expect(ahead(prepared())).toEqual(["You approve it. Or send it back and say why", STATEMENT]);
    expect(ahead(prepared(), { myId: FARAH.id })[0]).toMatch(/^Somebody else.* You prepared it, /);
    const may = { ...ALL, canApprove: false };
    expect(ahead(prepared(), { may })[0]).toMatch(/In Finance, or a Super Admin$/);
  });

  it("is nothing once it is approved, until something moves", () => {
    expect(ahead(prepared({ status: "approved" }))).toEqual([]);
    const moved = ahead(prepared({ status: "approved", hasMoved: true }));
    expect(moved[0]).toMatch(/^You prepare it again/);
    expect(moved).toHaveLength(3);
  });
});
