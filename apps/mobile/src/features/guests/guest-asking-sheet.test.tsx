import type { StaffRole } from "@ampm/policy";

import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { GuestsListScreen } from "./guests-list-screen";
import {
  GUEST_SETTINGS,
  guestsApi,
  guestsMe,
  ok,
  renderWithApi,
  TODAY,
  WEDDING,
  written,
  type WeddingsApi,
} from "./guests.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

const show = async (api: WeddingsApi) => {
  await renderWithApi(<GuestsListScreen />, api.fetch);
  return api;
};

beforeEach(() => setToday(TODAY));

describe("how guests are asked", () => {
  it("shows the wedding's answers and saves them whole", async () => {
    const api = await show(guestsApi(guestsMe(["RG"])));
    await press("guests-asking");
    expect((await screen.findByTestId("asking-phone")).props.value).toBe("+911234567090");
    await fireEvent.changeText(screen.getByTestId("asking-hours"), "9 am to 6 pm");
    // The family sees who comes once AMPM says so, and not before (D-377).
    await press("asking-shown");
    await press("asking-save");
    expect(await screen.findByText("Saved")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        path: `${WEDDING}/guest-settings`,
        body: {
          replyBy: "2027-01-10",
          rsvpPhone: "+911234567090",
          rsvpHours: "9 am to 6 pm",
          asksTravel: true,
          asksRooms: false,
          asksIdentity: false,
          isShownToFamily: true,
        },
      }),
    ]);
  });

  describe("for an identity document (AC-10.9, D-392)", () => {
    const settings = (of: object) => ({
      [`${WEDDING}/guest-settings`]: () => ok({ ...GUEST_SETTINGS, canAskIdentity: true, ...of }),
    });
    const openWith = async (role: StaffRole, of: object) => {
      const api = await show(guestsApi(guestsMe([role]), settings(of)));
      await press("guests-asking");
      await screen.findByTestId("asking-shown");
      return api;
    };

    it("is the Super Admin's to begin", async () => {
      const api = await openWith("SA", {});
      expect(await screen.findByText(/never an Aadhaar card/)).toBeOnTheScreen();
      await press("asking-identity");
      await press("asking-save");
      expect(await screen.findByText("Saved")).toBeOnTheScreen();
      expect(written(api)).toMatchObject([{ body: { asksIdentity: true } }]);
    });

    it("is offered to nobody while AMPM has no safe place for them", async () => {
      await openWith("SA", { canAskIdentity: false });
      expect(screen.queryByTestId("asking-identity")).toBeNull();
    });

    it("may be stopped, and not begun, by whoever sets the rest", async () => {
      await openWith("RG", {});
      expect(screen.queryByTestId("asking-identity")).toBeNull();
      await screen.unmount();
      const api = await openWith("RG", { asksIdentity: true });
      await press("asking-identity");
      await press("asking-save");
      expect(await screen.findByText("Saved")).toBeOnTheScreen();
      expect(written(api)).toMatchObject([{ body: { asksIdentity: false } }]);
    });
  });
});
