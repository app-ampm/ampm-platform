import type { BudgetLineInternalView } from "@ampm/core";

import { everyAnswer, failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  ENQUIRY_ID,
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { BudgetLineScreen } from "./budget-line-screen";
import {
  ASK,
  BAND,
  BUDGET,
  budgetApi,
  budgetOf,
  FLOWERS,
  FROM_PROPOSAL,
  FRAMES_PRICE,
  HALL,
  PHOTOS,
  PHOTOS_AGREED,
  rupees,
  SHUTTER_PRICE,
} from "./wedding-budget.test-utils";

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const pageOf = ({ id }: BudgetLineInternalView) => (
  <BudgetLineScreen projectId={WEDDING_ID} lineId={id} />
);
const at = ({ id }: BudgetLineInternalView): string => `${BUDGET}/lines/${id}`;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const inside = async (testID: string) => within(await screen.findByTestId(testID));
/** Which of the page's buttons there are, in order. */
const buttons = () => {
  const all = ["ask", "take-back", "edit", "correct", "show", "hide", "remove"];
  return all.filter((each) => screen.queryByTestId(`budget-line-${each}`) !== null);
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  mockBack.mockClear();
});

describe("one line of the budget (TW-37, D-323)", () => {
  it("says what we promised at the family's own request, with the way to it (D-327)", async () => {
    const requestId = "018f0000-0000-7000-8000-0000000b00e1";
    const promised = [{ requestId, number: 31, amount: rupees(70_000) }];
    const line = { ...HALL, promised };
    await renderWithApi(pageOf(line), budgetApi(priyasMe(), { lines: [line] }).fetch);
    const note = await inside("budget-line-promised");
    expect(note.getByText("We said yes to ₹70,000 more")).toBeOnTheScreen();
    await fireEvent.press(note.getByText("See request 31"));
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ params: { requestId } }));
  });

  it.each([1440, 390])(
    "shows its amounts, what it costs AMPM and its history, at %i",
    async (width) => {
      mockWindow.width = width;
      const correction = {
        id: "018f0000-0000-7000-8000-0000000b00d1",
        from: rupees(1_000_000),
        to: rupees(950_000),
        reason: "A room fewer",
        by: "Farah Finance",
        at: "2026-11-05T09:30:00.000Z",
      };
      const history = { asks: [ASK], corrections: [correction] };
      await renderWithApi(pageOf(HALL), budgetApi(priyasMe(), { history }).fetch);
      expect(await screen.findByRole("header", { name: "Rooms and the hall" })).toBeOnTheScreen();
      expect(await screen.findByText(/^The family said yes to ₹10,00,000\./)).toBeOnTheScreen();
      const internal = await inside("budget-line-internal");
      expect(await internal.findByText("₹8,20,000")).toBeOnTheScreen();
      expect(internal.getByText("18%, ₹1,80,000")).toBeOnTheScreen();
      expect((await inside("budget-line-facts")).getByText("A hotel")).toBeOnTheScreen();
      const asked = await inside("budget-ask-1");
      expect(asked.getByText("Yes, from Ananya")).toBeOnTheScreen();
      expect(screen.getByText("Corrected from ₹10,00,000 to ₹9,50,000")).toBeOnTheScreen();
      expect(screen.getByText("“A room fewer”")).toBeOnTheScreen();
    },
  );

  it("reads the same for one that is not there and one that is not theirs", async () => {
    const routes = { [at(HALL)]: () => failure("not_found", 404) };
    await renderWithApi(pageOf(HALL), budgetApi(priyasMe(), { routes }).fetch);
    expect(await screen.findByText("This line isn’t here")).toBeOnTheScreen();
  });

  it("opens the enquiry whose proposal it was made from, where its history begins", async () => {
    await renderWithApi(
      pageOf(FROM_PROPOSAL),
      budgetApi(weddingsMe(["SA"]), { lines: [FROM_PROPOSAL] }).fetch,
    );
    const began = await inside("budget-accepted");
    expect(began.getByText("₹48,00,000, accepted with the hotel’s proposal")).toBeOnTheScreen();
    await press("budget-line-enquiry");
    expect(mockPush).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}`);
  });
});

describe("a line a vendor's price is for (D-332)", () => {
  it("opens each vendor the family is choosing between, and asks about it in no other way", async () => {
    await renderWithApi(pageOf(PHOTOS), budgetApi(priyasMe(), { lines: [PHOTOS] }).fetch);
    expect(await screen.findByText(/^They’re choosing between Monsoon Frames/)).toBeOnTheScreen();
    expect(screen.queryByTestId("budget-line-ask")).toBeNull();
    expect(await screen.findByRole("link", { name: "Open Monsoon Frames" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Open Second Shutter" }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/vendors/[optionId]",
      params: { projectId: WEDDING_ID, optionId: SHUTTER_PRICE.optionId },
    });
  });

  it("opens the vendor they agreed to, and none that is off the wedding", async () => {
    const { vendorProposal } = PHOTOS_AGREED;
    const left = vendorProposal && { ...vendorProposal, isStanding: false };
    const lines = [PHOTOS_AGREED, { ...PHOTOS_AGREED, id: HALL.id, vendorProposal: left }];
    const { fetch } = budgetApi(priyasMe(), { lines });
    await renderWithApi(pageOf(PHOTOS_AGREED), fetch);
    const link = `budget-line-vendor-${FRAMES_PRICE.optionId}`;
    expect(await screen.findByTestId(link)).toBeOnTheScreen();
    await screen.unmount();
    await renderWithApi(pageOf(HALL), fetch);
    expect(await screen.findByText(/^The family said yes to Monsoon Frames/)).toBeOnTheScreen();
    expect(screen.queryByTestId(link)).toBeNull();
  });
});

describe("what each role may do with it (permission-matrix §5.7)", () => {
  it.each([
    ["the Super Admin, a draft", "SA", FLOWERS, ["ask", "edit", "show", "remove"]],
    ["Finance, a draft", "FA", FLOWERS, ["ask", "edit", "show"]],
    ["the Super Admin, a question", "SA", BAND, ["take-back", "edit"]],
    ["the Super Admin, an approved line", "SA", HALL, ["edit"]],
    ["Finance, an approved line", "FA", HALL, ["edit", "correct"]],
    ["the hotel team, a line of its own", "HT", HALL, ["edit"]],
    ["the Creative Director, any line", "CD", HALL, []],
  ] as const)("%s", async (_, role, line, may) => {
    const client = await renderWithApi(pageOf(line), budgetApi(weddingsMe([role])).fetch);
    // Who is reading decides them: nothing may still be on its way, and then the page is drawn from it.
    await screen.findByTestId("budget-line-facts");
    await everyAnswer(client);
    await waitFor(() => expect(buttons()).toEqual(may));
  });

  it("has no locked box for someone who may not know the cost, and asks for none", async () => {
    const api = budgetApi(weddingsMe(["CD"]));
    await renderWithApi(pageOf(HALL), api.fetch);
    await screen.findByTestId("budget-line-facts");
    expect(screen.queryByTestId("budget-line-internal")).toBeNull();
    expect(screen.queryByText(/margin|cost/i)).toBeNull();
    expect(api.sent.some(({ path }) => path.endsWith("/costs"))).toBe(false);
  });
});

describe("changing where it stands", () => {
  it("asks the family about this one line", async () => {
    const api = budgetApi(priyasMe());
    await renderWithApi(pageOf(FLOWERS), api.fetch);
    await press("budget-line-ask");
    const sheet = await inside("budget-lines-sheet");
    expect(sheet.getByText("Flowers, ₹4,00,000.")).toBeOnTheScreen();
    await press("budget-lines-send");
    expect(await screen.findByText("The family is asked about 1 line")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { path: `${BUDGET}/approvals`, body: { lineIds: [FLOWERS.id] } },
    ]);
  });

  it("takes the question back, after asking", async () => {
    const api = budgetApi(priyasMe());
    await renderWithApi(pageOf(BAND), api.fetch);
    await press("budget-line-take-back");
    expect(await screen.findByText("Take the question back?")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await press("budget-verb-confirm");
    expect(await screen.findByText("The family isn’t asked about it any more")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([{ method: "DELETE", path: `${at(BAND)}/approval` }]);
  });

  it("takes a line off, and leaves its page", async () => {
    const api = budgetApi(weddingsMe(["SA"]), {
      routes: { [at(FLOWERS)]: (init) => ok(init?.method === "DELETE" ? budgetOf([]) : FLOWERS) },
    });
    await renderWithApi(pageOf(FLOWERS), api.fetch);
    await press("budget-line-remove");
    await press("budget-verb-confirm");
    expect(await screen.findByText("Flowers is off the budget")).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalled();
  });

  it("lets nobody change what the family is deciding on, but AMPM's own side of it", async () => {
    const api = budgetApi(priyasMe());
    await renderWithApi(pageOf(BAND), api.fetch);
    await screen.findByTestId("budget-line-internal");
    await waitFor(() =>
      expect(api.sent.some(({ path }) => path === `${at(BAND)}/costs`)).toBe(true),
    );
    await press("budget-line-edit");
    expect(await screen.findByText("The family is deciding on this")).toBeOnTheScreen();
    expect(screen.getByTestId("budget-title")).toBeDisabled();
    await type("budget-cost", "190000");
    await press("budget-submit");
    expect(await screen.findByText("Band and sound is saved")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "PATCH", path: at(BAND), body: { cost: rupees(190_000) } },
    ]);
  });
});

describe("Finance corrects an approved amount (AC-36.2)", () => {
  it("needs the right amount and the reason", async () => {
    const api = budgetApi(weddingsMe(["FA"]));
    await renderWithApi(pageOf(HALL), api.fetch);
    await press("budget-line-correct");
    await type("budget-correct-amount", "950000");
    await press("budget-correct-save");
    expect(written(api)).toEqual([]);
    await type("budget-correct-reason", "A room fewer");
    await press("budget-correct-save");
    expect(await screen.findByText("Approved is now ₹9,50,000")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        path: `${at(HALL)}/correction`,
        body: { approved: rupees(950_000), reason: "A room fewer" },
      },
    ]);
  });
});
