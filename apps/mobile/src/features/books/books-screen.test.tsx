import type { BooksSummary } from "@ampm/core";

import { failure, ok, type Route } from "../../test/api";
import { setToday } from "../../test/clock";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { renderWithApi, TODAY, weddingsApi, weddingsMe } from "../weddings/weddings.test-utils";
import { BooksDoor } from "./books-door";
import { BooksScreen } from "./books-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const mockDownload = jest.fn((_name: string, _bytes: Uint8Array, _type: string) => true);
const mockDevice = { canSave: true };
jest.mock("../admin/download-file", () => ({
  get CAN_SAVE_FILES() {
    return mockDevice.canSave;
  },
  downloadFile: (name: string, bytes: Uint8Array, type: string) => mockDownload(name, bytes, type),
}));

const BOOKS = "/projects-admin/books";
const sum = (count: number, amount: number) => ({ count, amount: rupees(amount) });
const SUMMARY: BooksSummary = {
  from: "2026-04-01",
  to: "2026-11-06",
  sent: sum(2, 1_500_000),
  received: sum(1, 200_000),
  moneyIn: sum(3, 650_000),
  moneyOut: sum(1, 50_000),
  costs: sum(4, 310_000),
  invoicedCosts: sum(1, 200_000),
};
const NOTHING: BooksSummary = {
  ...{ from: SUMMARY.from, to: SUMMARY.to, sent: sum(0, 0), received: sum(0, 0) },
  ...{ moneyIn: sum(0, 0), moneyOut: sum(0, 0), costs: sum(0, 0), invoicedCosts: sum(0, 0) },
};

const booksApi = (role: "FA" | "PM" | "SA" = "FA", routes: Readonly<Record<string, Route>> = {}) =>
  weddingsApi(weddingsMe([role]), {
    [BOOKS]: () => ok(SUMMARY),
    [`${BOOKS}/export`]: () =>
      ok({ fileName: "ampm-books.xlsx", workbook: btoa("PK\u0003\u00ff"), rowCount: 11 }),
    ...routes,
  });
type Api = ReturnType<typeof booksApi>;
const askedOf = (api: Api, path = BOOKS): string[] =>
  api.sent.filter((sent) => sent.path === path).map(({ query }) => query.toString());

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockDevice.canSave = true;
  jest.clearAllMocks();
});

describe("AMPM's books for its accountant (D-343)", () => {
  it.each([1440, 390])("say what this financial year comes to, at %i wide", async (width) => {
    mockWindow.width = width;
    const api = booksApi();
    await renderWithApi(<BooksScreen />, api.fetch);
    const panel = within(await screen.findByTestId("books-summary"));
    expect(panel.getByText("1 April to 6 November 2026")).toBeOnTheScreen();
    expect(panel.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(panel.getByLabelText("Money in: ₹6,50,000, 3 payments")).toBeOnTheScreen();
    expect(
      panel.getByLabelText("Invoiced to us: ₹2,00,000, 1 from a hotel or vendor"),
    ).toBeOnTheScreen();
    expect(panel.getByText(/isn’t counted twice/)).toBeOnTheScreen();
    expect(askedOf(api)).toEqual(["from=2026-04-01&to=2026-11-06"]);
  });

  it("are saved as an Excel file of the days on show", async () => {
    const api = booksApi();
    await renderWithApi(<BooksScreen />, api.fetch);
    await fireEvent.press(await screen.findByRole("tab", { name: "Last month" }));
    await fireEvent.press(await screen.findByTestId("books-download"));
    expect(await screen.findByText("Downloaded 11 rows")).toBeOnTheScreen();
    expect(askedOf(api, `${BOOKS}/export`)).toEqual(["from=2026-10-01&to=2026-10-31"]);
    const [name, bytes, type] = mockDownload.mock.calls[0] ?? [];
    expect([name, [...(bytes ?? [])]]).toEqual(["ampm-books.xlsx", [0x50, 0x4b, 3, 0xff]]);
    expect(type).toContain("spreadsheetml");
  });

  it("are taken for any days, once both are days and no more than a year apart", async () => {
    const api = booksApi();
    await renderWithApi(<BooksScreen />, api.fetch);
    await fireEvent.press(await screen.findByRole("tab", { name: "Other days" }));
    // They begin with the days that were on show, so nothing is asked for twice.
    expect(askedOf(api)).toHaveLength(1);
    await fireEvent.changeText(screen.getByTestId("books-from"), "1/1/2025");
    expect(await screen.findByText("Choose a year or less")).toBeOnTheScreen();
    expect(screen.queryByTestId("books-summary")).toBeNull();
    await fireEvent.changeText(screen.getByTestId("books-from"), "1/8/2026");
    await screen.findByTestId("books-summary");
    expect(askedOf(api).at(-1)).toBe("from=2026-08-01&to=2026-11-06");
  });

  it("say when there is nothing in the days, and offer no empty file", async () => {
    await renderWithApi(<BooksScreen />, booksApi("SA", { [BOOKS]: () => ok(NOTHING) }).fetch);
    expect(await screen.findByText("Nothing in these days")).toBeOnTheScreen();
    expect(screen.queryByTestId("books-download")).toBeNull();
  });

  it("ask for fewer days when there is too much for one file", async () => {
    const tooMuch = "There is too much in these days for one file. Choose fewer.";
    const refused = () => failure("validation_failed", 400, tooMuch);
    await renderWithApi(<BooksScreen />, booksApi("FA", { [BOOKS]: refused }).fetch);
    expect(await screen.findByText("Choose fewer days")).toBeOnTheScreen();
    expect(screen.getByText(tooMuch)).toBeOnTheScreen();
  });

  it("say so when the file can't be made, and try again when the sums don't come", async () => {
    let isDown = true;
    const down = () => failure("internal", 500);
    const api = booksApi("FA", {
      [BOOKS]: () => (isDown ? down() : ok(SUMMARY)),
      [`${BOOKS}/export`]: down,
    });
    await renderWithApi(<BooksScreen />, api.fetch);
    const again = await screen.findByRole("button", { name: /try again/i });
    isDown = false;
    await fireEvent.press(again);
    await fireEvent.press(await screen.findByTestId("books-download"));
    expect(await screen.findByText("We couldn’t make the file. Try again.")).toBeOnTheScreen();
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it("send a phone app to the browser for the file, which it can't save", async () => {
    mockDevice.canSave = false;
    await renderWithApi(<BooksScreen />, booksApi().fetch);
    expect(await screen.findByTestId("books-website")).toBeOnTheScreen();
    expect(screen.queryByTestId("books-download")).toBeNull();
  });

  it("are not a Project Manager's, whose weddings' costs never leave as a file (§5.16)", async () => {
    const api = booksApi("PM");
    await renderWithApi(<BooksScreen />, api.fetch);
    expect(await screen.findByText("This isn’t part of your role")).toBeOnTheScreen();
    expect(askedOf(api)).toEqual([]);
  });
});

describe("the books in the team's new look (D-363)", () => {
  it.each([1440, 390])("choose their days by one pick, at %i wide", async (width) => {
    mockWindow.width = width;
    const api = booksApi();
    await renderWithApi(
      <InNewLook me={weddingsMe(["FA"])}>
        <BooksScreen />
      </InNewLook>,
      api.fetch,
    );
    const books = within(await screen.findByTestId("books-summary"));
    expect(books.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(books.getByLabelText("Money in: ₹6,50,000, 3 payments")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("books-span"));
    await fireEvent.press(await screen.findByText("Last month"));
    await waitFor(() => expect(askedOf(api).at(-1)).toBe("from=2026-10-01&to=2026-10-31"));
    await fireEvent.press(await screen.findByTestId("books-download"));
    expect(await screen.findByText("Downloaded 11 rows")).toBeOnTheScreen();
  });
});

describe("the way to them from Finance on a phone", () => {
  it("is there for Finance, and opens them", async () => {
    await renderWithApi(<BooksDoor />, booksApi().fetch);
    await fireEvent.press(await screen.findByTestId("finance-books"));
    expect(mockPush).toHaveBeenCalledWith("/finance/books");
  });

  it("is not there for a Project Manager", async () => {
    const api = booksApi("PM");
    await renderWithApi(<BooksDoor />, api.fetch);
    await waitFor(() => expect(api.sent.length).toBeGreaterThan(0));
    expect(screen.queryByTestId("finance-books")).toBeNull();
  });
});
