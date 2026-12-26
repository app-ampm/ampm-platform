import { Text } from "react-native";

import type * as UiModule from "@ampm/ui";
import { pickFile } from "@ampm/ui";

import type { Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { renderPages } from "../../test/router";
import { GuestImportScreen } from "./guest-import-screen";
import {
  ADD,
  CHECK,
  checkFixture,
  fileFixture,
  IMPORTS,
  PICKED,
  WITH_QUESTIONS,
} from "./guest-import.test-utils";
import {
  failure,
  guestsApi,
  guestsMe,
  HALDI_ID,
  ok,
  TODAY,
  TWO_WEDDINGS,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "./guests.test-utils";

jest.mock("@ampm/ui", () => ({
  ...jest.requireActual("@ampm/ui"),
  pickFile: jest.fn(),
  CAN_PICK_FILES: true,
}));
const ui = jest.requireMock<typeof UiModule>("@ampm/ui");

const PAGES = {
  "guests/index": () => <Text>The guests</Text>,
  "guests/import": () => <GuestImportScreen />,
};
const RESULT = { guests: 161, households: 62, leftOut: 2 };

const api = (routes: Readonly<Record<string, Route>> = {}, me = guestsMe(["RG"])) =>
  guestsApi(me, {
    [IMPORTS]: () => ok(fileFixture()),
    [CHECK]: () => ok(checkFixture()),
    [ADD]: () => ok(RESULT),
    ...routes,
  });
const open = (of: WeddingsApi) =>
  renderPages(PAGES, { initialUrl: "/guests/import", fetchImpl: of.fetch });
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const choose = async (select: string, option: string) => {
  await press(select);
  await press(`${select}-option-${option}`);
};
const NEXT = "guest-import-next";
/** The button once the count it waits for is there. */
const next = async (words: string) => {
  const button = await screen.findByTestId(NEXT);
  await waitFor(() => expect(button).toHaveTextContent(words));
  await waitFor(() => expect(button).not.toBeBusy());
  await fireEvent.press(button);
};
const plansSent = (of: WeddingsApi) =>
  written(of).flatMap(({ path, body }) => (path === CHECK ? [body] : []));

beforeEach(() => {
  setToday(TODAY);
  jest.replaceProperty(ui, "CAN_PICK_FILES", true);
  jest.mocked(pickFile).mockReset().mockResolvedValue(PICKED);
});

describe("bringing in a family's file (TW-58, D-360)", () => {
  it("AC-35.2: reads it, asks whose guests they are, and adds them by the plan that was shown", async () => {
    const of = api();
    const app = await open(of);
    await press("guest-import-choose");
    expect(await screen.findByText("Match the columns")).toBeOnTheScreen();
    expect(screen.getByText(/Sethi family list.xlsx, 163 people/)).toBeOnTheScreen();
    expect(await screen.findByText("Mobiles for 151 of 163")).toBeOnTheScreen();

    await next("Next, add them");
    expect((await screen.findAllByText(/Choose whose guests they are/)).length).toBeGreaterThan(0);
    await choose("guest-import-side", "groom");
    await choose("guest-import-tier", "Family");
    await press(`guest-import-ask-${HALDI_ID}`);
    await next("Next, add them");

    const summary = within(await screen.findByTestId("guest-import-summary"));
    expect(summary.getByText("163 guests in 62 households")).toBeOnTheScreen();
    for (const fact of ["Groom’s side", "Family", "Haldi"]) {
      expect(summary.getByText(fact)).toBeOnTheScreen();
    }
    expect(written(of).map(({ path }) => path)).not.toContain(ADD);
    await press("guest-import-add");
    expect(await screen.findByText("161 guests are on the list")).toBeOnTheScreen();
    const last = written(of).at(-1);
    expect(last).toMatchObject({
      method: "POST",
      path: ADD,
      body: { side: "groom", tier: "Family", functionIds: [HALDI_ID] },
    });
    expect(plansSent(of).at(-1)).toEqual(last?.body);
    await press("guest-import-open-list");
    await waitFor(() => expect(app.getPathname()).toBe("/guests"));
  });

  it("asks where people without a household belong, before it goes on", async () => {
    const of = api({ [CHECK]: () => ok(checkFixture({ blankHouseholds: 44 })) });
    await open(of);
    await press("guest-import-choose");
    expect(await screen.findByText("44 people have no household written")).toBeOnTheScreen();
    await choose("guest-import-side", "bride");
    await next("Next, add them");
    expect((await screen.findAllByText(/Choose where they belong/)).length).toBeGreaterThan(0);
    await choose("guest-import-blanks", "above");
    await next("Next, add them");
    expect(await screen.findByTestId("guest-import-summary")).toBeOnTheScreen();
    expect(plansSent(of).at(-1)).toMatchObject({ blankHousehold: "above" });
  });

  it("asks nothing of a file that says every household, or none", async () => {
    await open(api());
    await press("guest-import-choose");
    expect(await screen.findByText("62 households")).toBeOnTheScreen();
    expect(screen.queryByTestId("guest-import-blanks")).toBeNull();
  });

  it("AC-35.4: has nothing to choose for Aadhaar, and takes allergies only once somebody says so", async () => {
    const of = api();
    await open(of);
    await press("guest-import-choose");
    const aadhaar = within(await screen.findByTestId("guest-import-column-4"));
    expect(aadhaar.getByText("Hidden")).toBeOnTheScreen();
    expect(aadhaar.getByText("We never take Aadhaar. This column is left out.")).toBeOnTheScreen();
    expect(screen.queryByTestId("guest-import-choice-4")).toBeNull();

    const allergies = within(screen.getByTestId("guest-import-column-5"));
    expect(allergies.getByText(/Few people may read this/)).toBeOnTheScreen();
    await waitFor(() => expect(plansSent(of)).toHaveLength(1));
    const columnsOf = (plan: unknown) => (plan as { columns: { index: number }[] }).columns;
    expect(columnsOf(plansSent(of)[0]).map(({ index }) => index)).toEqual([0, 1, 2, 3]);
    await choose("guest-import-choice-5", "allergiesText");
    await waitFor(() => expect(plansSent(of)).toHaveLength(2));
    expect(columnsOf(plansSent(of)[1])).toContainEqual({ index: 5, field: "allergiesText" });
  });

  it("puts a cell right and adds a lookalike, each counted again, and goes on past the rest", async () => {
    const of = api({ [CHECK]: () => ok(WITH_QUESTIONS) });
    await open(of);
    await press("guest-import-choose");
    await choose("guest-import-side", "groom");
    await next("Next, fix problems");

    expect(await screen.findByText("Veg/NV/Jain of Ira Sethi")).toBeOnTheScreen();
    expect(
      screen.getByText("There is no name here. Write one. Left out until then."),
    ).toBeOnTheScreen();
    const food = screen.getByTestId("guest-import-problem-9-3");
    await fireEvent(food, "blur");
    const before = plansSent(of).length;
    await fireEvent.changeText(food, " Veg ");
    await fireEvent(food, "blur");
    await waitFor(() => expect(plansSent(of)).toHaveLength(before + 1));
    expect(plansSent(of).at(-1)).toMatchObject({ fixes: [{ line: 9, column: 3, text: "Veg" }] });

    expect(
      screen.getByText("Same mobile as Meera Rao, Rao, on the list already"),
    ).toBeOnTheScreen();
    await press("guest-import-lookalike-20");
    await waitFor(() => expect(plansSent(of).at(-1)).toMatchObject({ addAnyway: [20] }));
    await press("guest-import-all-lookalikes");
    await waitFor(() => expect(plansSent(of).at(-1)).toMatchObject({ addAnyway: [] }));
    await next("Next, add them");
    expect(await screen.findByText("161 guests in 62 households")).toBeOnTheScreen();
    expect(screen.getByText("2 people")).toBeOnTheScreen();
  });

  it("says when a column of names is missing, and checks nothing without one", async () => {
    const of = api();
    await open(of);
    await press("guest-import-choose");
    await waitFor(() => expect(plansSent(of)).toHaveLength(1));
    await choose("guest-import-choice-0", "leave_out");
    expect(await screen.findByTestId("guest-import-no-names")).toBeOnTheScreen();
    expect(screen.queryByTestId("guest-import-look")).toBeNull();
    expect(plansSent(of)).toHaveLength(1);
  });

  it("reads another sheet of the same file", async () => {
    const sheets = [
      { index: 0, name: "Groom side" },
      { index: 2, name: "Friends" },
    ];
    const asked: string[] = [];
    const of = api({ [IMPORTS]: () => ok(fileFixture({ sheets })) });
    const fetch: WeddingsApi["fetch"] = (input, init) => {
      asked.push(String(input));
      return of.fetch(input, init);
    };
    await open({ ...of, fetch });
    await press("guest-import-choose");
    await choose("guest-import-sheet", "2");
    await waitFor(() =>
      expect(asked.some((url) => url.endsWith("guest-imports?sheet=2"))).toBe(true),
    );
    expect(pickFile).toHaveBeenCalledTimes(1);
  });
});

describe("when it does not go through", () => {
  it("says why a file cannot be read, and takes another", async () => {
    const refused = failure("validation_failed", 400, "We cannot read this file.");
    const answers = [refused, ok(fileFixture())];
    await open(api({ [IMPORTS]: () => answers.shift() ?? ok(fileFixture()) }));
    await press("guest-import-choose");
    expect(await screen.findByText("We cannot read this file.")).toBeOnTheScreen();
    await press("guest-import-choose");
    expect(await screen.findByText("Match the columns")).toBeOnTheScreen();
  });

  it("asks for the file again once it is gone", async () => {
    const gone = () => failure("conflict", 409, "This file was read more than a day ago.");
    await open(api({ [CHECK]: gone }));
    await press("guest-import-choose");
    expect(await screen.findByText("Choose the file again")).toBeOnTheScreen();
    expect(screen.queryByTestId(NEXT)).toBeNull();
    await fireEvent.press(screen.getByText("Choose it again"));
    expect(await screen.findByText("Choose the family’s list")).toBeOnTheScreen();
  });

  it("stays on the last step with its reason when adding is refused", async () => {
    await open(api({ [ADD]: () => failure("conflict", 409, "This file was added already.") }));
    await press("guest-import-choose");
    await choose("guest-import-side", "groom");
    await next("Next, add them");
    await press("guest-import-add");
    expect(await screen.findByText("This file was added already.")).toBeOnTheScreen();
    expect(screen.getByTestId("guest-import-summary")).toBeOnTheScreen();
  });

  it("offers nothing to press when nobody would be added", async () => {
    const nobody = checkFixture({ guests: 0, households: 0, largest: null, leftOut: 163 });
    await open(api({ [CHECK]: () => ok(nobody) }));
    await press("guest-import-choose");
    await choose("guest-import-side", "bride");
    await next("Next, add them");
    expect(await screen.findByText("There is nobody to add")).toBeOnTheScreen();
    expect(screen.queryByTestId("guest-import-add")).toBeNull();
  });

  it("tells a phone app where files are added", async () => {
    jest.replaceProperty(ui, "CAN_PICK_FILES", false);
    await open(api());
    expect(await screen.findByTestId("guest-import-elsewhere")).toHaveTextContent(
      "To choose the file, open AMPM in a browser.",
    );
    expect(screen.queryByTestId("guest-import-choose")).toBeNull();
  });
});

describe("whose page it is", () => {
  it.each([
    ["Hospitality", guestsMe(["HL"]), "Not available for your role"],
    [
      "anybody while the list is off",
      guestsMe(["RG"], { features: ["weddings"] }),
      "The guest list isn’t open yet",
    ],
  ])("is closed to %s", async (_who, me, title) => {
    await open(api({}, me));
    expect(await screen.findByText(title)).toBeOnTheScreen();
    expect(screen.queryByTestId("guest-import-choose")).toBeNull();
  });

  it("asks which wedding where there are two, and says it over every step", async () => {
    await open(api(TWO_WEDDINGS));
    await screen.findByTestId("guests-wedding");
    await press("guest-import-choose");
    expect(await screen.findByText("Match the columns")).toBeOnTheScreen();
    expect(screen.queryByTestId("guests-wedding")).toBeNull();
    expect(WEDDING_ID).toBeTruthy();
  });
});
