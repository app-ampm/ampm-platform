import type { ClientFunction, FamilyFile, MeResponse } from "@ampm/core";

import {
  onWedding,
  OWN_WEDDING,
  OWN_WEDDING_DETAIL,
  SANGEET,
} from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";

/* Test fixtures for the files of a family's wedding (CP-38, D-339), and the API that answers for them. Names are made up. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000003a${last.padStart(4, "0")}`;

export const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const MENU: FamilyFile = {
  id: id("1"),
  source: "wedding",
  type: "menu",
  title: "Tasting menu",
  mimeType: "application/pdf",
  sizeBytes: 1_258_291,
  addedAt: "2026-12-20T06:30:00.000Z",
  addedBy: null,
  asks: null,
};
export const INVOICE: FamilyFile = {
  ...MENU,
  id: id("2"),
  source: "invoice",
  type: "invoice",
  title: "Invoice 014",
  asks: { amount: { minor: 125_000_000, currency: "INR" }, dueDate: "2027-01-04", isPaid: false },
};
export const OUR_LIST: FamilyFile = {
  ...MENU,
  id: id("3"),
  type: "guest_list",
  title: "Our side",
  mimeType: EXCEL,
  sizeBytes: 24_576,
  addedBy: "Ananya",
};
export const EVERY_FILE = [MENU, INVOICE, OUR_LIST] as const;

/** One whose timings AMPM has not shared. */
export const HALDI: ClientFunction = {
  ...SANGEET,
  id: id("51"),
  type: { key: "haldi", name: "Haldi" },
  name: "Haldi",
  startTime: "10:00",
  endTime: null,
  sharedLines: 0,
};

export const FILES_PATH = `/projects/weddings/${OWN_WEDDING.id}/files`;
export const PROGRAMME_LINK = `/projects/weddings/${OWN_WEDDING.id}/programme/link`;
export const LINK_PATH = "/documents/links/abc";

export interface FilesShown {
  readonly me?: MeResponse;
  readonly files?: readonly FamilyFile[];
  readonly functions?: readonly ClientFunction[];
  readonly extra?: Readonly<Record<string, Handler>>;
}
export interface SentFile {
  readonly path: string;
  readonly query: Readonly<Record<string, string>>;
  readonly body: unknown;
}

const data =
  (value: unknown): Handler =>
  () =>
    jsonResponse({ data: value });

/** The API of a family with files to read, and everything the page sent to it. */
export function familyFilesApi({
  me = onWedding(ME_SUBSCRIBER),
  files = EVERY_FILE,
  functions = [HALDI, SANGEET],
  extra = {},
}: FilesShown = {}): { readonly fetch: typeof fetch; readonly sent: readonly SentFile[] } {
  const sent: SentFile[] = [];
  const link = data({ url: LINK_PATH, expiresAt: "2026-12-22T06:45:00.000Z" });
  const own = `/projects/weddings/${OWN_WEDDING.id}`;
  const api = portalApi(me, {
    "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
    [`GET ${own}`]: data(OWN_WEDDING_DETAIL),
    [`GET ${own}/functions`]: data({ items: functions }),
    [`GET ${FILES_PATH}`]: data({ items: files }),
    [`POST ${FILES_PATH}`]: data({ items: files }),
    [`POST ${PROGRAMME_LINK}`]: link,
    ...Object.fromEntries(files.map((file) => [`POST ${FILES_PATH}/${file.id}/link`, link])),
    ...extra,
  });
  const writingDown: typeof fetch = (input, init) => {
    if (init?.method === "POST") {
      const { pathname, searchParams } = new URL(
        input instanceof Request ? input.url : String(input),
      );
      const body: unknown = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
      sent.push({ path: pathname, query: Object.fromEntries(searchParams), body });
    }
    return api(input, init);
  };
  return { sent, fetch: writingDown };
}
