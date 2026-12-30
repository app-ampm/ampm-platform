import { ACTIVATION_ERRORS, type InvitationPreview } from "@ampm/core";

import { failure, offlineFetch, ok, renderWithApi, type FetchFn } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { AmpmActivateScreen } from "./ampm-activate-screen";

/* An invitation that can't be read: what the link itself is refused for, and what may pass. */

jest.mock("expo-router", () => ({
  useLocalSearchParams: () => ({}),
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() }),
}));

const INVITED: InvitationPreview = { name: "Sana", email: "sana@ampm.example", userType: "staff" };
const EXPIRED = /invalid or has expired/;

async function open(first: FetchFn) {
  const wire = { fetch: first };
  await renderWithApi(<AmpmActivateScreen inviteToken="invite" />, (...asked) =>
    wire.fetch(...asked),
  );
  return wire;
}

describe("an invitation that can't be read", () => {
  it("says there is no signal, and opens it with another try", async () => {
    const wire = await open(offlineFetch);
    expect(await screen.findByText("No signal")).toBeOnTheScreen();
    expect(screen.queryByText(EXPIRED)).toBeNull();
    wire.fetch = async () => ok(INVITED);
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("header", { name: "Choose a password" })).toBeOnTheScreen();
  });

  it("offers another try while AMPM is being updated", async () => {
    await open(async () => failure("unavailable", 503));
    expect(await screen.findByRole("button", { name: "Try again" })).toBeOnTheScreen();
    expect(screen.queryByText(EXPIRED)).toBeNull();
  });

  it("says it has expired only when AMPM says so", async () => {
    await open(async () => failure("not_found", 404, ACTIVATION_ERRORS.invalidInvite));
    expect(await screen.findByText(EXPIRED)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
});
