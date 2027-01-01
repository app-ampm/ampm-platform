import type { LegalDocumentAdminList, LegalDocumentAdminView } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { meFixture, ok, renderWithApi, routedFetch, type FetchFn } from "./admin.test-utils";
import { LegalTextsScreen } from "./legal-texts-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const IN_FORCE_ID = "018f0000-0000-7000-8000-0000000e0001";
const DRAFT_ID = "018f0000-0000-7000-8000-0000000e0002";
const OLD_ID = "018f0000-0000-7000-8000-0000000e0003";

function document(overrides: Partial<LegalDocumentAdminView>): LegalDocumentAdminView {
  return {
    id: IN_FORCE_ID,
    kind: "privacy",
    version: "2027-01",
    body: "## Who we are\nAMPM plans weddings.\n\n- your name",
    status: "published",
    inForce: true,
    createdByName: "Asha Rao",
    publishedByName: "Asha Rao",
    publishedAt: "2027-01-02T10:00:00.000Z",
    updatedAt: "2027-01-02T10:00:00.000Z",
    ...overrides,
  };
}

const LIST: LegalDocumentAdminList = {
  items: [
    document({
      id: DRAFT_ID,
      version: "2027-02",
      status: "draft",
      inForce: false,
      publishedByName: null,
      publishedAt: null,
      updatedAt: "2027-01-05T10:00:00.000Z",
    }),
    document({}),
    document({
      id: OLD_ID,
      version: "2026-12",
      inForce: false,
      publishedAt: "2026-12-01T10:00:00.000Z",
    }),
  ],
  consentVersions: { privacy: "2027-01", terms: "2026-10" },
};

interface Sent {
  readonly path: string;
  readonly method: string | undefined;
  readonly body: unknown;
}

function legalFetch(sent: Sent[], roles: ("SA" | "FA")[] = ["SA"]): FetchFn {
  const capture = (path: string, answer: unknown) => (init: RequestInit | undefined) => {
    if (init?.method && init.method !== "GET") {
      sent.push({ path, method: init.method, body: JSON.parse(String(init.body ?? "null")) });
    }
    return ok(answer);
  };
  const draft = LIST.items[0];
  return routedFetch({
    "/me": () => ok(meFixture(roles)),
    "/me/legal-consent": () =>
      ok({
        privacyVersion: "2027-01",
        termsVersion: "2026-10",
        acceptedPrivacyVersion: "2027-01",
        acceptedTermsVersion: "2026-10",
        required: false,
      }),
    "/admin/legal-documents": (init: RequestInit | undefined) =>
      init?.method === "POST" ? capture("create", { ...draft, kind: "terms" })(init) : ok(LIST),
    [`/admin/legal-documents/${DRAFT_ID}`]: capture("update", draft),
    [`/admin/legal-documents/${DRAFT_ID}/publish`]: capture("publish", {
      ...draft,
      status: "published",
      inForce: true,
    }),
  });
}

describe("LegalTextsScreen (D-242)", () => {
  it("shows the privacy notice on the website, the next version and the earlier ones", async () => {
    await renderWithApi(<LegalTextsScreen />, legalFetch([]));
    const panel = within(await screen.findByTestId("legal-text-in-force"));
    expect(
      panel.getByText("Version 2027-01, published on 2 January 2027 by Asha Rao"),
    ).toBeOnTheScreen();
    expect(screen.getByText("Version 2027-02, last changed on 5 January 2027")).toBeOnTheScreen();
    expect(
      screen.getByText("Version 2026-12, published on 1 December 2026 by Asha Rao"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("legal-text-read"));
    expect(screen.getByText("Who we are")).toBeOnTheScreen();
    expect(screen.getByText("•  your name")).toBeOnTheScreen();
  });

  it("says what the website shows while a text is unpublished, and starts its first draft", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<LegalTextsScreen />, legalFetch(sent));
    await fireEvent.press(await screen.findByTestId("legal-text-row-terms"));
    const panel = within(screen.getByTestId("legal-text-panel-terms"));
    expect(
      panel.getByText("Nothing here yet. The website says AMPM publishes this text before launch."),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("legal-text-new"));
    await fireEvent.press(screen.getByTestId("legal-text-save"));
    expect(screen.getByText("Give the version a name, such as 2027-01")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("legal-text-version"), " 2027-01 ");
    await fireEvent.changeText(screen.getByTestId("legal-text-body"), "## Using AMPM\nBe kind.");
    await fireEvent.press(screen.getByText("How it looks"));
    expect(screen.getByText("Using AMPM")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("legal-text-save"));
    await waitFor(() =>
      expect(sent).toEqual([
        {
          path: "create",
          method: "POST",
          body: { kind: "terms", version: "2027-01", body: "## Using AMPM\nBe kind." },
        },
      ]),
    );
  });

  it("warns that everyone is asked again before publishing a privacy notice", async () => {
    const sent: Sent[] = [];
    await renderWithApi(<LegalTextsScreen />, legalFetch(sent));
    await fireEvent.press(await screen.findByTestId("legal-text-publish"));
    expect(
      screen.getByText(
        "Version 2027-02 goes on the website straight away. Everyone who signs in, you included, is asked to say yes to it before they go on.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("legal-text-publish-confirm-confirm"));
    await waitFor(() => expect(sent).toEqual([{ path: "publish", method: "POST", body: null }]));
  });

  it("lets Finance read without drafting or publishing", async () => {
    await renderWithApi(<LegalTextsScreen />, legalFetch([], ["FA"]));
    expect(
      await screen.findByText("Version 2027-02, last changed on 5 January 2027"),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("legal-text-publish")).toBeNull();
    expect(screen.queryByTestId("legal-text-edit")).toBeNull();
  });
});
