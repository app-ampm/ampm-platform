import type { LateWedding, WeddingLate } from "@ampm/core";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
} from "../weddings/weddings.test-utils";
import { LateWeddingsPanel } from "./late-weddings-panel";
import {
  LATE,
  lateWeddingFixture,
  MILESTONE_ID,
  NOTHING_LATE,
  OTHER_LATE,
} from "./late.test-utils";
import { WeddingLatePanel } from "./wedding-late-panel";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const EVERYWHERE = "/projects-admin/late";
const ONE = `/projects-admin/weddings/${WEDDING_ID}/late`;

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("what is late, on the team's home (TW-01, D-340)", () => {
  const open = async (items: readonly LateWedding[]) => {
    const api = weddingsApi(priyasMe(), { [EVERYWHERE]: () => ok({ items }) });
    await renderWithApi(<LateWeddingsPanel />, api.fetch);
    return api;
  };

  it("has a row for each wedding, which opens it", async () => {
    await open([lateWeddingFixture(), OTHER_LATE]);
    expect(await screen.findByRole("header", { name: "What is late" })).toBeOnTheScreen();
    const row = within(screen.getByTestId(`late-wedding-${WEDDING_ID}`));
    expect(row.getByText("Ananya & Kabir")).toBeOnTheScreen();
    expect(
      row.getByText("Four late tasks, ₹12,50,000 not paid and two vendors not confirmed"),
    ).toBeOnTheScreen();
    expect(row.getByText("13 days to go")).toBeOnTheScreen();
    expect(screen.queryByTestId("dashboard-late-all")).toBeNull();
    await fireEvent.press(screen.getByTestId(`late-wedding-${WEDDING_ID}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]",
      params: { projectId: WEDDING_ID },
    });
  });

  it("shows the first five, and the rest when asked", async () => {
    const { wedding, ...parts } = OTHER_LATE;
    const items = Array.from({ length: 7 }, (_, index) => ({
      ...parts,
      wedding: {
        ...wedding,
        id: `018f0000-0000-7000-8000-00000011000${index}`,
        name: `Wedding ${index + 1}`,
      },
    }));
    await open(items);
    expect(await screen.findAllByText("One late task")).toHaveLength(5);
    await fireEvent.press(screen.getByRole("button", { name: "Show all seven weddings" }));
    expect(screen.getAllByText("One late task")).toHaveLength(7);
    expect(screen.queryByTestId("dashboard-late-all")).toBeNull();
  });

  it("is not there while nothing is late", async () => {
    const api = await open([]);
    await waitFor(() => expect(api.sent.some(({ path }) => path === EVERYWHERE)).toBe(true));
    expect(screen.queryByText("What is late")).toBeNull();
  });

  it("says so when it can't be read, and asks again", async () => {
    let answer = () => failure("internal", 500);
    const api = weddingsApi(priyasMe(), { [EVERYWHERE]: () => answer() });
    await renderWithApi(<LateWeddingsPanel />, api.fetch);
    const retry = await screen.findByRole("button", { name: /try again/i });
    answer = () => ok({ items: [OTHER_LATE] });
    await fireEvent.press(retry);
    expect(await screen.findByText("Rhea & Aarav")).toBeOnTheScreen();
  });
});

describe("what is late, on the wedding's own page (TW-32, D-340)", () => {
  const open = async (late: WeddingLate) => {
    const api = weddingsApi(priyasMe(), { [ONE]: () => ok(late) });
    await renderWithApi(<WeddingLatePanel wedding={weddingFixture()} />, api.fetch);
    return api;
  };

  it("has a row for each part, opening where it is settled", async () => {
    await open(LATE);
    expect(await screen.findByText("Four tasks are late")).toBeOnTheScreen();
    expect(screen.getByText("Two vendors aren’t confirmed")).toBeOnTheScreen();
    expect(
      screen.getByLabelText("₹12,50,000 was due 1 November. The second part"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("late-payments"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/payments/[milestoneId]",
      params: { projectId: WEDDING_ID, milestoneId: MILESTONE_ID },
    });
  });

  it("leaves out what the reader was not sent", async () => {
    await open({ ...NOTHING_LATE, tasks: LATE.tasks });
    expect(await screen.findByTestId("late-tasks")).toBeOnTheScreen();
    expect(screen.queryByTestId("late-payments")).toBeNull();
    expect(screen.queryByTestId("late-vendors")).toBeNull();
  });

  it("is not there while nothing is late", async () => {
    const api = await open(NOTHING_LATE);
    await waitFor(() => expect(api.sent.some(({ path }) => path === ONE)).toBe(true));
    expect(screen.queryByTestId("wedding-late")).toBeNull();
  });
});
