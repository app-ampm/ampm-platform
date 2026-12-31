import { screen } from "../../test/render";
import { LeadAboutPanel } from "./lead-about-panel";
import { leadFixture, ok, renderWithApi, routedFetch, staffMeFixture } from "./sales.test-utils";

const CONFIRMED_AT = "2026-12-16T10:00:00Z";
const show = (lead: Parameters<typeof leadFixture>[0]) =>
  renderWithApi(
    <LeadAboutPanel lead={leadFixture(lead)} />,
    routedFetch({ "/me": () => ok(staffMeFixture()) }),
  );

describe("LeadAboutPanel, what the lead proved is theirs (D-442)", () => {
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

describe("LeadAboutPanel, who looks after them", () => {
  it("says it while the lead is open, also that nobody does", async () => {
    await show({ ownerName: "Sana Verma" });
    expect(screen.getByLabelText("Looked after by: Sana Verma")).toBeOnTheScreen();
    await screen.unmount();
    await show({});
    expect(screen.getByLabelText("Looked after by: Nobody yet")).toBeOnTheScreen();
  });

  it("says nothing of it once a lead nobody had has closed", async () => {
    await show({ status: "closed" });
    expect(screen.getByLabelText("News from us: Said no")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Looked after by/)).toBeNull();
  });
});
