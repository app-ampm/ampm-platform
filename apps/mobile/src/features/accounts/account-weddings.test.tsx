import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  CLIENT_ID,
  ok,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
} from "../weddings/weddings.test-utils";
import { AccountWeddings, StartWedding } from "./account-weddings";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));

const LIST = "/projects-admin/weddings";

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("the weddings on a client's page (TW-13, D-344)", () => {
  it("lists theirs alone, each opening the wedding", async () => {
    const api = weddingsApi(weddingsMe(["SM"]));
    await renderWithApi(<AccountWeddings accountId={CLIENT_ID} />, api.fetch);
    await fireEvent.press(await screen.findByTestId(`account-wedding-${WEDDING_ID}`));
    expect(screen.getByText("Ananya & Kabir")).toBeOnTheScreen();
    expect(screen.getByText("12 to 14 February 2027, Jaipur")).toBeOnTheScreen();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]",
      params: { projectId: WEDDING_ID },
    });
    const asked = api.sent.find(({ path }) => path === LIST);
    expect(asked?.query.get("accountId")).toBe(CLIENT_ID);
  });

  const NONE = { [LIST]: () => ok({ items: [], nextCursor: null }) };

  it("asks whoever makes weddings to start their first one, in one place", async () => {
    await renderWithApi(
      <>
        <AccountWeddings accountId={CLIENT_ID} />
        <StartWedding accountId={CLIENT_ID} />
      </>,
      weddingsApi(weddingsMe(["SM"]), NONE).fetch,
    );
    // `getByTestId` fails on two: the list keeps away while the card asks.
    await fireEvent.press(await screen.findByTestId("account-wedding-new"));
    expect(screen.queryByTestId("account-weddings")).toBeNull();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/new",
      params: { client: CLIENT_ID },
    });
  });

  it("offers the next one beside the list, and asks no more", async () => {
    await renderWithApi(
      <>
        <AccountWeddings accountId={CLIENT_ID} />
        <StartWedding accountId={CLIENT_ID} />
      </>,
      weddingsApi(weddingsMe(["SM"])).fetch,
    );
    expect(await screen.findByRole("button", { name: "Start a wedding" })).toBeOnTheScreen();
    expect(screen.queryByTestId("account-start-wedding")).toBeNull();
  });

  it("says there is none to somebody who only reads them", async () => {
    await renderWithApi(
      <>
        <AccountWeddings accountId={CLIENT_ID} />
        <StartWedding accountId={CLIENT_ID} />
      </>,
      weddingsApi(weddingsMe(["FA"]), NONE).fetch,
    );
    expect(await screen.findByText(/^None yet\./)).toBeOnTheScreen();
    expect(screen.queryByTestId("account-wedding-new")).toBeNull();
  });

  it("offers no new one to somebody who only reads them", async () => {
    const api = weddingsApi(weddingsMe(["FA"]));
    await renderWithApi(<AccountWeddings accountId={CLIENT_ID} />, api.fetch);
    expect(await screen.findByText("Ananya & Kabir")).toBeOnTheScreen();
    expect(screen.queryByTestId("account-wedding-new")).toBeNull();
  });

  it("asks nothing and shows nothing while weddings are switched off", async () => {
    const api = weddingsApi(weddingsMe(["SM"], { features: [] }));
    await renderWithApi(<AccountWeddings accountId={CLIENT_ID} />, api.fetch);
    await waitFor(() => expect(api.sent.some(({ path }) => path === "/me")).toBe(true));
    expect(screen.queryByTestId("account-weddings")).toBeNull();
    expect(api.sent.some(({ path }) => path === LIST)).toBe(false);
  });
});
