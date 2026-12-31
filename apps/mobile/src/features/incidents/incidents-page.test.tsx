import { Linking } from "react-native";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { failure, renderWithApi, weddingFixture, written } from "../weddings/weddings.test-utils";
import { IncidentsPage } from "./incidents-page";
import {
  EVA,
  FAINT,
  incidentFixture,
  INCIDENTS,
  incidentsApi,
  incidentsFixture,
  KABIR,
  NOW,
  SANGEET,
  VAN,
  WATER,
} from "./incidents.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));

const page = <IncidentsPage wedding={weddingFixture()} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const choose = async (testID: string, name: string) => {
  await press(testID);
  await fireEvent.press(await screen.findByRole("radio", { name: new RegExp(`^${name}`) }));
};

beforeEach(() => setToday(NOW));

describe("what goes wrong at a wedding (TW-75, D-411)", () => {
  it("has the worst one chosen with who has it, all that is open, and what was fixed", async () => {
    await renderWithApi(page, incidentsApi(dayMe("PM")).fetch);
    expect(
      await screen.findByText(/two open incidents\. Nobody has one of them yet$/),
    ).toBeOnTheScreen();
    const first = within(screen.getByTestId(`incident-${WATER.id}`));
    expect(
      first.getByText("Kabir Hospitality reported it at 17:30. High, can’t wait."),
    ).toBeOnTheScreen();
    expect(first.getByLabelText("With, Mr Solanki, hotel engineering")).toBeOnTheScreen();
    expect(first.getByLabelText("Look again, 17:45")).toBeOnTheScreen();
    expect(
      first.getByLabelText("3. 17:30. Kabir Hospitality: Power is off at the stage"),
    ).toBeOnTheScreen();
    const open = within(screen.getByTestId("incidents-open"));
    expect(open.getAllByText("12 minutes").length).toBeGreaterThan(0);
    expect(open.getByText("Nobody has it yet")).toBeOnTheScreen();
    const fixed = within(screen.getByTestId("incidents-fixed"));
    expect(fixed.getByText("High. Haldi. Fixed in 9 min")).toBeOnTheScreen();
    await press(`incident-row-${VAN.id}`);
    expect(await screen.findByTestId(`incident-${VAN.id}`)).toBeOnTheScreen();
    expect(screen.getByTestId(`incident-row-${WATER.id}`)).toBeOnTheScreen();
  });

  it("rings whoever has it, and a Super Admin for one that can't wait", async () => {
    const ring = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await renderWithApi(page, incidentsApi(dayMe("PM")).fetch);
    expect(await screen.findByText("Call Mr Solanki")).toBeOnTheScreen();
    await press("incident-call");
    expect(ring).toHaveBeenLastCalledWith("tel:+911234567890");
    await press("incident-call-senior");
    expect(ring).toHaveBeenLastCalledWith(`tel:${EVA.phone}`);
    await press(`incident-row-${VAN.id}`);
    await screen.findByTestId("incident-give-first");
    expect(screen.queryByTestId("incident-call-senior")).toBeNull();
  });

  it("is reported in a few presses, at the function that is on, named by its first sentence", async () => {
    const api = incidentsApi(dayMe("CD"));
    await renderWithApi(page, api.fetch);
    await press("incident-report");
    await press("incident-report-save");
    expect(await screen.findByText("Choose what it is about")).toBeOnTheScreen();
    expect(screen.getByText("Say what happened")).toBeOnTheScreen();
    await press("incident-about-venue");
    await press("incident-bad-critical");
    expect(await screen.findByText(/^For danger to people/)).toBeOnTheScreen();
    await type("incident-text", "Stage lights flicker. The power strip is warm.");
    await press("incident-report-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: INCIDENTS,
      body: {
        functionId: SANGEET.id,
        category: "venue",
        severity: "critical",
        title: "Stage lights flicker",
        description: "The power strip is warm.",
        holder: null,
      },
    });
    expect(
      await screen.findByText("Reported. Whoever runs the wedding has been told"),
    ).toBeOnTheScreen();
  });

  it("is given to somebody who isn't AMPM's by name and number, with when to look again", async () => {
    const api = incidentsApi(dayMe("HL"));
    await renderWithApi(page, api.fetch);
    await press(`incident-row-${VAN.id}`);
    await press("incident-give-first");
    await press("incident-give-save");
    expect((await screen.findAllByText("Choose who sees to it")).length).toBeGreaterThan(0);
    await choose("incident-who", "Somebody else");
    await type("incident-who-name", "The car company");
    await type("incident-who-phone", "ask Zoya");
    await press("incident-give-save");
    expect(
      (await screen.findAllByText("Enter a number, such as +91 98123 45678")).length,
    ).toBeGreaterThan(0);
    await type("incident-who-phone", "+91 12345 67899");
    await choose("incident-next", "In 10 minutes");
    await press("incident-give-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PUT",
      path: `${INCIDENTS}/${VAN.id}/holder`,
      body: {
        holder: { name: "The car company", phone: "+91 12345 67899" },
        nextCheckAt: "2027-02-13T12:22:00.000Z",
        version: 1,
      },
    });
  });

  it("isn't fixed without words when it is a critical one (AC-14.3)", async () => {
    const critical = incidentFixture({ severity: "critical", status: "escalated" });
    const api = incidentsApi(dayMe("PM"), incidentsFixture({ incidents: [critical] }));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText(/one open incident\. Somebody sees to it$/)).toBeOnTheScreen();
    expect(screen.queryByTestId("incident-up")).toBeNull();
    await press("incident-fixed");
    await press("incident-words-save");
    expect(await screen.findByText(/^Write what fixed it. A critical one/)).toBeOnTheScreen();
    await type("incident-words", "The cable is changed");
    await press("incident-words-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: `${INCIDENTS}/${critical.id}/status`,
      body: { status: "resolved", text: "The cable is changed", version: 3 },
    });
  });

  it("lets whoever has it say so and when they look again, and leaves the rest to who runs it", async () => {
    const holder = { userId: KABIR.id, name: KABIR.name, phone: null };
    const mine = incidentFixture({ holder });
    const me = dayMe("CD");
    const theirs = { ...me, principal: { ...me.principal, userId: KABIR.id } };
    const api = incidentsApi(theirs, incidentsFixture({ incidents: [mine] }));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("I’m on it")).toBeOnTheScreen();
    for (const testID of ["incident-said", "incident-call"]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
    await press("incident-on-it");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toEqual({ status: "in_progress", text: null, version: 3 });
    await press("incident-give");
    expect(await screen.findByText("When do you look again?")).toBeOnTheScreen();
    expect(screen.queryByTestId("incident-who")).toBeNull();
    await choose("incident-next", "No time set");
    await press("incident-give-save");
    await waitFor(() => expect(written(api)).toHaveLength(2));
    expect(written(api)[1]).toMatchObject({ method: "PATCH", body: { nextCheckAt: null } });
  });

  it("is only read and written about by whoever neither runs the wedding nor has it", async () => {
    const api = incidentsApi(dayMe("VC"));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId("incident-report")).toBeOnTheScreen();
    for (const testID of ["incident-fixed", "incident-give", "incident-up", "incident-on-it"]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
    expect(screen.queryByTestId("incident-family")).toBeNull();
    await press("incident-note-send");
    expect(await screen.findByText("Write something first")).toBeOnTheScreen();
    await type("incident-note", "The hotel is here");
    await press("incident-note-send");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: `${INCIDENTS}/${WATER.id}/notes`,
      body: { text: "The hotel is here" },
    });
  });

  it("is shown to the family by whoever runs the wedding, and sends only what changed (AC-14.4)", async () => {
    const api = incidentsApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId("incident-family")).not.toBeChecked();
    await press("incident-family");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      method: "PATCH",
      path: `${INCIDENTS}/${WATER.id}`,
      body: { isShownToFamily: true },
    });
    expect(Object.keys(written(api)[0]?.body ?? {})).toEqual(["isShownToFamily"]);
  });

  it("is closed once it is fixed, or back with why, in the same sheet (D-398)", async () => {
    const api = incidentsApi(dayMe("PM"));
    await renderWithApi(page, api.fetch);
    await screen.findByTestId("incidents-fixed");
    await fireEvent.press(screen.getByTestId(`fixed-row-${FAINT.id}`));
    const sheet = within(await screen.findByTestId("incident-fixed-sheet"));
    expect(sheet.getByText("Priya Manager: Water and shade")).toBeOnTheScreen();
    expect(sheet.getByTestId("incident-close")).toBeOnTheScreen();
    await press("incident-back");
    await type("incident-back-words", "They are faint again");
    await press("incident-back-save");
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]).toMatchObject({
      path: `${INCIDENTS}/${FAINT.id}/status`,
      body: { status: "open", text: "They are faint again", version: 2 },
    });
  });

  it("invites whoever is on the wedding to report the first one", async () => {
    const api = incidentsApi(dayMe("VC"), incidentsFixture({ incidents: [] }));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText("Nothing has gone wrong")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Report an incident"));
    expect(await screen.findByText("What’s gone wrong?")).toBeOnTheScreen();
  });

  it("says that it isn't theirs, and that it can't be read just now", async () => {
    await renderWithApi(page, incidentsApi(dayMe("FA")).fetch);
    expect(await screen.findByText("Incidents aren’t part of your role")).toBeOnTheScreen();
    const down = { [INCIDENTS]: () => failure("internal", 500) };
    await renderWithApi(page, incidentsApi(dayMe("PM"), incidentsFixture(), down).fetch);
    expect((await screen.findAllByText(/Try again/)).length).toBeGreaterThan(0);
  });
});
