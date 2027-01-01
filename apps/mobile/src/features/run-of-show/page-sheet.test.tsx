import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { dayMe } from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, weddingFixture } from "../weddings/weddings.test-utils";
import { RunOfShowPage } from "./run-of-show-page";
import {
  CARS,
  DINNER,
  DOORS,
  runOfShowApi,
  runOfShowFixture,
  sheetOf,
} from "./run-of-show.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <RunOfShowPage wedding={weddingFixture({ status: "live" })} />;
/** 21:12 on the evening. */
const NOW = "2027-02-13T15:42:00.000Z";
const evening = () => {
  const done = { ...DOORS, status: "done" as const, endedAt: "2027-02-13T13:04:00.000Z" };
  const sheet = sheetOf({ isLive: true, cues: [done, DINNER, CARS] });
  const fn = { ...sheet.function, wentLiveAt: "2027-02-13T13:00:00.000Z" };
  return runOfShowFixture({ functions: [{ ...sheet, function: fn }] });
};

beforeEach(() => {
  setToday(NOW);
  mockPush.mockClear();
});

describe("the sheet on its own page (ATasks, AmTasks)", () => {
  it.each([
    [1440, 0],
    [390, 1],
  ])("has what is done with it under the rows on a phone only, at %i wide", async (width, low) => {
    mockWindow.width = width;
    await renderWithApi(page, runOfShowApi(dayMe("PM"), evening()).fetch);
    expect(await screen.findAllByTestId("cue-add")).toHaveLength(1);
    const sheet = within(screen.getByTestId("run-of-show-sheet"));
    for (const testID of ["cue-add", "run-of-show-print"]) {
      expect(sheet.queryAllByTestId(testID)).toHaveLength(low);
    }
  });

  it.each([1440, 390])("says each moment in one breath, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(page, runOfShowApi(dayMe("PM"), evening()).fetch);
    for (const label of [
      "18:30, Doors open, Kabir Hospitality, Lights at half, Done 18:34",
      "21:00, Dinner opens, until 21:45, Hotel kitchen",
    ]) {
      expect(await screen.findByRole("button", { name: label })).toBeOnTheScreen();
    }
  });

  it("leads to the page the day is run from", async () => {
    mockWindow.width = 390;
    await renderWithApi(page, runOfShowApi(dayMe("CD"), evening()).fetch);
    await fireEvent.press(await screen.findByTestId("run-of-show-today"));
    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: "/weddings/[projectId]/today" }),
    );
  });
});
