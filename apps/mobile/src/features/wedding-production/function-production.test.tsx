import { heldBack } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen } from "../../test/render";
import { dayMe, THE_WEEK_BEFORE } from "../wedding-readiness/readiness.test-utils";
import { renderWithApi, weddingFixture } from "../weddings/weddings.test-utils";
import { DJ, productionApi } from "./production.test-utils";
import { WeddingProductionPage } from "./wedding-production-page";

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));

beforeEach(() => setToday(THE_WEEK_BEFORE));

describe("a function's artists and stage", () => {
  it("keeps a row unfolded when what the acts are paid arrives after it was pressed", async () => {
    const { fetch, arrive } = heldBack(productionApi(dayMe("PM")).fetch, "/artists/fees");
    await renderWithApi(<WeddingProductionPage wedding={weddingFixture()} />, fetch);
    await fireEvent.press(await screen.findByTestId(`act-${DJ.id}-open`));
    expect(await screen.findByTestId(`act-${DJ.id}-more`)).toBeOnTheScreen();
    expect(screen.queryByText("₹85,000")).toBeNull();
    arrive();
    expect(await screen.findByText("₹85,000")).toBeOnTheScreen();
    expect(screen.getByTestId(`act-${DJ.id}-more`)).toBeOnTheScreen();
  });
});
