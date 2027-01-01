import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";

import type { MeResponse } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { failure, ok } from "../vendors/vendors.test-utils";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { VendorOptionScreen } from "../wedding-vendors/vendor-option-screen";
import { ON_IT, WAITING } from "../wedding-vendors/wedding-vendors.test-utils";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { EARLIER_QUOTE, pricesApi, quoteFixture, QUOTES } from "./vendor-prices.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  pickFile: jest.fn(),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <VendorOptionScreen projectId={WEDDING_ID} optionId={WAITING.id} />;
const vinay = (): MeResponse => weddingsMe(["VC"], ON_IT);
const LATEST = quoteFixture();
const BOTH = [LATEST, EARLIER_QUOTE];
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const rowOf = async (id: string) => within(await screen.findByTestId(`quote-${id}`));

beforeEach(() => {
  setToday(TODAY);
  jest.mocked(pickFile).mockReset();
});

describe("what a vendor asks AMPM (TW-62, D-332)", () => {
  it("is on the team's own panel, the latest first, and stays as the family's price was built on it", async () => {
    await renderWithApi(page, pricesApi(vinay(), { quotes: BOTH }).fetch);
    const panel = within(await screen.findByTestId("vendor-quotes"));
    expect(panel.getByText("What they ask us. The family never sees this")).toBeOnTheScreen();
    const latest = await rowOf(LATEST.id);
    expect(latest.getByText("₹2,00,000")).toBeOnTheScreen();
    expect(latest.getByText("Latest")).toBeOnTheScreen();
    expect(latest.getByText("Without the album.")).toBeOnTheScreen();
    const earlier = await rowOf(EARLIER_QUOTE.id);
    expect(earlier.getByText("Version 1. Came 28 October")).toBeOnTheScreen();
    expect(earlier.getByText(/so it stays as it is\.$/)).toBeOnTheScreen();
    expect(screen.queryByTestId(`quote-edit-${EARLIER_QUOTE.id}`)).toBeNull();
  });

  it("is only read by a Project Manager", async () => {
    await renderWithApi(page, pricesApi(priyasMe(), { quotes: BOTH }).fetch);
    await rowOf(LATEST.id);
    for (const hidden of ["quote-add", `quote-edit-${LATEST.id}`, `quote-remove-${LATEST.id}`]) {
      expect(screen.queryByTestId(hidden)).toBeNull();
    }
  });

  it("says so and tries again when it did not load", async () => {
    const answers = [failure("internal", 500), ok({ items: BOTH })];
    const routes = { [QUOTES]: () => answers.shift() ?? failure("internal", 500) };
    await renderWithApi(page, pricesApi(vinay(), { routes }).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: /Try again/ }));
    expect(await screen.findByTestId(`quote-${LATEST.id}`)).toBeOnTheScreen();
  });
});

describe("keeping them", () => {
  it("writes one down, with what is missing said first", async () => {
    const api = pricesApi(vinay());
    await renderWithApi(page, api.fetch);
    await press("quote-add");
    await press("quote-save");
    expect(await screen.findByText("Enter the amount")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("quote-amount", "210000");
    await type("quote-notes", "Came by WhatsApp");
    await press("quote-save");
    expect(await screen.findByText("The quote is written down")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        method: "POST",
        path: QUOTES,
        body: {
          optionId: WAITING.id,
          amount: rupees(210_000),
          receivedOn: "2026-11-06",
          validUntil: null,
          internalNotes: "Came by WhatsApp",
        },
      },
    ]);
  });

  it("puts one right by what changed, and takes one off after asking", async () => {
    const api = pricesApi(vinay(), { quotes: BOTH });
    await renderWithApi(page, api.fetch);
    await press(`quote-edit-${LATEST.id}`);
    await type("quote-amount", "195000");
    await press("quote-save");
    expect(await screen.findByText("The quote is saved")).toBeOnTheScreen();
    await press(`quote-remove-${LATEST.id}`);
    const sheet = within(await screen.findByTestId("quote-remove"));
    await fireEvent.press(sheet.getByRole("button", { name: "Take it off" }));
    expect(await screen.findByText("The quote is taken off")).toBeOnTheScreen();
    const path = `${QUOTES}/${LATEST.id}`;
    expect(written(api)).toMatchObject([
      { method: "PATCH", path, body: { amount: rupees(195_000) } },
      { method: "DELETE", path },
    ]);
  });

  it("puts what they sent beside it", async () => {
    jest.mocked(pickFile).mockResolvedValue({
      file: new Blob(["%PDF-1.4"]),
      mimeType: "application/pdf",
      sizeBytes: 2_048,
      name: "quote.pdf",
    });
    const api = pricesApi(vinay(), { quotes: [LATEST] });
    await renderWithApi(page, api.fetch);
    await press(`quote-file-${LATEST.id}-attach`);
    expect(await screen.findByText("The quote’s file is attached")).toBeOnTheScreen();
    expect(written(api).map(({ path }) => path)).toEqual([`${QUOTES}/${LATEST.id}/file`]);
  });
});
