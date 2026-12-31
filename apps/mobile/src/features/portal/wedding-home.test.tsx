import type { ClientWeddingView, MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import type * as RouterStub from "./portal.test-router";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { APPROVAL, approvalsApi, KABIR, LATER } from "../approvals/approvals.fixtures";
import { ENQUIRY, HOTEL } from "../consultancy/consultancy.fixtures";
import { notice } from "../notifications/notifications.fixtures";
import { NEEDS_REPLY, requestsApi } from "../requests/requests.fixtures";
import {
  onWedding,
  OWN_WEDDING,
  OWN_WEDDING_DETAIL,
  SANGEET,
} from "../own-weddings/own-weddings.fixtures";
import {
  failure,
  jsonResponse,
  ME_LOCKED,
  ME_SUBSCRIBER,
  portalApi,
  renderPortal,
  type Handler,
} from "./portal.fixtures";

/* The home of a client whose wedding AMPM plans (CP-20, D-315), and what a hold does to it (D-307). */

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

const OTHER: ClientWeddingView = { ...OWN_WEDDING, id: ENQUIRY.id, name: "Meera & Dev" };
const HELD: ClientWeddingView = {
  ...OWN_WEDDING,
  status: "on_hold",
  holdMessage: "Back after the holidays.",
};
const data = (value: unknown) => () => jsonResponse({ data: value });
const wedding = (view: ClientWeddingView, functions: readonly unknown[] = [SANGEET]) => ({
  [`GET /projects/weddings/${view.id}`]: data({ ...OWN_WEDDING_DETAIL, ...view }),
  [`GET /projects/weddings/${view.id}/functions`]: data({ items: functions }),
});
const show = (
  me: MeResponse,
  weddings: readonly ClientWeddingView[],
  extra: Readonly<Record<string, Handler>> = {},
) =>
  renderPortal(
    portalApi(onWedding(me), {
      "GET /projects/weddings": data({ items: weddings }),
      ...Object.assign({}, ...weddings.map((view) => wedding(view))),
      "GET /consultancy/enquiries": data({ items: [], nextCursor: null }),
      "GET /me/notifications": data({
        items: [notice({ templateKey: "wedding.planning_started", entityId: OWN_WEDDING.id })],
        nextCursor: null,
      }),
      [`GET /hotels/${HOTEL.id}`]: data(HOTEL),
      ...extra,
    }),
  );
/** A proposal of theirs waiting, on the wedding. */
const WAITING = {
  "GET /consultancy/enquiries": data({
    items: [{ ...ENQUIRY, projectId: OWN_WEDDING.id }],
    nextCursor: null,
  }),
};

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("the home of a client whose wedding AMPM plans (CP-20)", () => {
  it("counts the days under the couple's names, with the functions and the team", async () => {
    await show(ME_SUBSCRIBER, [OWN_WEDDING]);
    expect(await screen.findByRole("header", { name: "Ananya & Kabir" })).toBeOnTheScreen();
    expect(screen.getByLabelText("52 days to go")).toBeOnTheScreen();
    expect(screen.getByText("Raj Niwas Palace, Udaipur. 12 to 14 February 2027")).toBeOnTheScreen();
    expect(
      await screen.findByLabelText(
        "Sangeet, Saturday 13 February, 7:30 pm, Lakeside Lawn, Planned",
      ),
    ).toBeOnTheScreen();
    expect(await screen.findByText("Ritu, Ishaan and 1 more")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("wedding-team-all"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/about",
      params: { wedding: OWN_WEDDING.id },
    });
  });

  it.each([
    [390, "function-tile"],
    [1440, "family-function"],
  ])("opens a function's page from the home, at %i wide", async (width, card) => {
    mockWindow.width = width;
    await show(ME_SUBSCRIBER, [OWN_WEDDING]);
    await fireEvent.press(await screen.findByTestId(`${card}-${SANGEET.id}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/functions/[functionId]",
      params: { functionId: SANGEET.id, wedding: OWN_WEDDING.id },
    });
  });

  it("is the wedding's for a client with no plan too, and never sells them one there", async () => {
    await show(ME_LOCKED, [OWN_WEDDING]);
    expect(await screen.findByTestId("wedding-home")).toBeOnTheScreen();
    expect(screen.queryByText("₹50,000")).toBeNull();
  });

  it("leaves a function that is off out of it, and says when none has a day yet", async () => {
    const off = { ...SANGEET, status: "cancelled", cancelledAt: "2026-12-20T06:30:00.000Z" };
    await show(ME_SUBSCRIBER, [OWN_WEDDING], wedding(OWN_WEDDING, [off]));
    expect(
      await screen.findByText("Your functions show here once their days are set."),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Sangeet")).toBeNull();
  });

  it("welcomes them while it is set up, and says what is coming", async () => {
    const setup = { ...OWN_WEDDING, status: "setup" as const };
    await show(ME_SUBSCRIBER, [setup], wedding(setup, []));
    expect(await screen.findByText("We’re getting your wedding ready")).toBeOnTheScreen();
    expect(screen.queryByTestId("functions-none")).toBeNull();
  });

  it("gives each function a card at a desk, beside the people and over what is new", async () => {
    mockWindow.width = 1440;
    await show(ME_SUBSCRIBER, [OWN_WEDDING]);
    expect(await screen.findByText("Sat 13 Feb, 7:30 pm")).toBeOnTheScreen();
    expect(screen.getByText("236 guests")).toBeOnTheScreen();
    expect(await screen.findByText("Runs your wedding")).toBeOnTheScreen();
    expect(await screen.findByText("AMPM has started planning your wedding")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("whats-new-all"));
    expect(mockPush).toHaveBeenCalledWith("/account/notifications");
  });

  it("shows the hotels' home again once they are taken off their only wedding", async () => {
    await show(ME_LOCKED, []);
    expect(await screen.findByText("₹50,000")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-home")).toBeNull();
  });

  it("says when the weddings cannot be read, and tries again", async () => {
    let isDown = true;
    await show(ME_SUBSCRIBER, [OWN_WEDDING], {
      "GET /projects/weddings": () =>
        isDown ? failure("internal", 500) : jsonResponse({ data: { items: [OWN_WEDDING] } }),
    });
    const again = await screen.findByRole("button", { name: "Try again" });
    isDown = false;
    await fireEvent.press(again);
    expect(await screen.findByTestId("wedding-home")).toBeOnTheScreen();
  });

  it("switches between two weddings", async () => {
    await show(ME_SUBSCRIBER, [OWN_WEDDING, OTHER]);
    await fireEvent.press(await screen.findByTestId(`wedding-choice-${OTHER.id}`));
    expect(await screen.findByRole("header", { name: "Meera & Dev" })).toBeOnTheScreen();
  });
});

describe("the home while their wedding is on hold (D-307)", () => {
  it("opens on what AMPM left them, counts nothing and asks for no answer", async () => {
    await show(ME_SUBSCRIBER, [HELD], WAITING);
    expect(await screen.findByText("Your wedding is on hold")).toBeOnTheScreen();
    expect(screen.getByText(/^Back after the holidays\./)).toBeOnTheScreen();
    expect(screen.queryByText("days to go")).toBeNull();
    expect(screen.queryByTestId("next-step")).toBeNull();
    expect(screen.queryByText(/Needs your answer/)).toBeNull();
  });

  it("asks for the answer again once it is under way", async () => {
    await show(ME_SUBSCRIBER, [OWN_WEDDING], WAITING);
    expect(await screen.findByText(/Needs your answer/)).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-stop")).toBeNull();
  });

  it("asks for what needs the reader's yes, by the day AMPM named, and opens it (D-318)", async () => {
    const api = portalApi(onWedding(ME_SUBSCRIBER), {
      "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
      ...wedding(OWN_WEDDING),
      ...WAITING,
    });
    await renderPortal(approvalsApi([APPROVAL, LATER], api));
    const step = within(await screen.findByTestId("next-step"));
    expect(step.getByText(/Needs your answer by 29.December/)).toBeOnTheScreen();
    expect(step.getByText(/One more waits after it\./)).toBeOnTheScreen();
    await fireEvent.press(step.getByRole("link", { name: /Look and decide/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]",
      params: { id: APPROVAL.recordId },
    });
  });

  it("asks for the reply AMPM waits for about something they asked, and opens it (D-320)", async () => {
    const api = requestsApi({
      requests: [NEEDS_REPLY],
      extra: { "GET /consultancy/enquiries": data({ items: [], nextCursor: null }) },
    });
    await renderPortal(api);
    const step = within(await screen.findByTestId("next-step"));
    expect(step.getByText("Needs your reply")).toBeOnTheScreen();
    expect(step.getByText("Ritu asked you something about it.")).toBeOnTheScreen();
    await fireEvent.press(step.getByRole("link", { name: /Write back/ }));
    expect(mockPush).toHaveBeenCalledWith(`/portal/wedding/requests/${NEEDS_REPLY.id}`);
  });

  it("asks one who has said yes for nothing", async () => {
    const theirs = {
      ...APPROVAL,
      opens: { entityType: "hotel_enquiry", entityId: ENQUIRY.id },
      approvers: [KABIR],
      canDecide: false,
    };
    const api = portalApi(onWedding(ME_SUBSCRIBER), {
      "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
      ...wedding(OWN_WEDDING),
      ...WAITING,
    });
    await renderPortal(approvalsApi([theirs], api));
    expect(await screen.findByTestId("wedding-home")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("next-step")).toBeNull());
  });

  it("names the one of two that is held", async () => {
    await show(ME_LOCKED, [HELD, OTHER]);
    expect(await screen.findByText("Ananya & Kabir is on hold")).toBeOnTheScreen();
  });
});
