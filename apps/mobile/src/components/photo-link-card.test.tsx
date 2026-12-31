import { fireEvent, renderWithProviders, screen } from "../test/render";
import { PhotoLinkCard } from "./photo-link-card";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

describe("PhotoLinkCard", () => {
  it("is one button that says all it shows, and opens its page", async () => {
    await renderWithProviders(
      <PhotoLinkCard
        photo="lake"
        title="Three hotels have old rates"
        detail="Last checked more than 90 days ago"
        href="/hotels-admin?freshness=stale"
      />,
    );
    await fireEvent.press(
      screen.getByRole("link", {
        name: "Three hotels have old rates. Last checked more than 90 days ago",
      }),
    );
    expect(mockPush).toHaveBeenCalledWith("/hotels-admin?freshness=stale");
  });

  it("takes its height from its cell, never a share of the page (the phone apps drew it blank)", async () => {
    await renderWithProviders(
      <PhotoLinkCard
        photo="lake"
        title="Two"
        detail="Old rates"
        href="/hotels-admin"
        testID="card"
      />,
    );
    const classes = String(screen.getByTestId("card").props.className).split(" ");
    expect(classes).toContain("grow");
    expect(classes).not.toContain("h-full");
  });
});
