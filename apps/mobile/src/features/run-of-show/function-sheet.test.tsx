import { ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { dayMe, THE_WEEK_BEFORE } from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, weddingFixture } from "../weddings/weddings.test-utils";
import { RunOfShowPage } from "./run-of-show-page";
import {
  asSent,
  DINNER,
  RUN_OF_SHOW,
  runOfShowApi,
  runOfShowFixture,
  sheetOf,
  VERSION_3,
} from "./run-of-show.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => setToday(THE_WEEK_BEFORE));

describe("a function's sheet", () => {
  it("keeps a row unfolded when the first change to the sheet puts a card beside it", async () => {
    const sheet = (cue: typeof DINNER) =>
      runOfShowFixture({
        functions: [sheetOf({ cues: [cue], sent: { ...VERSION_3, cues: [asSent(DINNER)] } })],
      });
    let now = sheet(DINNER);
    const change: Route = () => {
      now = sheet({ ...DINNER, endsAt: "2027-02-13T16:00:00.000Z", version: 2 });
      return ok(now);
    };
    const routes = { [RUN_OF_SHOW]: () => ok(now), [`${RUN_OF_SHOW}/cues/${DINNER.id}`]: change };
    const page = <RunOfShowPage wedding={weddingFixture()} />;
    await renderWithApi(page, runOfShowApi(dayMe("PM"), now, routes).fetch);
    await press(`cue-${DINNER.id}-open`);
    await press(`cue-${DINNER.id}-change`);
    expect(screen.queryByTestId("run-of-show-news")).toBeNull();
    await fireEvent.changeText(await screen.findByTestId("cue-until"), "21:30");
    await press("cue-save");
    expect(await screen.findByTestId("run-of-show-news")).toBeOnTheScreen();
    expect(screen.getByTestId(`cue-${DINNER.id}-change`)).toBeOnTheScreen();
  });
});
