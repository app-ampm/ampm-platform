import type { StaffRoleCode } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  failure,
  ok,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  written,
} from "../guests/guests.test-utils";
import { teamMe } from "../rooming/rooming.test-utils";
import { TravelScreen } from "../travel/travel-screen";
import { FIRST_DAY, travelApi } from "../travel/travel.test-utils";
import { carsFixture, SHEET } from "./cars.test-utils";

const mockDownload = jest.fn();
jest.mock("../admin/download-file", () => ({
  CAN_SAVE_FILES: true,
  downloadFile: (...file: unknown[]) => mockDownload(...file),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const FILE = { fileName: "ampm-2027-014-drivers-2027-02-12.pdf", pdf: btoa("%PDF"), rideCount: 1 };

async function show(role: StaffRoleCode, answer: () => Response = () => ok(FILE)) {
  const api = travelApi(teamMe(role), { cars: carsFixture(), routes: { [SHEET]: answer } });
  await renderWithApi(<TravelScreen weddingId={WEDDING_ID} />, api.fetch);
  await screen.findByTestId("cars");
  return api;
}

beforeEach(() => {
  setToday(TODAY);
  mockDownload.mockClear();
});

describe("a day's sheet for the drivers (D-389)", () => {
  it("is taken for the day on show", async () => {
    const api = await show("HL");
    await fireEvent.press(await screen.findByRole("button", { name: "Print for drivers" }));
    expect(await screen.findByText("Downloaded. Print it for the drivers.")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({ path: SHEET, method: "POST", body: { date: FIRST_DAY } }),
    ]);
    expect(mockDownload).toHaveBeenCalledWith(
      FILE.fileName,
      expect.anything(),
      expect.stringContaining("pdf"),
    );
  });

  it("is not offered on a day when no car goes out", async () => {
    await show("HL");
    await fireEvent.press(screen.getByText("Mon 15 Feb"));
    expect(screen.queryByTestId("travel-print")).toBeNull();
  });

  it("says why there is none, and saves nothing", async () => {
    const said = "No car goes out on Friday 12 February";
    await show("HL", () => failure("conflict", 409, said));
    await fireEvent.press(await screen.findByTestId("travel-print"));
    expect(await screen.findByText(said)).toBeOnTheScreen();
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it.each(["PM", "RG"] as const)("is not for the %s, who may only read it", async (role) => {
    await show(role);
    await waitFor(() => expect(screen.getByTestId("cars")).toBeOnTheScreen());
    expect(screen.queryByTestId("travel-print")).toBeNull();
  });
});
