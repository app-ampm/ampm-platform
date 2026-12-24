import type { ClientApproval, ClientWeddingView } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import type * as RouterStub from "./portal.test-router";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  APPROVAL,
  approvalsApi,
  DECIDED,
  KABIR,
  LATER,
  SECOND_YES,
} from "../approvals/approvals.fixtures";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { agreementFixture } from "./agreement.fixtures";
import { ApprovalsTab } from "./approvals-tab";
import { failure, jsonResponse, ME_SUBSCRIBER, pending, portalApi } from "./portal.fixtures";

/* The family's Approvals tab (CP-35, D-318). */

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("./portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

interface Shown {
  readonly weddings?: readonly ClientWeddingView[];
  readonly isDecided?: boolean;
}
const rest = (weddings: readonly ClientWeddingView[]) =>
  portalApi(onWedding(ME_SUBSCRIBER), {
    "GET /projects/weddings": () => jsonResponse({ data: { items: weddings } }),
  });
const show = (
  approvals: readonly ClientApproval[],
  { weddings = [OWN_WEDDING], isDecided = false }: Shown = {},
) => renderWithApi(<ApprovalsTab isDecided={isDecided} />, approvalsApi(approvals, rest(weddings)));
/** The tab while the list itself answers so. */
const showWhen = (answer: () => Response | Promise<Response>) =>
  renderWithApi(<ApprovalsTab />, async (input, init) =>
    String(input).includes("/approvals") ? answer() : rest([OWN_WEDDING])(input, init),
  );

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("the Approvals tab on a phone", () => {
  it("asks for the soonest answer in gold, with the others under it", async () => {
    await show([APPROVAL, LATER, DECIDED]);
    expect(
      await screen.findByRole("header", { name: "Two things need your yes" }),
    ).toBeOnTheScreen();
    expect(await screen.findByText("1 decided, 2 to go")).toBeOnTheScreen();
    expect(
      screen.getByText("Either you or Kabir can decide. The soonest comes first."),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("link", {
        name: /Bagh Mahal Retreat, Hotel proposal, version 1, from Ishaan, By 4/,
      }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Look and decide, Raj Niwas Palace" }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]",
      params: { id: APPROVAL.recordId },
    });
  });

  it("keeps what is decided a page away while something waits", async () => {
    await show([APPROVAL, DECIDED]);
    expect(await screen.findByTestId("approvals-see-decided")).toBeOnTheScreen();
    expect(screen.queryByText(/Gulmohar House/)).toBeNull();
    await fireEvent.press(screen.getByTestId("approvals-see-decided"));
    expect(mockPush).toHaveBeenCalledWith("/portal/approvals/decided");
  });

  it("says they are up to date, with what they decided, once nothing waits", async () => {
    await show([DECIDED]);
    expect(await screen.findByRole("header", { name: "You’re up to date" })).toBeOnTheScreen();
    expect(await screen.findByText("Kabir said yes")).toBeOnTheScreen();
    expect(screen.queryByTestId("approvals-see-decided")).toBeNull();
  });

  it("puts what only somebody else can answer after the reader's own, and not in gold", async () => {
    const said = { ...SECOND_YES, answers: [], approvers: [KABIR], canDecide: false };
    await show([said, LATER]);
    expect(
      await screen.findByRole("header", { name: "One thing needs your yes" }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole("link", { name: "Look and decide, Bagh Mahal Retreat" }),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId(`approval-${said.id}`)).getByText("Waiting for Kabir"),
    ).toBeOnTheScreen();
  });

  it("asks for no answer while the wedding is on hold, and says why", async () => {
    const held: ClientWeddingView = { ...OWN_WEDDING, status: "on_hold" };
    await show([{ ...APPROVAL, canDecide: false }], { weddings: [held] });
    expect(await screen.findByText("Your wedding is on hold")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Look at it, Raj Niwas Palace" })).toBeOnTheScreen();
    expect(screen.queryByText("Waiting for Kabir")).toBeNull();
    expect(screen.queryByText(/can still decide|then tell us/)).toBeNull();
  });
});

describe("the Approvals tab at a desk", () => {
  beforeEach(() => {
    mockWindow.width = 1440;
  });

  it("shows each as a card that opens it, over what is decided", async () => {
    await show([APPROVAL, LATER, DECIDED]);
    await fireEvent.press(await screen.findByTestId(`approval-${LATER.id}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]",
      params: { id: LATER.recordId },
    });
    expect(
      within(await screen.findByTestId("decided")).getByText(/Gulmohar House/),
    ).toBeOnTheScreen();
  });

  it("says which wedding each is for, for a family with two", async () => {
    const other: ClientWeddingView = { ...OWN_WEDDING, id: LATER.id, name: "Meera & Dev" };
    const theirs = { ...LATER, wedding: { id: other.id, name: other.name } };
    await show([APPROVAL, theirs], { weddings: [OWN_WEDDING, other] });
    expect(
      await screen.findByText("Meera & Dev. Hotel proposal, version 1, from Ishaan"),
    ).toBeOnTheScreen();
  });
});

describe("the Approvals tab's other states", () => {
  it("shows its shape while it loads", async () => {
    await showWhen(pending);
    expect(await screen.findByTestId("approvals-loading")).toBeOnTheScreen();
  });

  it("offers another try when it can't be read", async () => {
    await showWhen(() => failure("internal", 500));
    expect(await screen.findByRole("button", { name: "Try again" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "Approvals" })).toBeOnTheScreen();
  });

  it("opens what they decided on a page of its own, empty until there is something", async () => {
    await show([], { isDecided: true });
    expect(await screen.findByRole("header", { name: "Already decided" })).toBeOnTheScreen();
    expect(
      await screen.findByText("Nothing yet. Each answer you give is kept here."),
    ).toBeOnTheScreen();
  });

  it("says it is on its way to someone who said yes to full management", async () => {
    const accepted = agreementFixture({
      status: "accepted",
      acceptedAt: "2026-12-20T06:30:00.000Z",
    });
    const agreements = () => jsonResponse({ data: { items: [accepted], nextCursor: null } });
    const me = { ...ME_SUBSCRIBER, features: ["weddings"] };
    const api = portalApi(me, { "GET /crm/portal/service-agreements": agreements });
    await renderWithApi(<ApprovalsTab />, api);
    expect(await screen.findByText("We’re getting your wedding ready")).toBeOnTheScreen();
    expect(screen.queryByText(/The fee is agreed with you first/)).toBeNull();
  });

  it("shows what the Wedding tab shows to someone on no wedding", async () => {
    await renderWithApi(<ApprovalsTab />, portalApi(ME_SUBSCRIBER));
    expect(await screen.findByTestId("wedding-locked")).toBeOnTheScreen();
    expect(screen.queryByTestId("approvals-screen")).toBeNull();
  });
});
