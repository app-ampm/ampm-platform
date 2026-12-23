import type { MeResponse, WeddingFile, WeddingFileVersion } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { WEDDING_ID, weddingsApi, type WeddingsApi } from "../weddings/weddings.test-utils";

/*
 * Test helpers for the files of a wedding (D-339): one the family has, one only the team sees, one whose newer version
 * they haven't, one they sent, and two on records, with the API that answers for them. Tests only; names are made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000039${suffix}`;

export const FILES = `/projects-admin/weddings/${WEDDING_ID}/files`;

export const copyFixture = (overrides: Partial<WeddingFileVersion> = {}): WeddingFileVersion => ({
  id: id("0001"),
  versionNumber: 1,
  title: "Sangeet floor plan",
  mimeType: "application/pdf",
  sizeBytes: 1_258_291,
  addedAt: "2026-11-02T06:30:00.000Z",
  addedBy: "Priya Nair",
  ...overrides,
});
export const fileFixture = (overrides: Partial<WeddingFile> = {}): WeddingFile => ({
  ...copyFixture(),
  source: "wedding",
  type: "floor_plan",
  byFamily: false,
  about: null,
  familyVersion: null,
  earlier: [],
  ...overrides,
});

export const TEAM_ONLY_PLAN = fileFixture();
export const SHARED_MENU = fileFixture({
  id: id("0002"),
  title: "Tasting menu",
  type: "menu",
  familyVersion: 1,
});
export const FIRST_SEATING = copyFixture({ id: id("0031"), title: "Seating" });
/** The family has the version before it. */
export const NEWER_SEATING = fileFixture({
  id: id("0003"),
  title: "Seating",
  versionNumber: 2,
  familyVersion: 1,
  earlier: [FIRST_SEATING],
});
export const GUEST_LIST = fileFixture({
  id: id("0004"),
  title: "Our side",
  type: "guest_list",
  mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  addedBy: "Rhea Sharma",
  byFamily: true,
  familyVersion: 1,
});
export const HOTEL_CONTRACT = fileFixture({
  id: id("0005"),
  title: "Rooms and the Sangeet",
  source: "contract",
  type: "contract",
  about: "Raj Niwas Palace",
});
export const INVOICE = fileFixture({
  id: id("0006"),
  title: "Invoice 014",
  source: "invoice",
  type: "invoice",
  addedBy: null,
  familyVersion: 1,
});
export const EVERY = [
  TEAM_ONLY_PLAN,
  SHARED_MENU,
  NEWER_SEATING,
  GUEST_LIST,
  HOTEL_CONTRACT,
  INVOICE,
] as const;

export const LINK_PATH = "/documents/links/abc";
const LINK = { url: LINK_PATH, expiresAt: "2026-11-06T06:45:00.000Z" };

/** The API for a wedding's files: a change answers with the list as it stands, or with `after` where it is given. */
export function filesApi(
  me: MeResponse,
  files: readonly WeddingFile[] = EVERY,
  { after = files, routes = {} }: FilesAnswers = {},
): WeddingsApi {
  const list = (): Response => ok({ items: files });
  const changed = (): Response => ok({ items: after });
  const ofCopy = (copyId: string): [string, Route][] => [
    [`${FILES}/${copyId}`, changed],
    [`${FILES}/${copyId}/share`, changed],
    [`${FILES}/${copyId}/take-back`, changed],
    [`${FILES}/${copyId}/link`, () => ok(LINK)],
  ];
  const copies = files.flatMap((file) => [file.id, ...file.earlier.map((copy) => copy.id)]);
  return weddingsApi(me, {
    [FILES]: (init) => (init?.method === "POST" ? changed() : list()),
    ...Object.fromEntries(copies.flatMap(ofCopy)),
    ...routes,
  });
}

export interface FilesAnswers {
  readonly after?: readonly WeddingFile[];
  readonly routes?: Readonly<Record<string, Route>>;
}
