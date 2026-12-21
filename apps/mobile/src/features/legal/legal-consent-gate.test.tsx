import type { LegalConsentStatus } from "@ampm/core";
import { LEGAL_CONSENT_STALE } from "@ampm/core";
import { Linking } from "react-native";

import { authFetch, ok, refused, renderWithApi } from "@/features/auth/auth.test-utils";
import { fireEvent, screen, waitFor } from "@/test/render";
import { Text } from "@ampm/ui";

import { LegalConsentGate } from "./legal-consent-gate";

const mockSignedIn = { current: true };
jest.mock("@/lib/session", () => ({
  useIsSignedIn: () => mockSignedIn.current,
  getAccessToken: () => "token",
}));
const mockSignOut = jest.fn();
jest.mock("@/navigation/sign-out", () => ({ useSignOut: () => mockSignOut }));

const NEVER: LegalConsentStatus = {
  privacyVersion: "2026-10",
  termsVersion: "2026-10",
  acceptedPrivacyVersion: null,
  acceptedTermsVersion: null,
  required: true,
};
const ACCEPTED: LegalConsentStatus = {
  ...NEVER,
  acceptedPrivacyVersion: "2026-10",
  acceptedTermsVersion: "2026-10",
  required: false,
};

async function renderGate(api: ReturnType<typeof authFetch>) {
  await renderWithApi(
    <LegalConsentGate>
      <Text>The app</Text>
    </LegalConsentGate>,
    api.fetch,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSignedIn.current = true;
});

describe("the legal consent gate (D-231)", () => {
  it("lets a signed-out visitor straight through, asking nothing", async () => {
    mockSignedIn.current = false;
    const api = authFetch({});
    await renderGate(api);
    expect(screen.getByText("The app")).toBeOnTheScreen();
    expect(api.calls).toEqual([]);
  });

  it("asks someone who never accepted, holding the gold action until the tick, then opens", async () => {
    const api = authFetch({
      "/me/legal-consent": (body) => ok(body ? ACCEPTED : NEVER),
    });
    await renderGate(api);
    expect(await screen.findByRole("header", { name: "Before you continue" })).toBeOnTheScreen();
    expect(screen.queryByText("The app")).toBeNull();
    const accept = screen.getByRole("button", { name: "Accept and continue" });
    expect(accept.props.accessibilityState).toMatchObject({ disabled: true });

    await fireEvent.press(
      screen.getByRole("checkbox", {
        name: "I have read and accept the privacy notice and the terms",
      }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Accept and continue" }));
    expect(await screen.findByText("The app")).toBeOnTheScreen();
    expect(api.calls.at(-1)).toEqual({
      path: "/me/legal-consent",
      body: { privacyVersion: "2026-10", termsVersion: "2026-10" },
    });
  });

  it("says what changed when a version moved on, and opens each text in the browser", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const api = authFetch({
      "/me/legal-consent": () => ok({ ...ACCEPTED, termsVersion: "2027-01", required: true }),
    });
    await renderGate(api);
    expect(
      await screen.findByRole("header", { name: "We’ve updated our terms" }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Terms (version 2027-01)" }));
    expect(openURL).toHaveBeenCalledWith("http://localhost:3417/terms");
    openURL.mockRestore();
  });

  it("shows the API's words when the versions changed while the card was open", async () => {
    const api = authFetch({
      "/me/legal-consent": (body) =>
        body ? refused("conflict", LEGAL_CONSENT_STALE, 409) : ok(NEVER),
    });
    await renderGate(api);
    await fireEvent.press(
      await screen.findByRole("checkbox", {
        name: "I have read and accept the privacy notice and the terms",
      }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Accept and continue" }));
    expect(await screen.findByText(LEGAL_CONSENT_STALE)).toBeOnTheScreen();
  });

  it("goes on to the app when it cannot read the status", async () => {
    const offline = authFetch({});
    await renderGate(offline);
    expect(await screen.findByText("The app")).toBeOnTheScreen();
  });

  it("signs out from the card", async () => {
    const api = authFetch({ "/me/legal-consent": () => ok(NEVER) });
    await renderGate(api);
    await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalled());
  });
});
