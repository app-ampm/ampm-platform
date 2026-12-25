import type { ClientMenuDetail, ClientMenuItem, ClientMenuVersion, MeResponse } from "@ampm/core";

import { answered, APPROVAL, KABIR } from "../approvals/approvals.fixtures";
import { withGuests } from "../family-guests/family-guests.fixtures";
import { dishCount } from "../menus/menu-look";
import { OWN_WEDDING, SANGEET } from "../own-weddings/own-weddings.fixtures";
import { jsonResponse, ME_SUBSCRIBER, portalApi, type Handler } from "../portal/portal.fixtures";
import { writingDown, type Sent } from "../portal/sent.fixtures";
import { FIRST, SECOND } from "../wedding-menus/wedding-menus.test-utils";

/*
 * Test fixtures for what is served at a family's wedding (CP-34): a dinner at its second version that waits for them, a
 * brunch they agreed to, and the API that answers for them. Every name is made up.
 */

const id = (last: string): string => `018f0000-0000-7000-8000-000000e0${last.padStart(4, "0")}`;

const RITU = { id: id("d1"), name: "Ritu Rao" };

/** What waits for a yes by 29 December: three dishes marked, and one gone. */
const NOW_SHOWN: ClientMenuVersion = {
  id: id("12"),
  versionNumber: 2,
  status: "shared",
  summary: "The kadhi without onion.",
  shared: { at: "2026-12-20T06:30:00.000Z", by: RITU },
  answer: null,
  courses: SECOND,
};
const BEFORE: ClientMenuVersion = {
  ...NOW_SHOWN,
  id: id("11"),
  versionNumber: 1,
  status: "superseded",
  summary: null,
  shared: { at: "2026-12-10T06:30:00.000Z", by: RITU },
  answer: { at: "2026-12-12T06:30:00.000Z", by: KABIR, comment: "No onion, please" },
  courses: FIRST,
};

export const DINNER: ClientMenuDetail = {
  id: id("1"),
  title: "Sangeet dinner",
  function: {
    id: SANGEET.id,
    name: "Sangeet",
    typeKey: "sangeet",
    date: "2027-02-13",
    isOff: false,
  },
  serviceStyle: "mixed",
  standing: "waiting",
  changedAt: NOW_SHOWN.shared.at,
  versions: [NOW_SHOWN, BEFORE],
  coming: 236,
  approval: {
    ...APPROVAL,
    id: id("61"),
    recordType: "menu_version",
    recordId: NOW_SHOWN.id,
    title: "Sangeet dinner",
    hotel: null,
    opens: { entityType: "menu", entityId: id("1") },
  },
};

type Answered = "approved" | "revision_requested" | "rejected";

/** A menu once Kabir has answered its newest version, on 21 December. */
export function answeredMenu(
  menu: ClientMenuDetail,
  status: Answered,
  comment: string | null = null,
): ClientMenuDetail {
  const at = "2026-12-21T06:30:00.000Z";
  const [newest, ...before] = menu.versions;
  if (!newest) return menu;
  const version = { ...newest, status, answer: { at, by: KABIR, comment } };
  const answers = [answered({ decision: status, comment })];
  return {
    ...menu,
    standing: status === "approved" ? "approved" : "in_progress",
    changedAt: at,
    versions: [version, ...before],
    approval: menu.approval && {
      ...menu.approval,
      status,
      answers,
      decidedAt: at,
      canDecide: false,
    },
  };
}

/** Settled at its first version, for another function. */
export const BRUNCH: ClientMenuDetail = answeredMenu(
  {
    ...DINNER,
    id: id("2"),
    title: "Haldi brunch",
    function: { ...DINNER.function, id: id("f2"), name: "Haldi", typeKey: "haldi" },
    versions: [{ ...NOW_SHOWN, id: id("21"), versionNumber: 1, summary: null, courses: FIRST }],
    coming: null,
  },
  "approved",
);

/** For a function that no longer goes ahead: nothing is asked about it any more. */
export const CALLED_OFF: ClientMenuDetail = {
  ...DINNER,
  id: id("3"),
  title: "Pool party",
  function: { ...DINNER.function, id: id("f3"), name: "Pool party", isOff: true },
  standing: "in_progress",
};
export const EVERY_MENU = [DINNER, BRUNCH] as const;

/** A menu as the list shows it. */
export function listedMenu(menu: ClientMenuDetail): ClientMenuItem {
  const { versions, approval, coming: _coming, ...item } = menu;
  const [newest] = versions;
  if (!newest) throw new Error("A family sees no menu without a version");
  const { courses, ...current } = newest;
  const answerBy = approval?.answerBy ?? APPROVAL.answerBy;
  return { ...item, current: { ...current, answerBy, dishCount: dishCount(courses) } };
}

export const MENUS_PATH = `/projects/weddings/${OWN_WEDDING.id}/menus`;
export const menuPath = ({ id: own }: Pick<ClientMenuDetail, "id">): string =>
  `${MENUS_PATH}/${own}`;

export interface MenusShown {
  readonly me?: MeResponse;
  readonly menus?: readonly ClientMenuDetail[];
  readonly extra?: Readonly<Record<string, Handler>>;
}

const data =
  (value: unknown): Handler =>
  () =>
    jsonResponse({ data: value });

/** What a menu's own page reads, and the answer to theirs. */
const ofMenu = (menu: ClientMenuDetail): [string, Handler][] => {
  const { approval } = menu;
  const read: [string, Handler] = [`GET ${menuPath(menu)}`, data(menu)];
  return approval ? [read, [`POST /approvals/${approval.id}/decision`, data(approval)]] : [read];
};

/** The API of a family with menus to read, and everything the screen sent to it. */
export const familyMenusApi = ({
  me = withGuests(ME_SUBSCRIBER),
  menus = EVERY_MENU,
  extra = {},
}: MenusShown = {}): { readonly fetch: typeof fetch; readonly sent: readonly Sent[] } =>
  writingDown(
    portalApi(me, {
      "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
      "GET /approvals": data({ items: [], nextCursor: null }),
      [`GET ${MENUS_PATH}`]: data({ items: menus.map(listedMenu) }),
      ...Object.fromEntries(menus.flatMap(ofMenu)),
      ...extra,
    }),
  );
