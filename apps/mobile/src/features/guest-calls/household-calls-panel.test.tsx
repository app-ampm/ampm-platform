import { formRound } from "@ampm/ui/testing";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onIt, sendingApi } from "../guest-messages/guest-messages.test-utils";
import { householdFixture, ok, renderWithApi, TODAY } from "../guests/guests.test-utils";
import { CALL_ROUTES, callFixture, KAPOOR_CALLS } from "./guest-calls.test-utils";
import { HouseholdCallsPanel } from "./household-calls-panel";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const open = async (role: "RG" | "PM" = "RG", routes = {}) => {
  const api = sendingApi(onIt(role), { ...CALL_ROUTES, ...routes });
  await renderWithApi(<HouseholdCallsPanel household={householdFixture()} />, api.fetch);
  return api;
};

beforeEach(() => setToday(TODAY));

describe("the calls to one home (TW-51, D-375)", () => {
  it("has each with what they said, the last first", async () => {
    const calls = [
      callFixture({ id: "018f0000-0000-7000-8000-0000001e0012", outcome: "wrong_number" }),
      callFixture({ note: "Rang twice" }),
    ];
    await open("RG", { [KAPOOR_CALLS]: () => ok({ items: calls }) });
    const panel = within(await screen.findByTestId("household-calls"));
    expect(await panel.findByText("Wrong number, Aman")).toBeOnTheScreen();
    expect(panel.getByText("Rang twice")).toBeOnTheScreen();
  });

  it("writes one down without the list", async () => {
    const { sent } = await open();
    expect(await screen.findByText("Nobody called them yet.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("household-call-write"));
    // Together above a phone's keyboard, though the calls before stand under them.
    const form = within(formRound(await screen.findByTestId("call-note")));
    expect(form.getByTestId("call-save")).toBeOnTheScreen();
    await fireEvent.press(form.getByTestId("call-no-answer"));
    await waitFor(() =>
      expect(sent.filter(({ method }) => method === "POST").map(({ path }) => path)).toEqual([
        KAPOOR_CALLS,
      ]),
    );
  });
});
