import type { MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { screen, waitFor, within } from "../../test/render";
import {
  guestsApi,
  guestsMe,
  HALDI_ID,
  ok,
  renderWithApi,
  SANGEET_ID,
  TODAY,
  WEDDING,
  WEDDING_ID,
} from "../guests/guests.test-utils";
import { FunctionGiven } from "./function-given";
import { numbersFixture, PLATES } from "./given-numbers.fixtures";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const NUMBERS = `${WEDDING}/given-numbers`;
const FUNCTIONS = [
  numbersFixture({ id: HALDI_ID }),
  numbersFixture({ id: SANGEET_ID, name: "Sangeet", given: [], now: PLATES }),
];

const show = async (functionId: string, roles: MeResponse["roles"] = ["PM"], isOpen = true) => {
  const api = guestsApi(guestsMe(roles), { [NUMBERS]: () => ok({ functions: FUNCTIONS }) });
  const props = { projectId: WEDDING_ID, functionId, isOpen };
  await renderWithApi(<FunctionGiven {...props} />, api.fetch);
  return within(await screen.findByTestId("function-given"));
};

beforeEach(() => setToday(TODAY));

describe("what the hotel was told, on a menu's page and on a function's (AC-09.6)", () => {
  it("says what was given for that function, and what has changed since", async () => {
    const given = await show(HALDI_ID);
    for (const words of [
      "2 more now",
      "20 guests, 5 November, to The hotel, banquets",
      "2 more Jain",
    ]) {
      expect(given.getByText(words)).toBeOnTheScreen();
    }
    await waitFor(() => expect(given.getByTestId("give-numbers")).toBeOnTheScreen());
  });

  it("says so while nothing was given, and offers nothing once the wedding is over", async () => {
    const given = await show(SANGEET_ID, ["PM"], false);
    expect(given.getByText("Not given yet")).toBeOnTheScreen();
    expect(given.queryByTestId("give-numbers")).toBeNull();
  });
});
