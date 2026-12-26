import type { WeddingProjectStaffView } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { WeddingScreen } from "./wedding-screen";
import {
  failure,
  ok,
  priyasMe,
  renderWithApi,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
  written,
} from "./weddings.test-utils";

/* Where a wedding stands, moved from its page (D-307): start planning, put on hold, resume. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const PATH = `/projects-admin/weddings/${WEDDING_ID}`;
const REASON = "Waiting for the second payment";
const MESSAGE = "We’ll start again after the holidays.";
const HELD = weddingFixture({
  status: "on_hold",
  hold: { reason: REASON, clientMessage: MESSAGE, statusBefore: "planning" },
});

/** The page over a wedding that stands here and answers `verb` with that. */
async function show(
  wedding: WeddingProjectStaffView,
  verb = "none",
  answer: () => Response = () => ok(wedding),
  me = priyasMe(),
) {
  const api = weddingsApi(me, { [PATH]: () => ok(wedding), [`${PATH}/${verb}`]: answer });
  await renderWithApi(<WeddingScreen projectId={WEDDING_ID} />, api.fetch);
  await screen.findByText("None for this wedding.");
  return api;
}
const status = () => within(screen.getByTestId("wedding-status"));

beforeEach(() => {
  mockWindow.width = 1440;
});

describe("a wedding's status on its page", () => {
  it.each([1440, 390])("starts planning once it is confirmed, at %i wide", async (width) => {
    mockWindow.width = width;
    const planning = weddingFixture({ status: "planning" });
    const api = await show(weddingFixture({ status: "setup" }), "start-planning", () =>
      ok(planning),
    );
    await fireEvent.press(await screen.findByTestId("wedding-start-planning"));
    expect(await screen.findByText("Start planning this wedding?")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await fireEvent.press(screen.getByTestId("wedding-move-confirm"));
    await waitFor(() => expect(status().getByText("Planning")).toBeOnTheScreen());
    expect(written(api)).toMatchObject([{ path: `${PATH}/start-planning`, body: {} }]);
    expect(screen.queryByTestId("wedding-start-planning")).toBeNull();
  });

  it("takes a live one back a step, with why (D-419)", async () => {
    const me = dayMe("PM");
    const [live, ready] = [weddingFixture({ status: "live" }), weddingFixture({ status: "ready" })];
    const api = await show(live, "take-back", () => ok(ready), me);
    await fireEvent.press(await screen.findByTestId("wedding-take-back"));
    await fireEvent.press(await screen.findByTestId("wedding-move-confirm"));
    expect(screen.getByText("Give a reason of at least 3 characters.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("wedding-take-back-reason"), "Too early");
    await fireEvent.press(screen.getByTestId("wedding-move-confirm"));
    expect(await screen.findByText("The wedding is ready, not live")).toBeOnTheScreen();
    const body = { from: "live", reason: "Too early" };
    expect(written(api)).toMatchObject([{ path: `${PATH}/take-back`, body }]);
  });

  it("puts it on hold with a reason, and shows the team why and what the family was told", async () => {
    const api = await show(weddingFixture(), "hold", () => ok(HELD));
    await fireEvent.press(await screen.findByTestId("wedding-hold"));
    await fireEvent.press(await screen.findByTestId("wedding-move-confirm"));
    expect(screen.getByText("Give a reason of at least 3 characters.")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);

    await fireEvent.changeText(screen.getByTestId("wedding-hold-reason"), ` ${REASON} `);
    await fireEvent.changeText(screen.getByTestId("wedding-hold-message"), MESSAGE);
    await fireEvent.press(screen.getByTestId("wedding-move-confirm"));
    const panel = within(await screen.findByTestId("wedding-hold-panel"));
    expect(panel.getByText(REASON)).toBeOnTheScreen();
    expect(panel.getByText("Only the team sees it")).toBeOnTheScreen();
    expect(panel.getByText(MESSAGE)).toBeOnTheScreen();
    expect(status().getByText("On hold")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-hold")).toBeNull();
    expect(written(api)).toMatchObject([
      { path: `${PATH}/hold`, body: { reason: REASON, clientMessage: MESSAGE } },
    ]);
  });

  it("sends no message where none was written, and refuses one too long", async () => {
    const api = await show(weddingFixture(), "hold", () => ok(HELD));
    await fireEvent.press(await screen.findByTestId("wedding-hold"));
    await fireEvent.changeText(await screen.findByTestId("wedding-hold-reason"), REASON);
    await fireEvent.changeText(screen.getByTestId("wedding-hold-message"), "x".repeat(501));
    await fireEvent.press(screen.getByTestId("wedding-move-confirm"));
    expect(screen.getByText("Keep the message under 500 characters.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("wedding-hold-message"), "  ");
    await fireEvent.press(screen.getByTestId("wedding-move-confirm"));
    await waitFor(() =>
      expect(written(api)).toMatchObject([{ body: { reason: REASON, clientMessage: null } }]),
    );
  });

  it("resumes it from the band, to where it was", async () => {
    const back = weddingFixture({ status: "planning" });
    const api = await show(HELD, "resume", () => ok(back));
    const band = within(screen.getByTestId("wedding-on-hold"));
    await fireEvent.press(await band.findByTestId("wedding-resume"));
    expect(await screen.findByText(/^It goes back to “Planning”/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("wedding-move-confirm"));
    await waitFor(() => expect(screen.queryByTestId("wedding-on-hold")).toBeNull());
    expect(status().getByText("Planning")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([{ path: `${PATH}/resume`, body: {} }]);
  });

  it("says why it was refused, and shows where the wedding stands now", async () => {
    let wedding = weddingFixture();
    const api = weddingsApi(priyasMe(), {
      [PATH]: () => ok(wedding),
      [`${PATH}/hold`]: () => failure("conflict", 409, "This wedding is already on hold"),
    });
    await renderWithApi(<WeddingScreen projectId={WEDDING_ID} />, api.fetch);
    await fireEvent.press(await screen.findByTestId("wedding-hold"));
    await fireEvent.changeText(await screen.findByTestId("wedding-hold-reason"), REASON);
    wedding = HELD;
    await fireEvent.press(screen.getByTestId("wedding-move-confirm"));
    expect(await screen.findByText("This wedding is already on hold")).toBeOnTheScreen();
    expect(await screen.findByTestId("wedding-on-hold")).toBeOnTheScreen();
  });

  it("shows Sales that it is on hold, with nothing to press", async () => {
    await show(HELD, "none", undefined, weddingsMe(["SM"]));
    expect(screen.getByTestId("wedding-on-hold")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-resume")).toBeNull();
    expect(screen.queryByTestId("wedding-hold")).toBeNull();
  });
});
