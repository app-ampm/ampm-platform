import type { ClientBudgetLine, ClientWeddingView } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { answered, KABIR, YOU } from "../approvals/approvals.fixtures";
import { jsonResponse, ME_LOCKED, ME_SUBSCRIBER, portalApi } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingBudgetLineScreen } from "../portal/wedding-budget-line-screen";
import { AGREED, ASKED, FLOWERS_ASK, LINE_ID, PLANNED } from "./family-budget.fixtures";
import { onWedding, OWN_WEDDING } from "./own-weddings.fixtures";

/* One line of the family's own budget, and their answer to it (CP-25, CP-35, D-323). */

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const LINE = `/projects/weddings/${OWN_WEDDING.id}/budget/lines/${LINE_ID}`;
const DECISION = `/approvals/${FLOWERS_ASK.id}/decision`;

interface Shown {
  readonly wedding?: ClientWeddingView;
  /** What AMPM answers to a decision, and the line as it reads after. */
  readonly decided?: () => Response;
  readonly after?: ClientBudgetLine;
  readonly me?: typeof ME_SUBSCRIBER;
}

/** Shows the line; gives what was sent as an answer. */
async function show(
  found: ClientBudgetLine,
  { wedding = OWN_WEDDING, decided, after = found, me = onWedding(ME_SUBSCRIBER) }: Shown = {},
): Promise<readonly unknown[]> {
  const sent: unknown[] = [];
  const api = portalApi(me, {
    "GET /projects/weddings": () => jsonResponse({ data: { items: [wedding] } }),
    [`GET ${LINE}`]: () => jsonResponse({ data: sent.length > 0 ? after : found }),
    [`POST ${DECISION}`]: decided ?? (() => jsonResponse({ data: after.asks[0]?.approval })),
  });
  await renderWithApi(
    <WeddingBudgetLineScreen lineId={LINE_ID} weddingId={OWN_WEDDING.id} />,
    (input, init) => {
      if (init?.method === "POST" && typeof init.body === "string")
        sent.push(JSON.parse(init.body));
      return api(input, init);
    },
  );
  return sent;
}
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const ANSWERS = ["budget-accept", "budget-changes", "budget-decline"] as const;

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("what AMPM asks them to agree to", () => {
  it.each([390, 1280])("says how much, for what, and by when, at %i", async (width) => {
    mockWindow.width = width;
    await show(ASKED);
    expect(await screen.findByRole("header", { name: "Mandap flowers" })).toBeOnTheScreen();
    expect(screen.getByText("Décor. Sangeet")).toBeOnTheScreen();
    expect(screen.getByText("₹2,40,000")).toBeOnTheScreen();
    expect(screen.getByText("Marigold and jasmine")).toBeOnTheScreen();
    expect(
      screen.getByText(/^Please answer by 29.December\. Your yes locks this amount\./),
    ).toBeOnTheScreen();
    for (const testID of ANSWERS) expect(screen.getByTestId(testID)).toBeOnTheScreen();
  });

  it("takes a yes only on the second press, and then shows it agreed", async () => {
    const sent = await show(ASKED, { after: AGREED });
    await press("budget-accept");
    expect(await screen.findByText("Say yes to ₹2,40,000?")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await press("budget-yes-confirm");
    expect(await screen.findByText("You said yes. It’s agreed.")).toBeOnTheScreen();
    expect(sent).toEqual([{ decision: "approved" }]);
    expect(await screen.findByTestId("budget-standing")).toBeOnTheScreen();
    expect(screen.getByText("You said yes")).toBeOnTheScreen();
  });

  it("names whose yes is still needed where both must say it", async () => {
    const both = { ...FLOWERS_ASK, requiredDecisions: 2 };
    const asks = (approval: typeof both) => ({ ...ASKED, asks: [{ description: null, approval }] });
    const after = asks({ ...both, answers: [answered({ approver: YOU })], canDecide: false });
    await show(asks(both), { after });
    await press("budget-accept");
    expect(await screen.findByText(/It’s agreed once Kabir says yes too\./)).toBeOnTheScreen();
    await press("budget-yes-confirm");
    expect(await screen.findByText("You said yes. We’re waiting for Kabir.")).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByTestId("budget-accept")).toBeNull());
  });

  it("needs a few words with a no, and sends them", async () => {
    const sent = await show(ASKED);
    await press("budget-decline");
    await press("budget-decline-sheet-confirm");
    expect(await screen.findByText("Tell us why, in a few words.")).toBeOnTheScreen();
    expect(sent).toEqual([]);
    await fireEvent.changeText(screen.getByTestId("budget-decline-why"), " We’ll skip it ");
    await press("budget-decline-sheet-confirm");
    expect(await screen.findByText("You said no. We’ll talk it over with you.")).toBeOnTheScreen();
    expect(sent).toEqual([{ decision: "rejected", comment: "We’ll skip it" }]);
  });

  it.each([
    ["the other was first", failure("conflict", 409, "This has been answered already"), /already$/],
    ["it was lost", failure("internal", 500), /^Your answer didn’t reach us\. Try again\.$/],
  ])("says why an answer did not count, when %s", async (_, refusal, words) => {
    await show(ASKED, { decided: () => refusal });
    await press("budget-accept");
    await press("budget-yes-confirm");
    expect(await screen.findByText(words)).toBeOnTheScreen();
    expect(screen.getByTestId("budget-question")).toBeOnTheScreen();
  });
});

describe("a line that waits for nothing", () => {
  it("says what is planned, with nothing to answer", async () => {
    await show(PLANNED);
    const standing = within(await screen.findByTestId("budget-standing"));
    expect(standing.getByText("Planned")).toBeOnTheScreen();
    expect(standing.getByText("₹2,40,000")).toBeOnTheScreen();
    for (const testID of [...ANSWERS, "budget-answers"]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
  });

  it("has the way to ask about it, as nothing else is asked of them", async () => {
    await show(PLANNED);
    await press("budget-ask");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/requests/new",
      params: { wedding: OWN_WEDDING.id, kind: "question" },
    });
  });

  it("keeps what they answered before, with the words that went with it", async () => {
    const approval = {
      ...FLOWERS_ASK,
      status: "revision_requested" as const,
      canDecide: false,
      decidedAt: "2026-12-21T06:30:00.000Z",
      answers: [
        answered({ approver: KABIR, decision: "revision_requested", comment: "Fewer flowers" }),
      ],
    };
    await show({ ...PLANNED, asks: [{ description: null, approval }] });
    expect(await screen.findByText("What you’ve answered")).toBeOnTheScreen();
    expect(screen.getByText("Changes asked")).toBeOnTheScreen();
    expect(screen.getByText("“Fewer flowers”")).toBeOnTheScreen();
  });
});

describe("when they can't answer", () => {
  it("only reads while their wedding is on hold", async () => {
    await show(ASKED, { wedding: { ...OWN_WEDDING, status: "on_hold", holdMessage: null } });
    expect(await screen.findByText("Your wedding is on hold")).toBeOnTheScreen();
    expect(screen.getByText("₹2,40,000")).toBeOnTheScreen();
    for (const testID of ANSWERS) expect(screen.queryByTestId(testID)).toBeNull();
  });

  it("reads the same for a line that is gone and one that is kept from them", async () => {
    const api = portalApi(onWedding(ME_SUBSCRIBER), {
      "GET /projects/weddings": () => jsonResponse({ data: { items: [OWN_WEDDING] } }),
      [`GET ${LINE}`]: () => failure("not_found", 404),
    });
    await renderWithApi(<WeddingBudgetLineScreen lineId={LINE_ID} />, api);
    expect(await screen.findByText("This isn’t in your budget")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "See your budget" }));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/portal/wedding/budget",
      params: { wedding: OWN_WEDDING.id },
    });
  });

  it("isn't there for a client with no wedding under way", async () => {
    await show(ASKED, { me: ME_LOCKED });
    await waitFor(() => expect(screen.queryByTestId("budget-question")).toBeNull());
  });
});
