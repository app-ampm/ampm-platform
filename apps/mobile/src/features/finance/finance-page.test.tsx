import type * as SizedWindow from "../../test/sized-window";
import { setToday } from "../../test/clock";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, within } from "../../test/render";
import { openAt } from "../../test/sized-window";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { FinanceScreen } from "./finance-screen";
import { fakeFinanceApi, MEERA_ID, NISHA_ID, PRASAD_ID, renderWithApi } from "./finance.test-utils";

/* The payments of clients' plans in the team's new look (D-363). */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: (href: string) => mockPush(href) }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

type Options = Parameters<typeof fakeFinanceApi>[0];

async function show(options: Options) {
  const api = fakeFinanceApi(options);
  await renderWithApi(
    <InNewLook me={staffMeFixture(options.roles, options.customCapabilities)}>
      <FinanceScreen />
    </InNewLook>,
    api.fetch,
  );
  return api;
}

beforeEach(() => {
  openAt(1440);
  mockPush.mockClear();
  setToday("2026-11-16T06:00:00.000Z");
});

describe("Plan payments (D-363)", () => {
  it("names the page as the menu does, and leaves the area's other pages to the menu", async () => {
    await show({ roles: ["FA"] });
    expect(await screen.findByText("Prasad & Partner")).toBeOnTheScreen();
    expect(screen.getByText("Plan payments")).toBeOnTheScreen();
    expect(screen.queryByTestId("finance-reconciliation")).toBeNull();
    expect(screen.getByTestId("finance-export")).toBeOnTheScreen();
  });

  it("records the plan picked in a desk's table", async () => {
    await show({ roles: ["FA"] });
    await fireEvent.press(await screen.findByRole("button", { name: /^Nisha & Arjun/ }));
    await fireEvent.press(screen.getByTestId("finance-record-payment"));
    expect(await screen.findByTestId("record-payment-subject")).toHaveTextContent(/^Nisha & Arjun/);
  });

  it("shows the open plans by the pick, each opening its page", async () => {
    const api = await show({ roles: ["FA"] });
    await screen.findByText("Prasad & Partner");
    await fireEvent.press(screen.getByTestId("finance-tab"));
    await fireEvent.press(await screen.findByText("Open"));
    const plans = within(screen.getByTestId("finance-subscriptions"));
    await fireEvent.press(await plans.findByRole("link", { name: /^Meera & Dev/ }));
    expect(api.asked.some((path) => path.includes("status=active"))).toBe(true);
    expect(mockPush).toHaveBeenCalledWith(`/leads/subscriptions/${MEERA_ID}`);
  });

  it("keeps the mark on the money that has come in, for whoever may read it", async () => {
    await show({ roles: ["FA"] });
    const payments = within(await screen.findByTestId("finance-payments"));
    expect(payments.getByText("Only Finance and the Super Admin see this")).toBeOnTheScreen();
    expect(await payments.findByText("Ref UTR-9001")).toBeOnTheScreen();
  });

  it("opens the record sheet from a phone's row", async () => {
    openAt(390);
    const api = await show({ roles: ["FA"] });
    await fireEvent.press(await screen.findByTestId(`finance-row-${NISHA_ID}`));
    expect(await screen.findByTestId("record-payment-subject")).toHaveTextContent(/^Nisha & Arjun/);
    expect(screen.queryByTestId("finance-record-payment")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("payment-reference"), "NEFT-0002");
    await fireEvent.press(screen.getByTestId("record-payment-submit"));
    expect(await screen.findByText("Payment recorded")).toBeOnTheScreen();
    expect(api.recorded.map(({ subscriptionId }) => subscriptionId)).toEqual([NISHA_ID]);
  });

  it("opens the plan from the row of whoever may not record", async () => {
    openAt(390);
    await show({
      roles: [],
      customCapabilities: ["reports.subscription_status_payment_history.read:all"],
    });
    await fireEvent.press(await screen.findByTestId(`finance-row-${PRASAD_ID}`));
    expect(mockPush).toHaveBeenCalledWith(`/leads/subscriptions/${PRASAD_ID}`);
    expect(screen.queryByText(/press who paid to record it/)).toBeNull();
    expect(screen.queryByTestId("finance-payments")).toBeNull();
  });

  it("shows Sales what clients owe, without the ledger or the download", async () => {
    openAt(390);
    const api = await show({ roles: ["SM"] });
    expect(await screen.findByTestId(`finance-row-${PRASAD_ID}`)).toBeOnTheScreen();
    expect(screen.getByText("What clients owe")).toBeOnTheScreen();
    expect(screen.queryByTestId("finance-payments")).toBeNull();
    expect(screen.queryByTestId("finance-export")).toBeNull();
    expect(api.asked.some((path) => path.startsWith("/crm/payments"))).toBe(false);
  });

  it("says when an open plan ends, on a phone", async () => {
    openAt(390);
    await show({ roles: ["FA"] });
    await screen.findByTestId(`finance-row-${PRASAD_ID}`);
    await fireEvent.press(screen.getByTestId("finance-tab-active"));
    const row = within(await screen.findByTestId(`finance-row-${MEERA_ID}`));
    expect(row.getByText("Ends 15 Dec")).toBeOnTheScreen();
  });

  it("says when everyone has paid, with no word on how to record", async () => {
    await show({ roles: ["FA"], awaiting: [] });
    expect(await screen.findByText("Everyone has paid")).toBeOnTheScreen();
    expect(screen.queryByText(/Once a bank transfer has arrived/)).toBeNull();
    expect(screen.getByTestId("finance-record-payment")).toBeDisabled();
  });

  it("tells the hotel team the page is not theirs, and asks for nothing", async () => {
    const api = await show({ roles: ["HT"] });
    expect(await screen.findByTestId("finance-forbidden")).toBeOnTheScreen();
    expect(api.asked.filter((path) => path.startsWith("/crm/reports"))).toEqual([]);
    expect(screen.queryByTestId("finance-record-payment")).toBeNull();
  });
});
