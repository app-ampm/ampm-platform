import type { DocumentAdminDetail, DocumentAdminView } from "@ampm/core";

import { fireEvent, screen, waitFor } from "../../test/render";
import { meFixture, ok, renderWithApi, routedFetch, type FetchFn } from "./admin.test-utils";
import { DocumentsAdminScreen } from "./documents-admin-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1280, height: 900, scale: 2, fontScale: 1 }),
}));

const DOC_ID = "018f0000-0000-7000-8000-0000000e0001";
const OPEN_ID = "018f0000-0000-7000-8000-0000000e0002";
const EXPIRED_ID = "018f0000-0000-7000-8000-0000000e0003";
const OWNER_ID = "018f0000-0000-7000-8000-0000000e0009";

const DOCUMENT: DocumentAdminView = {
  id: DOC_ID,
  title: "Lake Palace fact sheet",
  documentType: "fact_sheet",
  ownerType: "hotel",
  ownerId: OWNER_ID,
  mimeType: "application/pdf",
  sizeBytes: 2048,
  versionNumber: 2,
  visibility: "internal",
  createdAt: "2026-12-10T09:00:00Z",
  activeLinks: 1,
};

const LINK = {
  createdAt: "2026-12-18T09:00:00Z",
  expiresAt: "2026-12-18T09:15:00Z",
  maxDownloads: 3,
  revokedAt: null,
};

const DETAIL: DocumentAdminDetail = {
  document: DOCUMENT,
  links: [
    { ...LINK, id: OPEN_ID, downloadCount: 1, status: "active" },
    { ...LINK, id: EXPIRED_ID, downloadCount: 0, status: "expired" },
  ],
};

interface Seen {
  readonly urls: string[];
  readonly posts: string[];
}

function documentsFetch(seen: Seen, items: DocumentAdminView[] = [DOCUMENT]): FetchFn {
  const routes = routedFetch({
    "/me": () => ok(meFixture(["SA"])),
    "/documents-admin/documents": () => ok({ items, nextCursor: null }),
    [`/documents-admin/documents/${DOC_ID}`]: () => ok(DETAIL),
    [`/documents-admin/documents/${DOC_ID}/links/${OPEN_ID}/revoke`]: () =>
      ok({ ...DETAIL.links[0], status: "revoked", revokedAt: "2026-12-18T09:05:00Z" }),
  });
  return (input, init) => {
    const url = String(input);
    if (url.includes("/documents-admin/")) {
      (init?.method === "POST" ? seen.posts : seen.urls).push(
        url.slice(url.indexOf("/documents-admin/")),
      );
    }
    return routes(input, init);
  };
}

describe("DocumentsAdminScreen (TW-44, D-238)", () => {
  it("lists every file with its owner, visibility and open links", async () => {
    await renderWithApi(<DocumentsAdminScreen />, documentsFetch({ urls: [], posts: [] }));
    expect(await screen.findByText("Lake Palace fact sheet")).toBeOnTheScreen();
    expect(screen.getByText("Fact sheet · PDF · 2 KB · version 2")).toBeOnTheScreen();
    expect(screen.getByText("Hotel")).toBeOnTheScreen();
    expect(screen.getByText("1 open link")).toBeOnTheScreen();
  });

  it("asks the server for the chosen owner", async () => {
    const seen: Seen = { urls: [], posts: [] };
    await renderWithApi(<DocumentsAdminScreen />, documentsFetch(seen));
    await screen.findByText("Lake Palace fact sheet");
    await fireEvent.press(screen.getByTestId("documents-owner"));
    await fireEvent.press(await screen.findByText("Service agreement"));
    await waitFor(() =>
      expect(seen.urls.at(-1)).toBe(
        "/documents-admin/documents?ownerType=service_agreement&limit=50",
      ),
    );
  });

  it("says when nothing matches the filters", async () => {
    await renderWithApi(<DocumentsAdminScreen />, documentsFetch({ urls: [], posts: [] }, []));
    expect(await screen.findByText("No files yet")).toBeOnTheScreen();
  });

  it("opens a file's links and revokes an open one after a second tap", async () => {
    const seen: Seen = { urls: [], posts: [] };
    await renderWithApi(<DocumentsAdminScreen />, documentsFetch(seen));
    await fireEvent.press(await screen.findByText("Lake Palace fact sheet"));
    expect(await screen.findByText("1 of 3 downloads")).toBeOnTheScreen();
    expect(screen.getByText("Expired")).toBeOnTheScreen();
    expect(screen.queryByTestId(`link-revoke-${EXPIRED_ID}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`link-revoke-${OPEN_ID}`));
    expect(seen.posts).toEqual([]);
    await fireEvent.press(screen.getByTestId(`link-revoke-confirm-${OPEN_ID}`));
    await waitFor(() =>
      expect(seen.posts).toEqual([`/documents-admin/documents/${DOC_ID}/links/${OPEN_ID}/revoke`]),
    );
  });
});
