import { fireEvent, renderWithProviders, screen } from "../test/render";
import { ArchLinkCard } from "./arch-link-card";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

describe("ArchLinkCard", () => {
  it("is one button that says all it shows, and opens its page", async () => {
    await renderWithProviders(
      <ArchLinkCard
        scene="aravalli"
        title="Three hotels have old rates"
        detail="Last checked more than 90 days ago"
        href="/hotels-admin?freshness=stale"
      />,
    );
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Three hotels have old rates. Last checked more than 90 days ago",
      }),
    );
    expect(mockPush).toHaveBeenCalledWith("/hotels-admin?freshness=stale");
  });
});
