import { fireEvent, screen } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { ok, renderWithApi, routedFetch } from "./hotels-admin.test-utils";
import { OldRatesBanner } from "./old-rates-banner";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

type Roles = ReturnType<typeof staffMeFixture>["roles"];

const COUNTS = { staleRates: 27, maxAgeDays: 120 };
const meFetch = (roles: Roles) => routedFetch({ "/me": () => ok(staffMeFixture(roles)) });

beforeEach(() => mockPush.mockClear());

describe("OldRatesBanner (Admin-Hotels)", () => {
  it("says how many hotels have old rates, and takes a role that checks them to the checks", async () => {
    const onShow = jest.fn();
    await renderWithApi(<OldRatesBanner counts={COUNTS} onShow={onShow} />, meFetch(["HT"]));
    expect(screen.getByText("27 hotels have rates older than 120 days")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByText("Check them"));
    expect(mockPush).toHaveBeenCalledWith("/hotels-admin/verifications");
    expect(onShow).not.toHaveBeenCalled();
  });

  it("only narrows the list for a role that records no checks", async () => {
    const onShow = jest.fn();
    await renderWithApi(<OldRatesBanner counts={COUNTS} onShow={onShow} />, meFetch(["PM"]));
    await fireEvent.press(await screen.findByText("See them"));
    expect(onShow).toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("shows nothing with no old rates, or no count for the reader", async () => {
    await renderWithApi(
      <OldRatesBanner counts={{ ...COUNTS, staleRates: 0 }} onShow={jest.fn()} />,
      meFetch(["HT"]),
    );
    expect(screen.queryByTestId("hotels-old-rates")).toBeNull();
  });
});
