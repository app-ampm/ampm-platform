import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { failure, renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import {
  dayMe,
  exceptionFixture,
  FLOWERS,
  haldi,
  HALDI_ID,
  HEADCOUNT,
  PERMIT,
  READINESS,
  readinessApi,
  readinessFixture,
  sangeet,
  SANGEET_ID,
  SOUND,
  THE_WEEK_BEFORE,
} from "./readiness.test-utils";
import { WeddingReadinessPage } from "./wedding-readiness-page";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingReadinessPage wedding={weddingFixture()} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const ASKED = { ...PERMIT, exception: exceptionFixture() };
const withAsked = readinessFixture({ functions: [sangeet([ASKED])] });

beforeEach(() => {
  setToday(THE_WEEK_BEFORE);
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("the checks before a wedding's functions (TW-74, D-401)", () => {
  it.each([390, 1440])("stand by what they mean for the function, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, readinessApi(dayMe("PM")).fetch);
    // It opens on the function with something in its way, not on the first of them.
    const tile = await screen.findByTestId(`checks-of-${SANGEET_ID}-tab`);
    expect(tile).toBeSelected();
    expect(tile).toHaveProp(
      "accessibilityLabel",
      "Sangeet, 1 of 3 ready, Stuck, Saturday 13 February, 19:30, Lakeside Lawn",
    );
    const stops = within(screen.getByTestId(`checks-of-${SANGEET_ID}`));
    expect(stops.getByText("Stops the Sangeet going ahead")).toBeOnTheScreen();
    expect(stops.getByText("Priya Manager, by 13 February, 17:30")).toBeOnTheScreen();
    expect(stops.getByText("Stuck: The officer comes on Monday")).toBeOnTheScreen();
    expect(stops.queryByText("Flowers at the gate")).toBeNull();
    const canWait = within(screen.getByTestId(`checks-can-wait-${SANGEET_ID}`));
    expect(canWait.getByText("Not a must")).toBeOnTheScreen();
    const ready = within(screen.getByTestId(`checks-ready-${SANGEET_ID}`));
    expect(ready.getByText("Headcount sent")).toBeOnTheScreen();
    expect(screen.getByText("The Sangeet can’t go live yet")).toBeOnTheScreen();
  });

  it("show of what is ready only the first few", async () => {
    const done = Array.from({ length: 6 }, (_, at) => ({
      ...HEADCOUNT,
      id: `${HEADCOUNT.id.slice(0, -1)}${String(at)}`,
      title: `Ready thing ${String(at + 1)}`,
    }));
    const data = readinessFixture({ functions: [sangeet(done)] });
    await renderWithApi(page, readinessApi(dayMe("PM"), data).fetch);
    expect(await screen.findByText("Ready thing 3")).toBeOnTheScreen();
    expect(screen.queryByText("Ready thing 4")).toBeNull();
    await fireEvent.press(screen.getByText("Show 3 more"));
    expect(await screen.findByText("Ready thing 6")).toBeOnTheScreen();
  });

  it("are ticked in place, with the version that was seen", async () => {
    const api = readinessApi(dayMe("HL"));
    await renderWithApi(page, api.fetch);
    await press(`check-${SOUND.id}-tick`);
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PUT",
      path: `${READINESS}/checks/${SOUND.id}/status`,
      body: { status: "done", version: 3 },
    });
  });

  it("are given to a function from AMPM's list", async () => {
    const api = readinessApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await press(`checks-of-${HALDI_ID}-tab`);
    await press(`checks-start-${HALDI_ID}`);
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: READINESS,
      body: { functionIds: [HALDI_ID] },
    });
    expect(await screen.findByText("The Haldi has its checks")).toBeOnTheScreen();
  });

  it("are given to every function at once where two have none", async () => {
    const none = readinessFixture({ functions: [haldi(null), sangeet(null)] });
    const api = readinessApi(dayMe("PM"), none);
    await renderWithApi(page, api.fetch);
    await press("checks-start-all");
    await waitFor(() => expect(written(api)[0]).toMatchObject({ path: READINESS, body: {} }));
  });

  it("are added with who sees to them and by when", async () => {
    const api = readinessApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await press(`checks-add-${SANGEET_ID}`);
    await press("check-save");
    expect(await screen.findByText("Say what is checked")).toBeOnTheScreen();
    await type("check-title", "Generator here");
    await press("check-owner");
    await fireEvent.press(await screen.findByRole("radio", { name: "Kabir Hospitality" }));
    await press("check-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: `${READINESS}/functions/${SANGEET_ID}/checks`,
      body: { title: "Generator here", isRequired: true, dueAt: null },
    });
    await waitFor(() => expect(screen.queryByTestId("check-sheet")).toBeNull());
  });

  it("say what they are stuck on", async () => {
    const api = readinessApi(dayMe("VC"));
    await renderWithApi(page, api.fetch);
    await press(`check-${SOUND.id}-open`);
    await press(`check-${SOUND.id}-stuck`);
    await press("check-stuck-save");
    expect(await screen.findByText("Say what it is stuck on")).toBeOnTheScreen();
    await type("check-stuck-reason", "The DJ’s van broke down");
    await press("check-stuck-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toEqual({
      status: "blocked",
      blockedReason: "The DJ’s van broke down",
      version: 3,
    });
  });
});

describe("who may do what with them (note 39)", () => {
  it("lets a coordinator mark and ask, and not write the list", async () => {
    await renderWithApi(page, readinessApi(dayMe("CD")).fetch);
    await press(`check-${SOUND.id}-open`);
    expect(await screen.findByTestId(`check-${SOUND.id}-ask`)).toBeOnTheScreen();
    for (const testID of [
      `check-${SOUND.id}-change`,
      `check-${SOUND.id}-remove`,
      `checks-add-${SANGEET_ID}`,
    ]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
    await press(`checks-of-${HALDI_ID}-tab`);
    expect(await screen.findByText("It has no checks yet.")).toBeOnTheScreen();
    expect(screen.queryByTestId(`checks-start-${HALDI_ID}`)).toBeNull();
  });

  it("lets a manager drop a check that is not a must, and a Super Admin any", async () => {
    const view = await renderWithApi(page, readinessApi(dayMe("PM")).fetch);
    await press(`check-${SOUND.id}-open`);
    expect(screen.queryByTestId(`check-${SOUND.id}-remove`)).toBeNull();
    await press(`check-${FLOWERS.id}-open`);
    expect(await screen.findByTestId(`check-${FLOWERS.id}-remove`)).toBeOnTheScreen();
    expect(screen.getByTestId(`check-${FLOWERS.id}-leave-out`)).toBeOnTheScreen();
    await view.unmount();
    await renderWithApi(page, readinessApi(dayMe("SA")).fetch);
    await press(`check-${SOUND.id}-open`);
    expect(await screen.findByTestId(`check-${SOUND.id}-remove`)).toBeOnTheScreen();
  });

  it("is nothing for finance, or while the wedding day is switched off", async () => {
    const view = await renderWithApi(page, readinessApi(dayMe("FA")).fetch);
    expect(await screen.findByText("The checks aren’t part of your role")).toBeOnTheScreen();
    await view.unmount();
    const off = { ...dayMe("SA"), features: ["weddings"] };
    await renderWithApi(page, readinessApi(off).fetch);
    expect(await screen.findByText("The checks aren’t part of your role")).toBeOnTheScreen();
  });
});

describe("going live without one of them (AC-13.2, D-402)", () => {
  it("is asked for with a reason, a cover and a time", async () => {
    const api = readinessApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await press(`check-${PERMIT.id}-open`);
    await press(`check-${PERMIT.id}-ask`);
    await type("exception-reason", "The officer can’t come");
    await press("exception-ask");
    expect(await screen.findByText("Say what covers for it meanwhile")).toBeOnTheScreen();
    await type("exception-cover", "A fire marshal");
    await press("exception-ask");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: `${READINESS}/checks/${PERMIT.id}/exception`,
      body: {
        reason: "The officer can’t come",
        cover: "A fire marshal",
        until: "2027-02-13T16:00:00.000Z",
        version: 3,
      },
    });
  });

  it("is asked for from the page itself, for one of the checks that stop it", async () => {
    const api = readinessApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await press("exception-ask-open");
    await type("exception-reason", "The van broke down");
    await type("exception-cover", "The hotel’s own desk");
    await press("exception-ask");
    expect(await screen.findByText("Choose the check")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await press("exception-check");
    await fireEvent.press(await screen.findByRole("radio", { name: "Sound check" }));
    await press("exception-ask");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: `${READINESS}/checks/${SOUND.id}/exception`,
      body: { reason: "The van broke down", cover: "The hotel’s own desk" },
    });
  });

  it("is a Super Admin's to answer, over everything else on the page", async () => {
    const api = readinessApi(dayMe("SA"), withAsked);
    await renderWithApi(page, api.fetch);
    const card = within(await screen.findByTestId(`exception-${ASKED.id}`));
    expect(card.getByText("Priya Manager asks for an exception")).toBeOnTheScreen();
    expect(card.getByText("Six extinguishers and a fire marshal")).toBeOnTheScreen();
    await press(`exception-${ASKED.id}-answer`);
    await press("exception-refuse");
    expect(await screen.findByText("Say why")).toBeOnTheScreen();
    await type("exception-answer", "The marshal is enough");
    await press("exception-allow");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PUT",
      path: `${READINESS}/checks/${ASKED.id}/exception/answer`,
      body: {
        isAllowed: true,
        answer: "The marshal is enough",
        until: "2027-02-13T16:00:00.000Z",
        version: 3,
      },
    });
  });

  it("is taken back by whoever works on the checks, who can't answer it", async () => {
    const api = readinessApi(dayMe("PM"), withAsked);
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Waiting for a Super Admin’s answer")).toBeOnTheScreen();
    expect(screen.queryByTestId(`exception-${ASKED.id}`)).toBeNull();
    await press(`check-${ASKED.id}-open`);
    expect(screen.queryByTestId(`check-${ASKED.id}-answer`)).toBeNull();
    await press(`check-${ASKED.id}-take-back`);
    await waitFor(() => expect(written(api)[0]).toMatchObject({ method: "DELETE" }));
  });
});

describe("the page before and after", () => {
  it("leads to the functions while there are none", async () => {
    await renderWithApi(page, readinessApi(dayMe("PM"), readinessFixture({ functions: [] })).fetch);
    expect(await screen.findByText("No functions yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Open functions"));
    expect(mockPush).toHaveBeenCalled();
  });

  it("changes nothing once the wedding is closed", async () => {
    const closed = <WeddingReadinessPage wedding={weddingFixture({ status: "closed" })} />;
    await renderWithApi(closed, readinessApi(dayMe("PM")).fetch);
    expect(await screen.findByTestId(`check-${SOUND.id}-tick`)).toBeDisabled();
    expect(screen.queryByTestId(`checks-add-${SANGEET_ID}`)).toBeNull();
  });

  it("offers to try again when it can't be read", async () => {
    const down = { [READINESS]: () => failure("internal", 500) };
    await renderWithApi(page, readinessApi(dayMe("PM"), undefined, down).fetch);
    expect(await screen.findByText("Checks before the functions")).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-readiness")).toBeNull();
  });

  it("says who did a check that is done", async () => {
    const done = readinessFixture({ functions: [sangeet([HEADCOUNT])] });
    await renderWithApi(page, readinessApi(dayMe("PM"), done).fetch);
    const words = "Done 5 February, 14:00 by Kabir Hospitality";
    expect(await screen.findByText(words)).toBeOnTheScreen();
  });
});
