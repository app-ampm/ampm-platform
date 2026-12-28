import { renderWithProviders, screen } from "../../test/render";
import { LeadContactCard } from "./lead-contact-card";
import { leadFixture } from "./sales.test-utils";

const CONFIRMED_AT = "2026-12-16T10:00:00Z";
const show = (lead: Parameters<typeof leadFixture>[0]) =>
  renderWithProviders(<LeadContactCard lead={leadFixture(lead)} />);

describe("LeadContactCard, what the lead proved is theirs (D-442)", () => {
  it("says nothing under an address nobody confirmed", async () => {
    await show({});
    expect(screen.getByLabelText("Mobile: +91 99110 23344")).toBeOnTheScreen();
    expect(screen.queryByText(/confirmed/)).toBeNull();
  });

  it("says it under the one a code went to alone", async () => {
    await show({ contactConfirmedAt: CONFIRMED_AT, contactConfirmedBy: "email" });
    expect(
      screen.getByLabelText("Email: rohit@example.com, They confirmed it with our code"),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText("Mobile: +91 99110 23344")).toBeOnTheScreen();
  });

  it("says one of the two was confirmed when the same code went to both", async () => {
    await show({ contactConfirmedAt: CONFIRMED_AT, contactConfirmedBy: "either" });
    expect(screen.getByText("They confirmed this or the mobile with our code")).toBeOnTheScreen();
  });
});
