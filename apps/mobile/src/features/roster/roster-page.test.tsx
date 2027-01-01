import { Linking } from "react-native";

import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { dayMe, THE_WEEK_BEFORE } from "../wedding-readiness/readiness.test-utils";
import { failure, renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import { RosterPage } from "./roster-page";
import {
  DESK,
  EVENING,
  HALDI,
  KABIR,
  MORNING,
  NISHA,
  ROSTER,
  rosterApi,
  rosterFixture,
  SANGEET,
} from "./roster.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 1, fontScale: 1 }),
}));

const page = <RosterPage wedding={weddingFixture()} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const showAt = (id: string) => press(`roster-functions-${id}`);
const choose = async (testID: string, name: string) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name: new RegExp(`^${name}`) }));
};

beforeEach(() => {
  mockWindow.width = 1440;
  setToday(THE_WEEK_BEFORE);
});

describe("the roster for those who write it (TW-72, D-409, D-410)", () => {
  it.each([1440, 390])("has who is at each function and what is new, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, rosterApi(dayMe("PM")).fetch);
    expect(await screen.findByText(/, .*2027\. Two people over one day$/)).toBeOnTheScreen();
    await showAt(SANGEET.id);
    expect(screen.getByLabelText("Priya Manager, the Sangeet, 16:00 to 01:00")).toBeOnTheScreen();
    const sangeet = within(screen.getByTestId("roster-table"));
    expect(sangeet.getByText("Function lead")).toBeOnTheScreen();
    expect(sangeet.getByText("Saturday 13 February, 19:30. Lakeside Lawn")).toBeOnTheScreen();
    await showAt("none");
    const desk = within(screen.getByTestId(`shift-${DESK.id}`));
    expect(desk.getByText(/Sat 13 Feb. Not sent yet/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Kabir Hospitality, .*09:00 to 17:00/)).toBeOnTheScreen();
    expect(screen.getByTestId("roster-to-everyone")).toBeOnTheScreen();
  });

  it.each([1440, 390])("marks both shifts of somebody in two places, at %i wide", async (width) => {
    mockWindow.width = width;
    const early = { ...EVENING, startsAt: "2027-02-13T07:30:00.000Z" };
    const roster = rosterFixture({ shifts: [MORNING, early] });
    await renderWithApi(page, rosterApi(dayMe("PM"), roster).fetch);
    const card = within(await screen.findByTestId("roster-warning"));
    expect(card.getByText("Priya is in two places")).toBeOnTheScreen();
    for (const { id } of [HALDI, SANGEET]) {
      await showAt(id);
      expect(screen.getByLabelText(/^Priya Manager, .*Two places at once$/)).toBeOnTheScreen();
    }
  });

  it("gives a shift of a long day to somebody who is free, with one press", async () => {
    const api = rosterApi(dayMe("HL"));
    await renderWithApi(page, api.fetch);
    const band = within(await screen.findByTestId("roster-warning"));
    expect(band.getByText("Priya works 18 hours")).toBeOnTheScreen();
    await fireEvent.press(band.getByText("Give the Haldi to Nisha"));
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PATCH",
      path: `${ROSTER}/shifts/${MORNING.id}`,
      body: { userId: NISHA.id },
    });
    expect(await screen.findByText("Nisha Pillai has the Haldi now")).toBeOnTheScreen();
  });

  it("puts somebody on a shift from where they are off, and says what is wrong with it as typed", async () => {
    const api = rosterApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await showAt(SANGEET.id);
    await press(`off-${KABIR.id}-${SANGEET.id}`);
    await press("roster-shift-save");
    expect((await screen.findAllByText("Enter a time, such as 16:00")).length).toBe(2);
    await type("shift-from", "16:00");
    await type("shift-until", "01:00");
    expect(await screen.findByText("Until the morning after.")).toBeOnTheScreen();
    // He is at the desk until five.
    expect(screen.getByTestId("shift-warning")).toHaveTextContent(/two places/);
    await choose("shift-role", "Cars");
    await press("roster-shift-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: `${ROSTER}/shifts`,
      body: {
        userId: KABIR.id,
        functionId: SANGEET.id,
        role: "transport",
        startsAt: EVENING.startsAt,
        endsAt: EVENING.endsAt,
      },
    });
  });

  it("brings the function's own day along when another is chosen", async () => {
    const api = rosterApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await press("roster-add");
    await choose("shift-who", "Nisha");
    await choose("shift-place", "Sangeet");
    await type("shift-from", "10:00");
    await type("shift-until", "12:00");
    await press("roster-shift-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({
      functionId: SANGEET.id,
      startsAt: "2027-02-13T04:30:00.000Z",
    });
  });

  it("asks in the same sheet before it takes somebody off", async () => {
    const api = rosterApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await showAt(SANGEET.id);
    await press(`shift-${EVENING.id}`);
    await press("roster-shift-off");
    expect(await screen.findByText("Take Priya Manager off the Sangeet?")).toBeOnTheScreen();
    await press("roster-shift-off-no");
    expect(await screen.findByTestId("shift-who")).toBeOnTheScreen();
    await press("roster-shift-off");
    await press("roster-shift-off-yes");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PUT",
      path: `${ROSTER}/shifts/${EVENING.id}/status`,
      body: { status: "cancelled", version: 2 },
    });
  });

  it("puts somebody back who is off and has not heard so", async () => {
    const off = { ...EVENING, status: "cancelled", isToTell: true } as const;
    const api = rosterApi(dayMe("PM"), rosterFixture({ shifts: [off, DESK] }));
    await renderWithApi(page, api.fetch);
    await showAt(SANGEET.id);
    const line = within(await screen.findByTestId(`shift-${off.id}`));
    expect(line.getByText(/Was 16:00 to 01:00/)).toBeOnTheScreen();
    await press(`shift-${off.id}`);
    await press("roster-shift-back");
    await waitFor(() => expect(written(api)[0]?.body).toEqual({ status: "planned", version: 2 }));
  });

  it("sends everyone their times once more is asked, and offers it only when something is new", async () => {
    const api = rosterApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await press("roster-to-everyone");
    expect(await screen.findByText(/^Kabir Hospitality hears/)).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("button", { name: "Send them" }));
    await waitFor(() => expect(written(api)[0]?.path).toBe(`${ROSTER}/sendings`));
    expect(await screen.findByText("Everyone has their times")).toBeOnTheScreen();
  });

  it("opens the paper", async () => {
    const opened = jest.spyOn(Linking, "openURL").mockResolvedValue();
    const link = { url: "https://files.test/roster.pdf", expiresAt: "2027-02-06T07:00:00.000Z" };
    const api = rosterApi(dayMe("PM"), undefined, { [`${ROSTER}/link`]: () => ok(link) });
    await renderWithApi(page, api.fetch);
    await press("roster-print");
    await waitFor(() => expect(opened).toHaveBeenCalledWith(link.url));
  });

  it("starts empty, and only shows itself once the wedding is over", async () => {
    const empty = rosterFixture({ shifts: [] });
    const first = await renderWithApi(page, rosterApi(dayMe("PM"), empty).fetch);
    expect(await screen.findByText("Nobody is on the roster yet")).toBeOnTheScreen();
    expect(screen.queryByTestId("roster-to-everyone")).toBeNull();
    await first.unmount();
    const over = <RosterPage wedding={weddingFixture({ status: "closed" })} />;
    await renderWithApi(over, rosterApi(dayMe("PM")).fetch);
    expect(await screen.findByTestId("roster-table")).toBeOnTheScreen();
    for (const gone of ["roster-add", "roster-to-everyone", "roster-give"]) {
      expect(screen.queryByTestId(gone)).toBeNull();
    }
    expect(screen.queryByTestId(`off-${KABIR.id}-${HALDI.id}`)).toBeNull();
  });
});

describe("the roster for everybody else on the wedding", () => {
  const own = (shifts: Parameters<typeof rosterFixture>[0]) =>
    rosterFixture({ people: [], ...shifts });

  it.each(["CD", "VC", "RG"] as const)("shows %s their own times and no others", async (role) => {
    await renderWithApi(page, rosterApi(dayMe(role), own({ shifts: [EVENING] })).fetch);
    const list = within(await screen.findByTestId("roster-own"));
    expect(list.getByText("Sangeet")).toBeOnTheScreen();
    expect(list.getByText("16:00 to 01:00")).toBeOnTheScreen();
    for (const theirs of ["roster-table", "roster-print", "roster-to-everyone", "roster-warning"]) {
      expect(screen.queryByTestId(theirs)).toBeNull();
    }
  });

  it("says when they have none yet, and is no page for Finance", async () => {
    const first = await renderWithApi(page, rosterApi(dayMe("CD"), own({ shifts: [] })).fetch);
    expect(await screen.findByText("You have no times here yet")).toBeOnTheScreen();
    await first.unmount();
    await renderWithApi(page, rosterApi(dayMe("FA")).fetch);
    expect(await screen.findByText("The roster isn’t part of your role")).toBeOnTheScreen();
  });

  it("says what went wrong, with a way to try again", async () => {
    const down = { [ROSTER]: () => failure("internal", 500) };
    await renderWithApi(page, rosterApi(dayMe("PM"), undefined, down).fetch);
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });
});
