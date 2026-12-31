import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsApi,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { FunctionScreen } from "./function-screen";
import {
  ARRIVE,
  BRUNCH,
  DANCE,
  functionRoutes,
  FUNCTIONS,
  HALDI,
  ON_IT,
  PHERAS,
  SANGEET,
} from "./wedding-functions.test-utils";

const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: mockBack,
    replace: mockReplace,
    canGoBack: () => true,
  }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const pageOf = (functionId: string) => (
  <FunctionScreen projectId={WEDDING_ID} functionId={functionId} />
);
const page = pageOf(SANGEET.id);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) => {
  const field = await screen.findByTestId(testID);
  await fireEvent.changeText(field, text);
  await fireEvent(field, "blur");
};
const hasNone = (...testIDs: readonly string[]) => {
  for (const testID of testIDs) expect(screen.queryByTestId(testID)).toBeNull();
};
const CHANGES = [
  "function-edit",
  "function-add",
  "function-standing",
  "function-programme-add",
  "function-look-change",
  "function-logistics-change",
  `line-${ARRIVE.id}-change`,
] as const;

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockReplace.mockClear();
  mockBack.mockClear();
});

describe("the page of a function (TW-35, D-314)", () => {
  it.each([1440, 390])("shows it with its programme and notes, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, weddingsApi(priyasMe(), functionRoutes()).fetch);
    expect(await screen.findByRole("header", { name: "Sangeet" })).toBeOnTheScreen();
    expect(
      screen.getByText(/\. Saturday 13 February, 19:30 to 01:00\. Planned$/),
    ).toBeOnTheScreen();
    const arrive = within(await screen.findByTestId(`line-${ARRIVE.id}`));
    expect(arrive.getByText("to 20:15")).toBeOnTheScreen();
    expect(arrive.getByText("The family sees this")).toBeOnTheScreen();
    const dance = within(screen.getByTestId(`line-${DANCE.id}`));
    expect(dance.getByText("Only the team sees this")).toBeOnTheScreen();
    const details = within(screen.getByTestId("function-details"));
    expect(details.getByText("236")).toBeOnTheScreen();
    expect(details.getByText("Past midnight")).toBeOnTheScreen();
    const venue = within(screen.getByTestId("function-venue"));
    expect(venue.getByRole("header", { name: "Darbar Hall" })).toBeOnTheScreen();
    expect(venue.getByText("Raj Niwas Palace. Holds 300")).toBeOnTheScreen();
    const notes = within(screen.getByTestId("function-team-notes"));
    expect(notes.getByText("The band loads in through the service gate.")).toBeOnTheScreen();
  });

  it("goes from one function to the next in place, so back still returns to the list", async () => {
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), functionRoutes()).fetch);
    const strip = within(await screen.findByTestId("function-strip"));
    expect(strip.getByRole("button", { name: "Sangeet" })).toBeSelected();
    expect(strip.queryByRole("button", { name: "Farewell brunch" })).toBeNull();
    await fireEvent.press(strip.getByRole("button", { name: "Haldi" }));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/functions/[functionId]",
      params: { projectId: WEDDING_ID, functionId: HALDI.id },
    });
  });

  it("reads the same for one that is not there and one that is not theirs", async () => {
    const gone = {
      ...functionRoutes(),
      [`${FUNCTIONS}/${SANGEET.id}`]: () => failure("not_found", 404),
    };
    await renderWithApi(page, weddingsApi(priyasMe(), gone).fetch);
    expect(await screen.findByText("This function isn’t here")).toBeOnTheScreen();
  });

  it("is only to read once it is cancelled, or once the wedding is finished", async () => {
    await renderWithApi(pageOf(BRUNCH.id), weddingsApi(priyasMe(), functionRoutes()).fetch);
    expect(await screen.findByText("Cancelled on 3 November 2026")).toBeOnTheScreen();
    // One more may still be added to the wedding.
    hasNone(...CHANGES.filter((testID) => testID !== "function-add"));
    await screen.unmount();
    const closed = {
      ...functionRoutes(),
      [`/projects-admin/weddings/${WEDDING_ID}`]: () => ok(weddingFixture({ status: "closed" })),
    };
    await renderWithApi(page, weddingsApi(weddingsMe(["SA"]), closed).fetch);
    await screen.findByTestId(`line-${ARRIVE.id}`);
    hasNone(...CHANGES);
  });
});

describe("where a function stands", () => {
  it("is confirmed by the wedding's Project Manager, after a question", async () => {
    const api = weddingsApi(priyasMe(), functionRoutes());
    await renderWithApi(pageOf(PHERAS.id), api.fetch);
    expect(await screen.findByText(/^Still to settle: its time and its venue\./)).toBeOnTheScreen();
    await press("function-confirm");
    const sheet = within(await screen.findByTestId("function-move"));
    expect(written(api)).toEqual([]);
    await fireEvent.press(sheet.getByRole("button", { name: "Confirm it" }));
    expect(await screen.findByText("Pheras is confirmed")).toBeOnTheScreen();
    expect(await screen.findByText("It’s confirmed")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "POST", path: `${FUNCTIONS}/${PHERAS.id}/confirm` },
    ]);
  });

  it("lets a Super Admin cancel it or take it off, and leaves confirming to the manager", async () => {
    const api = weddingsApi(weddingsMe(["SA"]), functionRoutes());
    await renderWithApi(page, api.fetch);
    expect(
      await screen.findByText("It is planned. The wedding’s Project Manager confirms it."),
    ).toBeOnTheScreen();
    hasNone("function-confirm");
    await press("function-cancel");
    const sheet = within(await screen.findByTestId("function-move"));
    await fireEvent.press(sheet.getByRole("button", { name: "Cancel the function" }));
    expect(await screen.findByText("Sangeet is cancelled")).toBeOnTheScreen();
    hasNone("function-edit", "function-standing");
    expect(written(api)).toMatchObject([
      { method: "POST", path: `${FUNCTIONS}/${SANGEET.id}/cancel` },
    ]);
  });

  it("closes the page of one taken off, and offers that only while it is planned", async () => {
    const api = weddingsApi(priyasMe(), functionRoutes());
    await renderWithApi(page, api.fetch);
    await press("function-remove");
    const sheet = within(await screen.findByTestId("function-move"));
    await fireEvent.press(sheet.getByRole("button", { name: "Take it off" }));
    expect(await screen.findByText("Sangeet is off this wedding")).toBeOnTheScreen();
    expect(mockBack).toHaveBeenCalledTimes(1);
    await screen.unmount();
    await renderWithApi(pageOf(HALDI.id), weddingsApi(priyasMe(), functionRoutes()).fetch);
    expect(await screen.findByText("It’s confirmed")).toBeOnTheScreen();
    hasNone("function-remove", "function-confirm");
    expect(screen.getByTestId("function-cancel")).toBeOnTheScreen();
  });
});

describe("who changes what of a function", () => {
  it("lets its editors change any of it, and sends only that", async () => {
    const api = weddingsApi(priyasMe(), functionRoutes());
    await renderWithApi(page, api.fetch);
    await press("function-edit");
    await type("function-ends", "midnight");
    await press("function-submit");
    expect(await screen.findByText("Enter a time, such as 19:30")).toBeOnTheScreen();
    await type("function-ends", "11.30 pm");
    await press("function-submit");
    expect(await screen.findByText("Sangeet is saved")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { method: "PATCH", path: `${FUNCTIONS}/${SANGEET.id}`, body: { endTime: "23:30" } },
    ]);
  });

  it("lets Creative change its theme and dress code alone", async () => {
    const api = weddingsApi(weddingsMe(["CD"], ON_IT), functionRoutes());
    await renderWithApi(page, api.fetch);
    await press("function-look-change");
    hasNone(...CHANGES.filter((testID) => testID !== "function-look-change"));
    expect(screen.queryByTestId("function-logistics")).toBeNull();
    await type("function-dress-code", "Festive, no black");
    await press("function-look-save");
    expect(await screen.findByText("Its look is saved")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { path: `${FUNCTIONS}/${SANGEET.id}/look`, body: { dressCode: "Festive, no black" } },
    ]);
  });

  it("lets Hospitality change its logistics alone, and write the programme for the team", async () => {
    const api = weddingsApi(weddingsMe(["HL"], ON_IT), functionRoutes());
    await renderWithApi(page, api.fetch);
    await press("function-logistics-change");
    hasNone("function-edit", "function-add", "function-standing", "function-look-change");
    await type("function-logistics", "Coaches wait on the ghat road.");
    await press("function-logistics-sheet-save");
    expect(await screen.findByText("The logistics are saved")).toBeOnTheScreen();
    await press("function-programme-add");
    hasNone("line-shared");
    expect(
      screen.getByText("Only the team sees this line, until the Project Manager shares it."),
    ).toBeOnTheScreen();
    await type("line-starts", "18:30");
    await type("line-title", "Doors open");
    await press("line-submit");
    expect(await screen.findByText("Doors open is on the programme")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        path: `${FUNCTIONS}/${SANGEET.id}/logistics`,
        body: { logisticsNotes: "Coaches wait on the ghat road." },
      }),
      expect.objectContaining({
        path: `${FUNCTIONS}/${SANGEET.id}/programme`,
        body: { startTime: "18:30", endTime: null, title: "Doors open", description: null },
      }),
    ]);
  });

  it("shows Sales the function without its programme, asking for none", async () => {
    const api = weddingsApi(weddingsMe(["SM"]), functionRoutes());
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId("function-details")).toBeOnTheScreen();
    hasNone("function-programme", ...CHANGES);
    expect(api.sent.some(({ path }) => path.endsWith("/programme"))).toBe(false);
  });
});

describe("the lines of a programme", () => {
  it("are changed, kept from the family, and taken off", async () => {
    const api = weddingsApi(priyasMe(), functionRoutes());
    await renderWithApi(page, api.fetch);
    await press(`line-${ARRIVE.id}-change`);
    await press("line-shared");
    await press("line-submit");
    expect(await screen.findByText("Guests arrive is saved")).toBeOnTheScreen();
    await press(`line-${DANCE.id}-change`);
    await press("line-remove");
    expect(await screen.findByText("The couple’s dance is off the programme")).toBeOnTheScreen();
    expect(screen.queryByTestId(`line-${DANCE.id}`)).toBeNull();
    const lines = `${FUNCTIONS}/${SANGEET.id}/programme`;
    expect(written(api)).toMatchObject([
      { method: "PATCH", path: `${lines}/${ARRIVE.id}`, body: { clientVisible: false } },
      { method: "DELETE", path: `${lines}/${DANCE.id}` },
    ]);
  });

  it("say what is missing before anything is sent", async () => {
    const api = weddingsApi(priyasMe(), functionRoutes([SANGEET], []));
    await renderWithApi(page, api.fetch);
    expect(
      await screen.findByText("Nothing on it yet. Add what happens, and when."),
    ).toBeOnTheScreen();
    await press("function-programme-add");
    await press("line-submit");
    expect(await screen.findByText("Enter when it starts")).toBeOnTheScreen();
    expect(screen.getByText("Say what happens")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
  });
});
