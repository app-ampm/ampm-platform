import type { AccountStandingView } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import { AccountAccess } from "./account-access";
import {
  ACCOUNT_ID,
  accountDetailViewFixture,
  failure,
  ok,
  renderWithApi,
  routedFetch,
} from "./accounts.test-utils";

const OPEN: AccountStandingView = {
  id: ACCOUNT_ID,
  name: "Riya & Arjun",
  status: "active",
  isDemo: false,
  suspendedAt: null,
  suspendReason: null,
};
const PAUSED: AccountStandingView = {
  ...OPEN,
  status: "suspended",
  suspendedAt: "2026-12-14T09:00:00.000Z",
  suspendReason: "Cheque bounced",
};

interface Sent {
  verb?: string;
  body?: unknown;
}

async function renderAccess(
  account: AccountStandingView,
  { canPause = true, refuse }: { canPause?: boolean; refuse?: Response } = {},
): Promise<Sent> {
  const sent: Sent = {};
  const answer = (verb: string) => (init?: RequestInit) => {
    sent.verb = verb;
    sent.body = JSON.parse(String(init?.body ?? "{}"));
    return refuse ?? ok(verb === "suspend" ? PAUSED : OPEN);
  };
  await renderWithApi(
    <AccountAccess account={account} canPause={canPause} />,
    routedFetch({
      [`/crm/accounts/${ACCOUNT_ID}/suspend`]: answer("suspend"),
      [`/crm/accounts/${ACCOUNT_ID}/reinstate`]: answer("reinstate"),
    }),
  );
  return sent;
}

describe("AccountAccess", () => {
  it("pauses an open account with a reason, refusing an empty one first", async () => {
    const sent = await renderAccess(OPEN);
    expect(screen.getByText("Everyone on this account can sign in.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("account-pause"));
    await fireEvent.press(await screen.findByTestId("pause-account-submit"));
    expect(await screen.findByText("Give a reason of at least 3 characters.")).toBeOnTheScreen();
    expect(sent.verb).toBeUndefined();
    await fireEvent.changeText(screen.getByTestId("pause-account-reason"), " Cheque bounced ");
    await fireEvent.press(screen.getByTestId("pause-account-submit"));
    expect(await screen.findByText("Account paused")).toBeOnTheScreen();
    expect(sent).toEqual({ verb: "suspend", body: { reason: "Cheque bounced" } });
  });

  it("says since when and why an account is paused, and opens it again after asking", async () => {
    const sent = await renderAccess(PAUSED);
    expect(screen.getByLabelText("Paused: 14 December 2026, Cheque bounced")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("account-reopen"));
    expect(await screen.findByText("Open Riya & Arjun’s account again?")).toBeOnTheScreen();
    expect(sent.verb).toBeUndefined();
    await fireEvent.press(screen.getByTestId("reopen-account-confirm"));
    expect(await screen.findByText("Account open again")).toBeOnTheScreen();
    expect(sent.verb).toBe("reinstate");
  });

  it("tells a reader who can't pause why the account is paused, and nothing while it is open", async () => {
    await renderAccess(PAUSED, { canPause: false });
    expect(screen.getByText(/Nobody on this account can sign in/)).toBeOnTheScreen();
    expect(screen.queryByTestId("account-reopen")).toBeNull();
  });

  it.each([
    ["an open account to a reader who can't pause it", OPEN, false],
    ["a demo, which is ended from its lead", { ...OPEN, isDemo: true }, true],
    ["a closed account", { ...OPEN, status: "closed" as const }, true],
  ])("shows nothing for %s", async (_what, account, canPause) => {
    await renderAccess(account, { canPause });
    expect(screen.queryByTestId("account-access")).toBeNull();
  });

  it("says why the server refused, and keeps the sheet open", async () => {
    await renderAccess(OPEN, { refuse: failure("conflict", 409) });
    await fireEvent.press(screen.getByTestId("account-pause"));
    await fireEvent.changeText(await screen.findByTestId("pause-account-reason"), "A dispute");
    await fireEvent.press(screen.getByTestId("pause-account-submit"));
    await waitFor(() => expect(screen.getByTestId("pause-account-submit")).toBeEnabled());
    expect(screen.queryByText("Account paused")).toBeNull();
    expect(screen.getByTestId("pause-account-reason")).toBeOnTheScreen();
  });

  it("takes the account as the client page reads it", async () => {
    await renderAccess(accountDetailViewFixture());
    expect(screen.getByTestId("account-pause")).toBeOnTheScreen();
  });
});
