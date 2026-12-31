import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { renderWithApi, TODAY, written, type WeddingsApi } from "../weddings/weddings.test-utils";
import { budgetOf, FLOWERS, HALL, rupees } from "../wedding-budget/wedding-budget.test-utils";
import { TeamRequestScreen } from "./team-request-screen";
import {
  COST,
  PARKING_TAKEN,
  pathOf,
  queueApi,
  readOnly,
  SONGS,
} from "./wedding-requests.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => false,
  }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const hasNone = (...testIDs: readonly string[]) => {
  for (const testID of testIDs) expect(screen.queryByTestId(testID)).toBeNull();
};
const wrote = async (api: WeddingsApi) => {
  await waitFor(() => expect(written(api).length).toBeGreaterThan(0));
  return written(api).map(({ method, path, body }) => [method, path.split("/").at(-1), body]);
};

async function open(request = PARKING_TAKEN, answers: Parameters<typeof queueApi>[1] = {}) {
  const api = queueApi([request], answers);
  await renderWithApi(<TeamRequestScreen requestId={request.id} />, api.fetch);
  await screen.findByTestId("request-said");
  return api;
}

beforeEach(() => setToday(TODAY));

describe("what a change would cost (AC-29.2, D-327)", () => {
  const BUDGET = `/projects-admin/weddings/${SONGS.wedding.id}/budget`;
  /** The page of a change that answers with the cost it was given, and keeps it. */
  const costed = (first: typeof SONGS) => {
    let kept = first;
    return open(first, {
      routes: {
        [BUDGET]: () => ok(budgetOf([FLOWERS, HALL])),
        [pathOf(SONGS)]: () => ok(kept),
        [`${pathOf(SONGS)}/cost`]: () => {
          kept = { ...SONGS, cost: COST };
          return ok(kept);
        },
      },
    });
  };

  it("is said on a line of the budget, with how far it goes, and kept on the page", async () => {
    const api = await costed(SONGS);
    expect(screen.getByText("Nobody has said")).toBeOnTheScreen();
    await press("request-cost");
    await press("request-cost-save");
    expect(await screen.findByText("Choose the line it falls on")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await press("request-cost-line");
    await fireEvent.press(await screen.findByText("Rooms and the hall"));
    await fireEvent.changeText(screen.getByTestId("request-cost-amount"), "100000");
    expect(
      await screen.findByText("That’s 10% of the line, 7.1% of the whole budget"),
    ).toBeOnTheScreen();
    await press("request-cost-save");
    expect(await wrote(api)).toEqual([
      ["PUT", "cost", { cost: { lineId: HALL.id, amount: rupees(100_000) } }],
    ]);
    expect(await screen.findByText("₹70,000 more on Flowers")).toBeOnTheScreen();
  });

  it("can be nothing after all", async () => {
    const api = await costed({ ...SONGS, cost: COST });
    await press("request-cost");
    await press("request-cost-clear");
    expect(await wrote(api)).toEqual([["PUT", "cost", { cost: null }]]);
  });

  it("leaves a yes to one that is very large to a Super Admin", async () => {
    const can = { ...SONGS.can, moves: ["rejected"] satisfies (typeof SONGS.can)["moves"] };
    await open({ ...SONGS, can, cost: { ...COST, ofTotal: 18, needsSuperAdmin: true } });
    await press("request-answer-next");
    expect(await screen.findByRole("radio", { name: "Say no" })).toBeOnTheScreen();
    expect(screen.queryByRole("radio", { name: "Say yes" })).toBeNull();
    expect(
      screen.getByText(/moves the whole budget by 18%, so only a Super Admin/),
    ).toBeOnTheScreen();
  });

  it("leads to the line of the budget once it is a yes, and shows none to who reads no budget", async () => {
    await open({ ...SONGS, status: "accepted", cost: COST });
    expect(screen.getByTestId("request-cost-open-line")).toBeOnTheScreen();
    await screen.unmount();
    await open(readOnly(SONGS));
    hasNone("request-cost", "request-cost-said");
  });
});
