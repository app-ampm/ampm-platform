import type { MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  failure,
  guestsApi,
  guestsMe,
  HALDI_ID,
  ok,
  renderWithApi,
  SANGEET_ID,
  TODAY,
  WEDDING,
  WEDDING_ID,
  written,
} from "../guests/guests.test-utils";
import { GivenNumbersPanel } from "./given-numbers-panel";
import { givenFixture, LAST_ID, NOBODY, numbersFixture, PLATES } from "./given-numbers.fixtures";

const mockDownload = jest.fn();
let mockSaves = true;
jest.mock("../admin/download-file", () => ({
  get CAN_SAVE_FILES() {
    return mockSaves;
  },
  downloadFile: (...file: unknown[]) => mockDownload(...file),
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const NUMBERS = `${WEDDING}/given-numbers`;
const HALDI = numbersFixture({ id: HALDI_ID });
const SANGEET = numbersFixture({ id: SANGEET_ID, name: "Sangeet", given: [], now: PLATES });
const BRUNCH = numbersFixture({ name: "Brunch", isOff: true, now: NOBODY });
const EVERY = [HALDI, SANGEET, BRUNCH];

const show = async (
  roles: MeResponse["roles"] = ["PM"],
  functions = EVERY,
  answer: () => Response = () => ok({ functions }),
) => {
  const api = guestsApi(guestsMe(roles), {
    [NUMBERS]: (init) => (init?.method === "POST" ? answer() : ok({ functions })),
    [`${NUMBERS}/file`]: () =>
      ok({ fileName: "ampm-2027-014-numbers.xlsx", workbook: btoa("excel"), rowCount: 2 }),
  });
  await renderWithApi(<GivenNumbersPanel projectId={WEDDING_ID} />, api.fetch);
  return api;
};
/** A function's whole block of the table, which holds its name's cell. */
const row = async (id: string) => {
  const name = await screen.findByTestId(`given-${id}`);
  const block = name.parent?.parent?.parent;
  if (!block) throw new Error(`No row for ${id}`);
  return within(block);
};

beforeEach(() => {
  setToday(TODAY);
  mockDownload.mockClear();
  mockSaves = true;
});

describe("the numbers for the hotel (AC-09.6)", () => {
  it("has what each function was given, and what has changed since", async () => {
    await show();
    const haldi = await row(HALDI_ID);
    for (const words of [
      "Haldi",
      "2 more now",
      "20",
      "5 November, to The hotel, banquets",
      "2 more Jain",
    ]) {
      expect(haldi.getByText(words)).toBeOnTheScreen();
    }
    expect((await row(SANGEET_ID)).getByText("Not given yet")).toBeOnTheScreen();
    expect((await row(BRUNCH.id)).getByText("Called off")).toBeOnTheScreen();
  });

  it("gives new ones: those who come by now, changed to what was agreed", async () => {
    const api = await show();
    await fireEvent.press((await row(HALDI_ID)).getByTestId("give-numbers"));
    expect(await screen.findByTestId("give-total")).toHaveTextContent("22 guests");
    await fireEvent.changeText(screen.getByTestId("give-veg"), "20");
    expect(screen.getByTestId("give-total")).toHaveTextContent("28 guests");
    await fireEvent.press(screen.getByTestId("give-submit"));
    expect(await screen.findByText("28 guests given for Haldi")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        path: NUMBERS,
        body: {
          functionId: HALDI_ID,
          givenTo: "The hotel, banquets",
          diets: [
            { diet: "veg", guests: 20 },
            { diet: "non_veg", guests: 6 },
            { diet: "jain", guests: 2 },
          ],
          children: 5,
          infants: 0,
          after: LAST_ID,
        },
      }),
    ]);
  });

  it("holds numbers that don’t add up, and says why the server refused others", async () => {
    const refused = "Newer numbers were given for this function. Look at those first.";
    const api = await show(["PM"], EVERY, () => failure("conflict", 409, refused));
    await fireEvent.press((await row(HALDI_ID)).getByTestId("give-numbers"));
    await fireEvent.changeText(await screen.findByTestId("give-children"), "40");
    await fireEvent.press(screen.getByTestId("give-submit"));
    expect(await screen.findByText("More than the guests in all")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await fireEvent.changeText(screen.getByTestId("give-children"), "4");
    await fireEvent.press(screen.getByTestId("give-submit"));
    expect(await screen.findByText(refused)).toBeOnTheScreen();
    expect(screen.getByTestId("give-sheet")).toBeOnTheScreen();
  });

  it("writes down that the hotel knows of a function that is off, and asks no number for it", async () => {
    const api = await show();
    await fireEvent.press((await row(BRUNCH.id)).getByTestId("give-numbers"));
    expect(await screen.findByTestId("give-to")).toBeOnTheScreen();
    expect(screen.queryByTestId("give-veg")).toBeNull();
    await fireEvent.press(screen.getByTestId("give-submit"));
    await waitFor(() => expect(written(api)).toHaveLength(1));
    expect(written(api)[0]?.body).toMatchObject({ diets: [], children: 0, infants: 0 });
  });

  it("has nothing left to tell once they know", async () => {
    const given = [givenFixture({ plates: NOBODY }), givenFixture()];
    await show(["PM"], [{ ...BRUNCH, given }]);
    const brunch = await row(BRUNCH.id);
    expect(brunch.getByText("They know.")).toBeOnTheScreen();
    expect(brunch.queryByTestId("give-numbers")).toBeNull();
  });
});

describe("the file", () => {
  it("is taken once any numbers were given", async () => {
    await show();
    await fireEvent.press(await screen.findByTestId("given-file"));
    expect(await screen.findByText("Downloaded. Send it to the hotel.")).toBeOnTheScreen();
    const [name] = mockDownload.mock.calls[0] ?? [];
    expect(name).toBe("ampm-2027-014-numbers.xlsx");
  });

  it("isn’t offered before that, nor on a phone, which says where to take it", async () => {
    await show(["PM"], [SANGEET]);
    await row(SANGEET_ID);
    expect(screen.queryByTestId("given-file")).toBeNull();
  });

  it("is taken in a browser: a phone says so", async () => {
    mockSaves = false;
    await show();
    await row(HALDI_ID);
    expect(screen.queryByTestId("given-file")).toBeNull();
    expect(screen.getByText(/To download the file, open AMPM in a browser\./)).toBeOnTheScreen();
  });
});

describe("for each role", () => {
  it("is read by Hospitality and the RSVP team, who give none", async () => {
    await show(["HL"]);
    expect((await row(HALDI_ID)).queryByTestId("give-numbers")).toBeNull();
    expect(screen.getByTestId("given-file")).toBeOnTheScreen();
  });

  it("isn’t asked for by whoever may not read headcounts", async () => {
    const api = await show(["CD"]);
    await waitFor(() => expect(api.sent.length).toBeGreaterThan(0));
    expect(screen.queryByTestId("given-numbers")).toBeNull();
    expect(api.sent.map(({ path }) => path)).not.toContain(NUMBERS);
  });
});
