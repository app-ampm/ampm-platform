import { pendingFetch } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { AccountsListScreen } from "./accounts-list-screen";
import {
  ACCOUNT_ID,
  accountViewFixture,
  failure,
  ok,
  renderWithApi,
  routedFetch,
  staffMeFixture,
  type FetchFn,
} from "./accounts.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

function accountsFetch(items = [accountViewFixture()]): FetchFn {
  return routedFetch({ "/crm/accounts": () => ok({ items, nextCursor: null }) });
}

const SECOND_ACCOUNT_ID = "018f0000-0000-7000-8000-0000000d0002";

/** Page 1 (one account, more waiting) then page 2 (one more, the end) by cursor. */
const paginatedAccountsFetch = (): FetchFn => (input) => {
  const cursor = new URL(String(input)).searchParams.get("cursor");
  return Promise.resolve(
    ok(
      cursor
        ? {
            items: [accountViewFixture({ id: SECOND_ACCOUNT_ID, name: "The Verma wedding" })],
            nextCursor: null,
          }
        : { items: [accountViewFixture()], nextCursor: "cursor-2" },
    ),
  );
};

describe("AccountsListScreen", () => {
  beforeEach(() => mockPush.mockClear());

  it("shows the loading state", async () => {
    await renderWithApi(<AccountsListScreen />, pendingFetch);
    expect(await screen.findByTestId("accounts-loading")).toBeOnTheScreen();
  });

  it("shows an error with a retry", async () => {
    await renderWithApi(
      <AccountsListScreen />,
      routedFetch({ "/crm/accounts": () => failure("internal", 500) }),
    );
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });

  it("shows the empty state when there are no accounts", async () => {
    await renderWithApi(<AccountsListScreen />, accountsFetch([]));
    expect(await screen.findByText("No client accounts yet")).toBeOnTheScreen();
  });

  it("lists accounts and opens one", async () => {
    await renderWithApi(<AccountsListScreen />, accountsFetch());
    expect(await screen.findByText("The Sharma wedding")).toBeOnTheScreen();
    const row = screen.getByTestId(`account-row-${ACCOUNT_ID}`);
    expect(within(row).getByText("Active")).toBeOnTheScreen();
    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/leads/accounts/[accountId]",
      params: { accountId: ACCOUNT_ID },
    });
  });

  it("loads the next page from the footer, appends it, and hides the footer at the end", async () => {
    await renderWithApi(<AccountsListScreen />, paginatedAccountsFetch());
    expect(await screen.findByText("The Sharma wedding")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("accounts-load-more"));
    expect(await screen.findByText("The Verma wedding")).toBeOnTheScreen();
    expect(screen.getByText("The Sharma wedding")).toBeOnTheScreen();
    expect(screen.queryByTestId("accounts-load-more")).toBeNull();
  });

  it("links a role that may read them to every client's saved hotels", async () => {
    await renderWithApi(
      <AccountsListScreen />,
      routedFetch({
        "/crm/accounts": () => ok({ items: [accountViewFixture()], nextCursor: null }),
        "/me": () => ok(staffMeFixture(["SM"])),
      }),
    );
    await fireEvent.press(await screen.findByTestId("accounts-saved-hotels-link"));
    expect(mockPush).toHaveBeenCalledWith("/leads/saved-hotels");
  });

  it("asks the API for one status, and for the words searched", async () => {
    const asked: string[] = [];
    const fetchImpl: FetchFn = (input) => {
      asked.push(new URL(String(input)).search);
      return Promise.resolve(ok({ items: [accountViewFixture()], nextCursor: null }));
    };
    await renderWithApi(<AccountsListScreen />, fetchImpl);
    await fireEvent.press(await screen.findByTestId("accounts-status-prospect"));
    await waitFor(() => expect(asked.some((q) => q.includes("status=prospect"))).toBe(true));
    await fireEvent.changeText(screen.getByTestId("accounts-search"), "sharma");
    await waitFor(() =>
      expect(asked.some((q) => q.includes("status=prospect") && q.includes("q=sharma"))).toBe(true),
    );
  });

  it("says nobody matches rather than that there are no clients", async () => {
    await renderWithApi(<AccountsListScreen />, accountsFetch([]));
    await fireEvent.press(await screen.findByTestId("accounts-status-closed"));
    expect(await screen.findByText("Nobody matches")).toBeOnTheScreen();
    expect(screen.queryByText("No client accounts yet")).toBeNull();
  });
});
