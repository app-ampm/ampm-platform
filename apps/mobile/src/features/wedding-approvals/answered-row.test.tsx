import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { WeddingScreen } from "../weddings/wedding-screen";
import { priyasMe, renderWithApi, TODAY, WEDDING_ID } from "../weddings/weddings.test-utils";
import {
  answered,
  APPROVALS_PATH,
  PALACE,
  RETREAT,
  trackerApi,
} from "./wedding-approvals.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingScreen projectId={WEDDING_ID} section="approvals" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));

beforeEach(() => setToday(TODAY));

describe("the row of an approval whose answer was just written down (D-349)", () => {
  it("moves at once, without waiting for the lists to be read again", async () => {
    const path = `${APPROVALS_PATH}/${PALACE.id}/decision`;
    const yes = { ...PALACE, status: "approved", answers: [answered()] };
    const api = trackerApi(priyasMe(), [PALACE, RETREAT], { routes: { [path]: () => ok(yes) } });
    let isAnswered = false;
    // Everything asked after the answer stays on its way, as on a slow line.
    const slow: typeof fetch = (input, init) => {
      if (isAnswered) return new Promise(() => undefined);
      isAnswered = String(input).endsWith(path);
      return api.fetch(input, init);
    };
    await renderWithApi(page, slow);
    await fireEvent.press(await screen.findByText("Raj Niwas Palace"));
    await press("record-answer-start");
    await press("answer-who");
    await fireEvent.press(await screen.findByRole("radio", { name: /Ananya/ }));
    await fireEvent.changeText(screen.getByTestId("answer-note"), "On a call");
    await press("record-answer-submit");
    expect(await screen.findByText("Ananya’s yes is written down")).toBeOnTheScreen();
    const list = within(screen.getByTestId("approvals-table"));
    // The lists hear of a change one tick after the words above are said; what is asked again never comes back here.
    await waitFor(() => {
      expect(list.getAllByText("Raj Niwas Palace")).toHaveLength(1);
      expect(list.queryByText("Chase")).toBeNull();
      expect(list.getByText("Yes, from Ananya")).toBeOnTheScreen();
      expect(screen.getByText("One with the client")).toBeOnTheScreen();
    });
  });
});
