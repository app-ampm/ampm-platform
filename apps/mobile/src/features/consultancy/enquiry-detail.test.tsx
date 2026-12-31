import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { screen } from "../../test/render";
import { ENQUIRY_ID, enquiryDetailApi, PROPOSAL_ID } from "./consultancy.fixtures";
import { RequestDetailScreen } from "./request-detail-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), canGoBack: () => true }),
}));

beforeEach(() => setToday("2026-12-21T06:30:00.000Z"));

describe("EnquiryDetail", () => {
  it("keeps its frame when the proposal arrives, so nobody loses their place on the page", async () => {
    const api = enquiryDetailApi();
    let arrive = (): void => undefined;
    const held = new Promise<void>((resolve) => {
      arrive = resolve;
    });
    const slowApi: typeof fetch = async (input, init) => {
      const response = await api(input, init);
      if (String(input).split("?")[0]?.endsWith("/proposals")) await held;
      return response;
    };
    await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, slowApi);
    const title = await screen.findByText("The Lake Pavilion");
    // Nothing to press before it is known which page this is: what it opened would close by itself.
    expect(screen.queryByTestId("enquiry-note-edit")).toBeNull();
    expect(screen.queryByTestId("enquiry-withdraw")).toBeNull();
    arrive();
    expect(await screen.findByTestId("enquiry-note-edit")).toBeOnTheScreen();
    expect(screen.getByTestId(`proposal-${PROPOSAL_ID}`)).toBeOnTheScreen();
    expect(title).toBeOnTheScreen();
  });
});
