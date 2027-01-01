import { Linking } from "react-native";

import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  dayMe,
  HALDI_ID,
  KABIR_ID,
  SANGEET_ID,
  THE_WEEK_BEFORE,
} from "../wedding-readiness/readiness.test-utils";
import { failure, renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import { RunOfShowPage } from "./run-of-show-page";
import {
  asSent,
  CARS,
  cueFixture,
  DINNER,
  DOORS,
  HALDI_SHEET,
  PHOTOS,
  RUN_OF_SHOW,
  runOfShowApi,
  runOfShowFixture,
  sheetOf,
  VERSION_3,
} from "./run-of-show.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const page = <RunOfShowPage wedding={weddingFixture()} />;
/** The Sangeet alone, so that the page opens on it. */
const ONLY_SANGEET = runOfShowFixture({ functions: [sheetOf()] });
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: string) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name: new RegExp(`^${name}`) }));
};

beforeEach(() => {
  setToday(THE_WEEK_BEFORE);
  mockPush.mockClear();
});

describe("the run of show for those who write it (TW-73, D-407, D-408)", () => {
  it("shows one function at a time, with what is new and what overlaps", async () => {
    await renderWithApi(page, runOfShowApi(dayMe("PM")).fetch);
    // The Haldi comes first, and has nothing on its sheet.
    expect(await screen.findByText(/Start with the programme/)).toBeOnTheScreen();
    expect(screen.queryByTestId("run-of-show-to-crew")).toBeNull();
    expect(screen.queryByTestId("run-of-show-print")).toBeNull();
    await press(`run-of-show-functions-${SANGEET_ID}`);
    const sheet = within(await screen.findByTestId("run-of-show-sheet"));
    for (const text of [
      "Sangeet, Lakeside Lawn",
      "Saturday 13 February, 19:30",
      "The crew has version 3, sent 5 February, 10:12.",
      "18:30",
      "Doors open",
      "Kabir Hospitality",
      "Lights at half",
      "Until 21:45",
      "00:15",
    ]) {
      expect(sheet.getByText(text)).toBeOnTheScreen();
    }
    expect(sheet.getByTestId("run-of-show-today")).toBeOnTheScreen();
    const news = within(screen.getByTestId("run-of-show-news"));
    expect(news.getByText("New in version 4")).toBeOnTheScreen();
    expect(news.getByText("Doors open now 18:30, was 18:45")).toBeOnTheScreen();
    const pair = within(screen.getByTestId(`overlap-${PHOTOS.id}`));
    expect(pair.getByText("21:30 to 21:45")).toBeOnTheScreen();
  });

  it("takes the programme, and adds a moment with who calls it", async () => {
    const api = runOfShowApi(dayMe("HL"));
    await renderWithApi(page, api.fetch);
    await press("cues-from-programme");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.path).toBe(`${RUN_OF_SHOW}/functions/${HALDI_ID}/from-programme`);
    await press("cue-add");
    await press("cue-save");
    expect(await screen.findByText("Say what happens")).toBeOnTheScreen();
    await type("cue-title", "Turmeric is ready");
    await type("cue-from", "09:30");
    await choose("cue-caller", "Kabir");
    await press("cue-save");
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api)[1]).toMatchObject({
      method: "POST",
      path: `${RUN_OF_SHOW}/cues`,
      body: {
        functionId: HALDI_ID,
        title: "Turmeric is ready",
        startsAt: "2027-02-12T04:00:00.000Z",
        endsAt: null,
        caller: { userId: KABIR_ID },
        vendorOptionId: null,
      },
    });
    expect(await screen.findByText("Added to the Haldi")).toBeOnTheScreen();
  });

  it("changes a moment by what was changed, from its row or from what it overlaps with", async () => {
    const api = runOfShowApi(dayMe("PM"), ONLY_SANGEET);
    await renderWithApi(page, api.fetch);
    await press(`cue-${DINNER.id}-open`);
    await press(`cue-${DINNER.id}-change`);
    await type("cue-until", "21:30");
    await press("cue-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PATCH",
      path: `${RUN_OF_SHOW}/cues/${DINNER.id}`,
      body: { endsAt: "2027-02-13T16:00:00.000Z" },
    });
    await press(`overlap-${PHOTOS.id}-look`);
    expect(await screen.findByDisplayValue("The couple’s photos")).toBeOnTheScreen();
  });

  it("moves the times from one moment on, and takes one off", async () => {
    const api = runOfShowApi(dayMe("PM"), ONLY_SANGEET);
    await renderWithApi(page, api.fetch);
    await press("cues-shift");
    await choose("shift-from", "From 21:00");
    await fireEvent.press(await screen.findByRole("tab", { name: "Earlier" }));
    await press("shift-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: `${RUN_OF_SHOW}/functions/${SANGEET_ID}/shift`,
      body: { minutes: -15, fromCueId: DINNER.id },
    });
    await press(`cue-${CARS.id}-open`);
    await press(`cue-${CARS.id}-remove`);
    const asked = within(await screen.findByTestId("cue-remove"));
    await fireEvent.press(asked.getByRole("button", { name: "Take it off" }));
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api)[1]).toMatchObject({
      method: "DELETE",
      path: `${RUN_OF_SHOW}/cues/${CARS.id}`,
    });
  });

  it("asks once more before it goes to the crew, and says so when it is refused", async () => {
    const said = "The crew has this already, as version 4";
    const versions = `${RUN_OF_SHOW}/functions/${SANGEET_ID}/versions`;
    const api = runOfShowApi(dayMe("PM"), ONLY_SANGEET, {
      [versions]: () => failure("conflict", 409, said),
    });
    await renderWithApi(page, api.fetch);
    await press("run-of-show-to-crew");
    expect(await screen.findByText("Send version 4 to the crew?")).toBeOnTheScreen();
    expect(screen.getByText(/^Three things are new since version 3/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Send it" }));
    await waitFor(() => expect(written(api).map(({ path }) => path)).toEqual([versions]));
    expect(await screen.findByText(said)).toBeOnTheScreen();
  });

  it("moves the moments along with a function that changed its day", async () => {
    const { function: fn } = sheetOf();
    const moved = sheetOf({ function: { ...fn, functionDate: "2027-02-14" } });
    const api = runOfShowApi(dayMe("PM"), runOfShowFixture({ functions: [moved] }));
    await renderWithApi(page, api.fetch);
    expect(
      await screen.findByText(
        "They are on Saturday 13 February, and the Sangeet is on Sunday 14 February now.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Move them to 14 February" }));
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({ body: { minutes: 24 * 60 } });
  });

  it("is opened on paper by a link of its own", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue();
    const path = `${RUN_OF_SHOW}/functions/${SANGEET_ID}/link`;
    const link = { url: "/v1/files/t", expiresAt: "2027-02-06T06:45:00.000Z" };
    const api = runOfShowApi(dayMe("PM"), ONLY_SANGEET, { [path]: () => ok(link) });
    await renderWithApi(page, api.fetch);
    await press("run-of-show-print");
    await waitFor(() => expect(openURL).toHaveBeenCalledTimes(1));
  });
});

it("keeps gold for what still waits for them, not for what they called already", async () => {
  const caller = { userId: dayMe("PM").principal.userId, name: "You" };
  const cues = [
    { ...DOORS, caller, status: "done" as const },
    { ...DINNER, caller },
  ];
  const data = runOfShowFixture({ functions: [sheetOf({ cues })] });
  await renderWithApi(page, runOfShowApi(dayMe("PM"), data).fetch);
  const called = await screen.findByText("You called it");
  expect(called.props.className).not.toContain("text-accent");
  expect(screen.getByText("You call it").props.className).toContain("text-accent");
});

describe("the run of show for the rest of the crew", () => {
  it("is the version they were sent, with what they call, and nothing to change", async () => {
    const theirs = asSent(DOORS, { caller: { userId: dayMe("CD").principal.userId, name: "You" } });
    const sent = { ...VERSION_3, cues: [theirs, asSent(DINNER)] };
    const data = runOfShowFixture({
      functions: [sheetOf({ cues: null, sent })],
      people: [],
      vendors: [],
    });
    await renderWithApi(page, runOfShowApi(dayMe("CD"), data).fetch);
    expect(
      await screen.findByText("Version 3, sent 5 February, 10:12 by Priya Manager."),
    ).toBeOnTheScreen();
    const own = within(screen.getByTestId(`cue-${DOORS.id}`));
    expect(own.getByText("You call it")).toBeOnTheScreen();
    expect(within(screen.getByTestId(`cue-${DINNER.id}`)).queryByText("You call it")).toBeNull();
    for (const testID of ["cue-add", "run-of-show-to-crew", "run-of-show-news", "cues-shift"]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
    expect(screen.queryByTestId(`cue-${DOORS.id}-open`)).toBeNull();
    expect(screen.getByTestId("run-of-show-print")).toBeOnTheScreen();
  });

  it("says that nothing is sent yet", async () => {
    const data = runOfShowFixture({ functions: [{ ...HALDI_SHEET, cues: null }] });
    await renderWithApi(page, runOfShowApi(dayMe("RG"), data).fetch);
    expect(
      await screen.findByText("Nothing is sent yet. It shows here once it is."),
    ).toBeOnTheScreen();
  });

  it("lets a Vendor Coordinator change a vendor's moment, and never give up its vendor", async () => {
    const data = runOfShowFixture({ functions: [sheetOf({ cues: [CARS], sent: null })] });
    await renderWithApi(page, runOfShowApi(dayMe("VC"), data).fetch);
    await press(`cue-${CARS.id}-open`);
    expect(screen.queryByTestId(`cue-${CARS.id}-remove`)).toBeNull();
    await press(`cue-${CARS.id}-change`);
    expect(await screen.findByTestId("cue-sheet")).toBeOnTheScreen();
    expect(screen.queryByText("No vendor")).toBeNull();
    expect(screen.queryByTestId("cue-add")).toBeNull();
  });

  it("shows where each moment is once it has begun", async () => {
    const cues = [
      cueFixture({ status: "done" }),
      { ...DINNER, status: "in_progress" as const },
      { ...PHOTOS, status: "skipped" as const, skipReason: "Rain" },
    ];
    const data = runOfShowFixture({ functions: [sheetOf({ isLive: true, cues })] });
    await renderWithApi(page, runOfShowApi(dayMe("CD"), data).fetch);
    for (const text of ["Done", "On now", "Skipped"]) {
      expect(await screen.findByText(text)).toBeOnTheScreen();
    }
  });
});

it("is not part of Finance's role", async () => {
  await renderWithApi(page, runOfShowApi(dayMe("FA")).fetch);
  expect(await screen.findByText("The run of show isn’t part of your role")).toBeOnTheScreen();
});

it("leads to the functions where a wedding has none", async () => {
  const api = runOfShowApi(dayMe("PM"), runOfShowFixture({ functions: [] }));
  await renderWithApi(page, api.fetch);
  expect(await screen.findByText("No functions yet")).toBeOnTheScreen();
});
