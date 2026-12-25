import type {
  MenuCourses,
  MenuDetail,
  MenuDish,
  MenuListItem,
  MenuNumbers,
  MenuVersion,
  MeResponse,
} from "@ampm/core";
import { currentVersionOf } from "@ampm/policy";

import { ok, type Route } from "../../test/api";
import { BUDGET, budgetOf, FLOWERS, rupees } from "../wedding-budget/wedding-budget.test-utils";
import {
  ALL,
  BRUNCH,
  FUNCTIONS,
  HALDI,
  ON_IT,
  PHERAS,
  SANGEET,
} from "../wedding-functions/wedding-functions.test-utils";
import {
  NOT_SENT,
  TURNED_DOWN,
  WAITING,
  WEDDING_VENDORS,
} from "../wedding-vendors/wedding-vendors.test-utils";
import {
  PRIYA_ID,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for what a wedding's guests will eat (D-379): a dinner with the family whose second version changes three
 * dishes, one they agreed to, one only the team sees, one nobody has written and one put away, with the API that answers
 * for them. Tests only; every name is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000040${suffix}`;

export const MENUS = `/projects-admin/weddings/${WEDDING_ID}/menus`;
export const NEW_ID = id("0003");
export const STARTED_ID = id("0103");
const RITU = { id: id("0201"), name: "Ritu Rao" };
const RHEA = { id: id("0202"), name: "Rhea Sharma" };
const NOTED_AT = "2026-11-05T06:30:00.000Z";
/** The vendor of the wedding who cooks, and the line it is paid from. */
export const CATERER = NOT_SENT;
export const LINE = FLOWERS;

export const dish = (name: string, more: Partial<MenuDish> = {}): MenuDish => ({
  name,
  description: null,
  food: "veg",
  marks: [],
  isLiveCounter: false,
  ...more,
});

export const FIRST: MenuCourses = [
  { name: "To start", dishes: [dish("Paneer tikka", { description: "Mint chutney" })] },
  {
    name: "Dinner",
    dishes: [
      dish("Laal maas", { description: "Mathania chilli", food: "non_veg" }),
      dish("Kadhi pakora"),
      dish("Naan"),
    ],
  },
  { name: "Sweet", dishes: [dish("Jalebi"), dish("Kulfi", { marks: ["contains_nuts"] })] },
];
/** The kadhi changed, a counter came, and malpua took the jalebi's place. */
export const SECOND: MenuCourses = [
  {
    name: "To start",
    dishes: [
      dish("Paneer tikka", { description: "Mint chutney" }),
      dish("Pani puri", { isLiveCounter: true }),
    ],
  },
  {
    name: "Dinner",
    dishes: [
      dish("Laal maas", { description: "Mathania chilli", food: "non_veg" }),
      dish("Kadhi pakora", { description: "No onion or garlic", marks: ["jain"] }),
      dish("Naan"),
    ],
  },
  { name: "Sweet", dishes: [dish("Malpua"), dish("Kulfi", { marks: ["contains_nuts"] })] },
];

/** A draft with a line about it, unless told otherwise. */
export const versionFixture = (overrides: Partial<MenuVersion> = {}): MenuVersion => ({
  id: id("0101"),
  versionNumber: 1,
  status: "draft",
  summary: "Royal Rajasthani.",
  shared: null,
  approvalId: null,
  answerBy: null,
  answer: null,
  courses: FIRST,
  updatedAt: NOTED_AT,
  ...overrides,
});

const shownOn = (at: string): Partial<MenuVersion> => ({
  shared: { at, by: RITU },
  approvalId: id("0401"),
  answerBy: "2026-11-13",
});
export const answered = (
  status: MenuVersion["status"],
  comment: string | null = null,
): Partial<MenuVersion> => ({
  ...shownOn("2026-11-01T06:30:00.000Z"),
  status,
  answer: { at: "2026-11-04T06:30:00.000Z", by: RHEA, comment },
});

export const NUMBERS: MenuNumbers = {
  invited: 312,
  coming: 251,
  maybe: 9,
  noReply: 41,
  diets: [
    { diet: "veg", guests: 180 },
    { diet: "non_veg", guests: 60 },
    { diet: "jain", guests: 11 },
  ],
  children: 14,
  infants: 2,
};

const functionOf = ({ id: at, name, type, functionDate }: typeof SANGEET) => ({
  id: at,
  name,
  typeKey: type.key,
  date: functionDate,
  isOff: false,
});

export const menuFixture = (overrides: Partial<MenuDetail> = {}): MenuDetail => ({
  id: id("0001"),
  title: "Wedding dinner",
  function: functionOf(PHERAS),
  serviceStyle: "mixed",
  cook: { by: "vendor", vendor: { id: CATERER.id, name: CATERER.vendor.name } },
  price: { plate: rupees(3400), line: { id: LINE.id, title: LINE.title } },
  numbers: NUMBERS,
  status: "review",
  isShownToFamily: true,
  updatedAt: NOTED_AT,
  versions: [
    versionFixture({
      ...shownOn("2026-11-06T04:30:00.000Z"),
      id: id("0102"),
      versionNumber: 2,
      status: "shared",
      summary: "No onion or garlic in the kadhi.",
      courses: SECOND,
    }),
    versionFixture(answered("superseded", "No onion in the kadhi, please")),
  ],
  ...overrides,
});

const ofTheTeam = { status: "draft", isShownToFamily: false } as const;
export const WITH_FAMILY = menuFixture();
export const AGREED = menuFixture({
  id: id("0002"),
  title: "Haldi lunch",
  function: functionOf(HALDI),
  serviceStyle: "buffet",
  cook: { by: "hotel" },
  status: "approved",
  versions: [versionFixture(answered("approved"))],
});
export const DRAFTED = menuFixture({
  ...ofTheTeam,
  id: id("0004"),
  title: "Sangeet dinner",
  function: functionOf(SANGEET),
  versions: [versionFixture()],
});
export const NOT_WRITTEN = menuFixture({
  ...ofTheTeam,
  id: id("0005"),
  title: "Late snacks",
  function: functionOf(SANGEET),
  cook: { by: "hotel" },
  price: { plate: null, line: null },
  versions: [],
});
export const FOR_NOTHING = menuFixture({
  ...ofTheTeam,
  id: id("0007"),
  title: "Farewell brunch",
  function: { ...functionOf(BRUNCH), isOff: true },
  numbers: null,
  versions: [versionFixture()],
});
export const AWAY = menuFixture({
  id: id("0006"),
  title: "The first dinner",
  status: "closed",
  isShownToFamily: false,
  versions: [versionFixture({ ...answered("withdrawn"), answer: null })],
});
export const EVERY = [WITH_FAMILY, AGREED, DRAFTED, NOT_WRITTEN, AWAY] as const;

/** A menu as the list shows it. */
export function listed({ versions, ...menu }: MenuDetail): MenuListItem {
  const newest = currentVersionOf(versions);
  if (!newest) return { ...menu, current: null };
  const { courses, updatedAt: _at, ...version } = newest;
  const dishCount = courses.reduce((sum, { dishes }) => sum + dishes.length, 0);
  return { ...menu, current: { ...version, dishCount } };
}

const BOTH: Partial<MeResponse> = { features: ["weddings", "guests"] };
/** Someone of the wedding's team once both switches are on. */
export const teamMe = (role: MeResponse["roles"][number]): MeResponse =>
  weddingsMe([role], { ...ON_IT, ...BOTH });
/** The wedding's own Project Manager. */
export const leadMe = (): MeResponse => {
  const me = teamMe("PM");
  return { ...me, principal: { ...me.principal, userId: PRIYA_ID, name: "Priya Manager" } };
};

/** The API for a wedding's menus: a new one has no version, and a started version is its next. */
export function menusApi(
  me: MeResponse,
  menus: readonly MenuDetail[] = EVERY,
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const ofMenu = (menu: MenuDetail): [string, Route][] => {
    const own = `${MENUS}/${menu.id}`;
    const next = Math.max(0, ...menu.versions.map((each) => each.versionNumber)) + 1;
    const started = versionFixture({ id: STARTED_ID, versionNumber: next });
    return [
      [own, (init) => ok(init?.method === "DELETE" ? { id: menu.id } : menu)],
      [`${own}/close`, () => ok({ ...menu, status: "closed" })],
      [`${own}/reopen`, () => ok({ ...menu, status: "draft" })],
      [`${own}/versions`, () => ok({ ...menu, versions: [started, ...menu.versions] })],
      ...menu.versions.flatMap(({ id: versionId }) =>
        ["", "/share", "/withdraw"].map((path): [string, Route] => [
          `${own}/versions/${versionId}${path}`,
          () => ok(menu),
        ]),
      ),
    ];
  };
  return weddingsApi(me, {
    [MENUS]: (init) =>
      ok(
        init?.method === "POST"
          ? menuFixture({ id: NEW_ID, versions: [] })
          : { items: menus.map(listed) },
      ),
    [FUNCTIONS]: () => ok({ items: ALL }),
    [WEDDING_VENDORS]: () => ok({ items: [CATERER, WAITING, TURNED_DOWN], approvers: [] }),
    [BUDGET]: () => ok(budgetOf([LINE])),
    ...Object.fromEntries(menus.flatMap(ofMenu)),
    ...routes,
  });
}
