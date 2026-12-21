import type { DocumentAdminDetail, DocumentAdminView } from "@ampm/core";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { meFixture, ok, renderWithApi, routedFetch, type FetchFn } from "./admin.test-utils";
import { DocumentsAdminScreen } from "./documents-admin-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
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
  it("lists every file with what it belongs to, who can open it and its open links", async () => {
    await renderWithApi(<DocumentsAdminScreen />, documentsFetch({ urls: [], posts: [] }));
    expect(await screen.findByText("Lake Palace fact sheet")).toBeOnTheScreen();
    expect(screen.getByText("Fact sheet. PDF, 2 KB, version 2")).toBeOnTheScreen();
    const table = within(screen.getByTestId("documents-table"));
    expect(table.getByText("Hotel")).toBeOnTheScreen();
    expect(table.getByText("Only the team")).toBeOnTheScreen();
    expect(table.getByText("1 open")).toBeOnTheScreen();
  });

  it("asks the server for the words typed", async () => {
    const seen: Seen = { urls: [], posts: [] };
    await renderWithApi(<DocumentsAdminScreen />, documentsFetch(seen));
    await screen.findByText("Lake Palace fact sheet");
    await fireEvent.changeText(screen.getByTestId("documents-search"), "lake");
    await waitFor(() =>
      expect(seen.urls.at(-1)).toBe("/documents-admin/documents?q=lake&limit=50"),
    );
  });

  it("asks the server for what the files belong to", async () => {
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

  it("says when there are no files, and when none of them match", async () => {
    await renderWithApi(<DocumentsAdminScreen />, documentsFetch({ urls: [], posts: [] }, []));
    expect(await screen.findByText("No files yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("documents-visibility"));
    await fireEvent.press(await screen.findByText("Guests"));
    expect(await screen.findByText("No files like that")).toBeOnTheScreen();
  });

  it("opens a file's links, and closes an open one after a second press", async () => {
    const seen: Seen = { urls: [], posts: [] };
    await renderWithApi(<DocumentsAdminScreen />, documentsFetch(seen));
    await fireEvent.press(await screen.findByText("Lake Palace fact sheet"));
    expect(await screen.findByText("Opened 1 of 3 times")).toBeOnTheScreen();
    expect(screen.getByText("Ran out")).toBeOnTheScreen();
    expect(screen.queryByTestId(`link-revoke-${EXPIRED_ID}`)).toBeNull();
    await fireEvent.press(screen.getByTestId(`link-revoke-${OPEN_ID}`));
    expect(seen.posts).toEqual([]);
    await fireEvent.press(screen.getByTestId(`link-revoke-confirm-${OPEN_ID}`));
    await waitFor(() =>
      expect(seen.posts).toEqual([`/documents-admin/documents/${DOC_ID}/links/${OPEN_ID}/revoke`]),
    );
    expect(await screen.findByText("Link closed")).toBeOnTheScreen();
  });
});
