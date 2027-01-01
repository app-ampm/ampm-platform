import type * as UiModule from "@ampm/ui";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { CALL_ROUTES, CALLS, homesPage } from "../guest-calls/guest-calls.test-utils";
import { LINK_URL, linkFixture, LINKS } from "../guest-help/guest-help.test-utils";
import { onIt, page, sendingApi } from "../guest-messages/guest-messages.test-utils";
import { renderWithApi, TODAY, WEDDING_ID } from "./guests.test-utils";
import { GuestsSide } from "./guests-side";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));
const mockCopy = jest.fn();
jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  copyText: (words: string) => mockCopy(words),
}));

const BRIDES = linkFixture({
  scope: "side",
  side: "bride",
  household: null,
  url: LINK_URL,
  timesOpened: 12,
  lastOpenedAt: "2026-11-05T06:30:00.000Z",
});

const show = async (routes: Parameters<typeof sendingApi>[1] = {}, me = onIt("RG")) => {
  const api = sendingApi(me, { ...CALL_ROUTES, [LINKS]: () => page([BRIDES]), ...routes });
  await renderWithApi(<GuestsSide projectId={WEDDING_ID} />, api.fetch);
  return api;
};

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
  mockCopy.mockReset().mockResolvedValue(true);
});

describe("beside the guests at a desk (AGuests)", () => {
  it("has the links many share, each to copy, and leads to the rest", async () => {
    await show();
    const links = within(await screen.findByTestId("guests-shared-links"));
    expect(links.getByText("Bride’s side")).toBeOnTheScreen();
    expect(links.getByText("Opened 12 times, last on 5 November")).toBeOnTheScreen();
    await fireEvent.press(links.getByTestId(`guests-link-${BRIDES.id}`));
    expect(mockCopy).toHaveBeenCalledWith(LINK_URL);
    expect(await links.findByText("Copied")).toBeOnTheScreen();
    await fireEvent.press(links.getByTestId("guests-links-all"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/links",
      params: { wedding: WEDDING_ID, show: "shared" },
    });
  });

  it("says how many households to call, and nothing once there are none", async () => {
    await show();
    expect(await screen.findByText("2 households to call")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("guests-calls"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/guests/links",
      params: { wedding: WEDDING_ID, show: "calls" },
    });
  });

  it("has no card for calls while nobody has to be called", async () => {
    const api = await show({ [CALLS]: () => homesPage([]), [LINKS]: () => page([]) });
    expect(await screen.findByText("No link for a family group yet.")).toBeOnTheScreen();
    await waitFor(() => expect(api.sent.map(({ path }) => path)).toContain(CALLS));
    expect(screen.queryByTestId("guests-to-call")).toBeNull();
  });

  it("asks for neither for somebody who may open neither page", async () => {
    const api = await show({}, onIt("VC"));
    expect(await screen.findByText(/The family reads this list/)).toBeOnTheScreen();
    await waitFor(() => expect(api.sent.length).toBeGreaterThan(0));
    const asked = api.sent.map(({ path }) => path);
    expect(asked).not.toContain(CALLS);
    expect(asked).not.toContain(LINKS);
  });
});
