import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  failure,
  guestsMe,
  KAPOOR_ID,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  written,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { GuestHelpItemScreen } from "./guest-help-item-screen";
import { changeCall, HELP, helpApi, notFoundCall, VIKRAM_ID } from "./guest-help.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => false,
  }),
}));

const show = async (api: WeddingsApi, helpId = VIKRAM_ID) => {
  await renderWithApi(<GuestHelpItemScreen projectId={WEDDING_ID} helpId={helpId} />, api.fetch);
  return api;
};

beforeEach(() => setToday(TODAY));

describe("one guest who needs help, on its own page (TW-57)", () => {
  it("has the whole of it", async () => {
    await show(helpApi(guestsMe(["RG"]), [notFoundCall()]));
    for (const words of ["We couldn’t find Vikram Das", /the groom’s side’s link/, "Twice"]) {
      expect(await screen.findByText(words)).toBeOnTheScreen();
    }
    expect(await screen.findByTestId("help-match")).toBeOnTheScreen();
  });

  it("takes back a match with the wrong household", async () => {
    const matched = notFoundCall({
      status: "resolved",
      household: { id: KAPOOR_ID, name: "Kapoor" },
      resolvedAt: "2026-11-05T07:00:00.000Z",
      maybe: [],
    });
    const api = await show(helpApi(guestsMe(["RG"]), [matched]));
    await fireEvent.press(await screen.findByText("It was the wrong household"));
    expect(screen.getByText(/open Kapoor no more/)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("help-close-why"), "Another Vikram");
    await fireEvent.press(screen.getByTestId("help-close-submit"));
    await waitFor(() =>
      expect(written(api)).toMatchObject([{ path: `${HELP}/${VIKRAM_ID}/close` }]),
    );
  });

  it("only shows what a household asked once it is settled", async () => {
    const sorted = changeCall({
      status: "resolved",
      resolvedAt: "2026-11-05T07:00:00.000Z",
      note: "Took Meera off Haldi",
    });
    await show(helpApi(guestsMe(["RG"]), [sorted]), sorted.id);
    expect(await screen.findByText("Took Meera off Haldi")).toBeOnTheScreen();
    for (const testID of ["help-sort", "help-close", "help-take"]) {
      expect(screen.queryByTestId(testID)).toBeNull();
    }
  });

  it("says when it is not there", async () => {
    const gone = { [`${HELP}/${VIKRAM_ID}`]: () => failure("not_found", 404, "Not found") };
    await show(helpApi(guestsMe(["RG"]), [], gone));
    expect(await screen.findByText("This request isn’t here")).toBeOnTheScreen();
  });
});
