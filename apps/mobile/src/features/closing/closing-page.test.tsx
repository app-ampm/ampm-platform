import type { FinalAccount, StaffRoleCode } from "@ampm/core";
import { Linking } from "react-native";

import { failure, ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { inr } from "../wedding-rooms/wedding-rooms.test-utils";
import {
  renderWithApi,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { ClosingPage } from "./closing-page";
import {
  ACCOUNT,
  accountApi,
  accountFixture,
  BILL_ID,
  FARAH,
  FIGURES,
  KEPT,
  MILESTONE_ID,
  prepared,
} from "./closing.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const onMove = jest.fn();
interface Given {
  readonly role?: StaffRoleCode;
  readonly userId?: string;
  readonly status?: "ready" | "live" | "closure" | "closed";
  readonly routes?: Readonly<Record<string, Route>>;
}

async function show(account?: FinalAccount, given: Given = {}) {
  const { role = "FA", userId, status = "closure", routes } = given;
  const me = dayMe(role);
  const principal = userId ? { ...me.principal, userId } : me.principal;
  const api = accountApi({ ...me, principal }, account, routes);
  const wedding = weddingFixture({ status, dateFrom: "2027-02-12", dateTo: "2027-02-14" });
  await renderWithApi(<ClosingPage wedding={wedding} onMove={onMove} />, api.fetch);
  return api;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const inAccount = async () => within(await screen.findByTestId("final-account"));

beforeEach(() => {
  setToday("2027-02-20T11:00:00+05:30");
  mockPush.mockClear();
  onMove.mockClear();
});

describe("a wedding's final account (TW-84, D-426)", () => {
  it("adds it up from what is there, with what is AMPM's own kept apart", async () => {
    await show(accountFixture({ unpaid: [{ ...BILL, rest: inr(50_000) }] }));
    const account = await inAccount();
    expect(account.getByLabelText("Invoiced: ₹40,00,000")).toBeOnTheScreen();
    // Of 42 lakh agreed only 40 are invoiced, so this is not all that is still to come.
    expect(account.getByLabelText("Invoiced, not paid: ₹2,00,000")).toBeOnTheScreen();
    const own = within(account.getByTestId("account-costs"));
    expect(own.getByLabelText("What is left: ₹6,00,000, 15%")).toBeOnTheScreen();
    expect(own.getByLabelText("Still to pay: ₹50,000")).toBeOnTheScreen();
    expect(own.queryByText("Other costs")).toBeNull();
    expect(own.queryByText("Agreed")).toBeNull();
  });

  it("says what is still to come once all that was agreed is invoiced", async () => {
    const { now } = accountFixture();
    await show(accountFixture({ now: { ...now, agreed: now.billed } }));
    expect((await inAccount()).getByLabelText("Still to come: ₹2,00,000")).toBeOnTheScreen();
  });

  it("is prepared by one person, who can't approve it too", async () => {
    const api = await show(undefined, { userId: FARAH.id });
    await press("account-prepare");
    await press("account-step-confirm");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { method: "PUT", path: `${ACCOUNT}/status`, body: { status: "reconciled", version: 0 } },
      ]),
    );
    expect((await screen.findAllByText("The final account waits for a yes")).length).toBe(1);
  });

  it("asks somebody else for the yes", async () => {
    await show(prepared(), { userId: FARAH.id });
    const account = await inAccount();
    expect(account.getByText("Prepared by Farah Shaikh on 20 February 2027.")).toBeOnTheScreen();
    expect(account.getByText(/You prepared it, so somebody else/)).toBeOnTheScreen();
    expect(account.queryByTestId("account-approve")).toBeNull();
    expect(account.getByTestId("account-back")).toBeOnTheScreen();
  });

  it("is approved by another, or goes back with a reason", async () => {
    const api = await show(prepared());
    await press("account-back");
    await press("account-step-confirm");
    expect(await screen.findByText("Say why")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("account-step-reason"), " Flowers twice ");
    await press("account-step-confirm");
    await waitFor(() =>
      expect(written(api)).toMatchObject([
        { body: { status: "draft", version: 1, reason: "Flowers twice" } },
      ]),
    );
    await screen.unmount();
    const next = await show(prepared());
    await press("account-approve");
    expect(await screen.findByText(/nothing of what AMPM paid/)).toBeOnTheScreen();
    await press("account-step-confirm");
    await waitFor(() =>
      expect(written(next)).toMatchObject([{ body: { status: "approved", version: 1 } }]),
    );
  });

  it("says what still has to be there first, each a way to it", async () => {
    const missing = { milestones: [{ id: MILESTONE_ID, name: "The rest" }], bills: [BILL] };
    await show(accountFixture({ missing }));
    const account = await inAccount();
    expect(account.queryByTestId("account-prepare")).toBeNull();
    expect(account.getByText("Marigold Flowers, bill MF-77")).toBeOnTheScreen();
    expect(account.getByText("₹1,20,000, on no line of the budget yet")).toBeOnTheScreen();
    await fireEvent.press(account.getByTestId(`account-milestone-${MILESTONE_ID}`));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({ milestoneId: MILESTONE_ID }),
      }),
    );
  });

  it("is prepared again once something came since", async () => {
    const now = { ...FIGURES, cost: inr(34_40_000), vendorCost: inr(14_40_000) };
    const status = "approved";
    const approved = { by: { ...FARAH, name: "Asha Rao" }, at: "2027-02-21T06:00:00.000Z" };
    await show(prepared({ status, approved, now, kept: KEPT, hasMoved: true }));
    const account = await inAccount();
    expect(account.getByText("Has changed since")).toBeOnTheScreen();
    expect(account.getByText("₹40,000 more was spent since it was prepared.")).toBeOnTheScreen();
    expect(account.getByTestId("account-again")).toBeOnTheScreen();
    expect(account.getByText("Take the approval back")).toBeOnTheScreen();
  });

  it("opens the statement as the family gets it", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const minted = { url: "/documents/links/end", expiresAt: "2027-02-20T06:00:00.000Z" };
    await show(prepared(), { routes: { [`${ACCOUNT}/statement/link`]: () => ok(minted) } });
    await press("account-statement");
    await waitFor(() => expect(open).toHaveBeenCalledWith("http://api.test/documents/links/end"));
    open.mockRestore();
  });

  it("says why it came back", async () => {
    const at = "2027-02-21T06:00:00.000Z";
    await show(
      accountFixture({ returned: { by: FARAH, at, reason: "Flowers twice" }, version: 2 }),
    );
    expect(
      await screen.findByText("Sent back by Farah Shaikh on 21 February 2027. Flowers twice"),
    ).toBeOnTheScreen();
  });
});

describe("the page that closes a wedding (AClosing)", () => {
  it.each([
    ["ready", "It opens the day after the wedding, 15 February 2027.", "2027-01-20T11:00:00+05:30"],
    ["live", "Start closing it once every function is over.", "2027-02-20T11:00:00+05:30"],
    ["closed", "This wedding is closed", "2027-02-20T11:00:00+05:30"],
  ] as const)("says where a wedding that is %s stands", async (status, words, today) => {
    setToday(today);
    await show(undefined, { status });
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.queryByTestId("account-prepare")).toBeNull();
  });

  it("starts with whoever runs the wedding, once its days are over", async () => {
    await show(undefined, { role: "PM", status: "live" });
    await press("closing-start");
    expect(onMove).toHaveBeenCalledWith("start-closing");
    await screen.unmount();
    await show(undefined, { status: "live" });
    await inAccount();
    expect(screen.queryByTestId("closing-start")).toBeNull();
  });

  it("isn't there for others, nor while the wedding day is switched off", async () => {
    await show(undefined, { role: "CD" });
    expect(await screen.findByText(/isn’t part of your role/)).toBeOnTheScreen();
    await screen.unmount();
    const api = accountApi(weddingsMe(["FA"], { features: ["weddings"] }));
    const wedding = weddingFixture({ status: "closure" });
    await renderWithApi(<ClosingPage wedding={wedding} onMove={onMove} />, api.fetch);
    expect(await screen.findByText(/isn’t part of your role/)).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path === ACCOUNT)).toBe(false);
  });

  it("offers to try again when the account can't be read", async () => {
    const routes = { [ACCOUNT]: () => failure("INTERNAL", 500, "It didn’t work") };
    await show(undefined, { routes });
    expect(await screen.findByText("Final account")).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });
});

const BILL = {
  ...{ id: BILL_ID, supplier: "Marigold Flowers", number: "MF-77" },
  ...{ amount: inr(1_20_000), rest: inr(0) },
};
