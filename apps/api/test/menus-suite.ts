import type { MenuDetail, MenuListItem, MenuVersion, MenuVersionCreateInput } from "@ampm/core";
import { expect } from "vitest";

import { startGuests, type GuestsSuite } from "./guests-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];
type Answer = Awaited<ReturnType<Call>>["body"];

export const PM = "local:pm";
export const SA = "local:admin";

/** Two courses of four dishes, one of them cooked in front of the guests. */
export const DINNER: MenuVersionCreateInput = {
  summary: "Rajasthani tasting menu",
  courses: [
    {
      name: "To start",
      dishes: [
        { name: "Paneer tikka", description: "Mint chutney", food: "veg" },
        { name: "Galouti kebab", food: "non_veg", isLiveCounter: true },
      ],
    },
    {
      name: "Sweet",
      dishes: [
        { name: "Ghevar with rabri", food: "veg", marks: ["contains_nuts"] },
        { name: "Kesar phirni", food: "veg", marks: ["jain"] },
      ],
    },
  ],
};

/** One version of one menu. */
interface VersionAt {
  readonly menuId: string;
  readonly versionId: string;
}

/** The guests suite with menus for its functions. */
export interface MenusSuite {
  readonly guests: GuestsSuite;
  readonly suite: WeddingsSuite;
  /** The Vendor Coordinator, on every wedding `wedding` makes. */
  readonly vc: Login;
  wedding(name: string): Promise<string>;
  /** One request to a wedding's menus, `path` being what follows `/menus`. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** One request of the family's to its wedding's menus. */
  own({ subject }: Login, projectId: string, path?: string): ReturnType<Call>;
  /** What a request that must succeed answers with. */
  ok(sent: ReturnType<Call>): Promise<Answer>;
  /** A menu of the Vendor Coordinator's for a function, with nothing in it yet. */
  begin(projectId: string, functionId: string, extra?: object): Promise<MenuDetail>;
  one(projectId: string, menuId: string, subject?: string): Promise<MenuDetail>;
  listed(projectId: string, subject?: string): Promise<MenuListItem[]>;
  /** The menu with its next version begun. */
  version(projectId: string, menuId: string, body?: object): Promise<MenuDetail>;
  share(projectId: string, at: VersionAt, body?: object): ReturnType<Call>;
  /** The next version of a menu, shown to the family. */
  shownAgain(projectId: string, menuId: string, body?: object): Promise<MenuDetail>;
  /** A menu whose first version is with the family. */
  shown(projectId: string, functionId: string, extra?: object): Promise<MenuDetail>;
  /** A new login of the family who may approve for this wedding. */
  approver(name: string, projectId: string): Promise<Login>;
  answer(who: Login, approvalId: string | null, body: object): ReturnType<Call>;
  /** A caterer AMPM offers the wedding, or took off it, by the id of its place on it. */
  caterer(projectId: string, name: string, isOff?: boolean): Promise<string>;
}

/** The newest version of a menu. */
export function newestOf({ versions }: MenuDetail): MenuVersion {
  const [version] = versions;
  if (!version) throw new Error("the menu has no version");
  return version;
}

/**
 * Starts the guests suite (`startGuests`) with what the suites of a wedding's menus share (D-378).
 *
 * @example
 * let menus: MenusSuite;
 * beforeAll(async () => (menus = await startMenus("E2E-Menus")));
 */
export async function startMenus(tag: string): Promise<MenusSuite> {
  const guests = await startGuests(tag);
  const { suite } = guests;
  const { call, prisma } = suite;
  const vc = await suite.staff("menus-vc", "vendor_coordinator");
  const ok: MenusSuite["ok"] = async (sent) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const at: MenusSuite["at"] = (subject, method, projectId, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/menus${path}`, body);
  const own: MenusSuite["own"] = ({ subject }, projectId, path = "") =>
    call(subject, "get", `/projects/weddings/${projectId}/menus${path}`);
  const mine = (method: Method, projectId: string, path?: string, body?: object) =>
    ok(at(vc.subject, method, projectId, path, body));

  const begin: MenusSuite["begin"] = (projectId, functionId, extra) =>
    mine("post", projectId, "", { title: "Dinner", functionId, serviceStyle: "buffet", ...extra });
  const version: MenusSuite["version"] = (projectId, menuId, body = DINNER) =>
    mine("post", projectId, `/${menuId}/versions`, body);
  const share: MenusSuite["share"] = (projectId, { menuId, versionId }, body = {}) =>
    at(PM, "post", projectId, `/${menuId}/versions/${versionId}/share`, body);
  const shownAgain: MenusSuite["shownAgain"] = async (projectId, menuId, body) => {
    const next = await version(projectId, menuId, body);
    return ok(share(projectId, { menuId, versionId: newestOf(next).id }));
  };

  return {
    guests,
    suite,
    vc,
    at,
    own,
    ok,
    begin,
    version,
    share,
    shownAgain,
    wedding: (name) => guests.guestWedding(name, vc),
    one: (projectId, menuId, subject = vc.subject) =>
      ok(at(subject, "get", projectId, `/${menuId}`)),
    listed: async (projectId, subject = vc.subject) =>
      (await ok(at(subject, "get", projectId))).items,
    shown: async (projectId, functionId, extra) =>
      shownAgain(projectId, (await begin(projectId, functionId, extra)).id),
    approver: async (name, projectId) => {
      const login = await suite.family(name, projectId);
      const { userId } = login;
      await prisma.projectMember.updateMany({ where: { userId }, data: { canApprove: true } });
      return login;
    },
    answer: ({ subject }, id, body) => call(subject, "post", `/approvals/${id}/decision`, body),
    caterer: async (projectId, name, isOff = false) => {
      const { id: categoryId } = await prisma.vendorCategory.findFirstOrThrow({
        where: { categoryKey: "catering" },
      });
      const vendor = await prisma.vendor.create({
        data: { name: `${tag} ${name}`, primaryCategoryId: categoryId },
      });
      const off = { status: "cancelled", cancelReason: "Fully booked" } as const;
      const place = { projectId, vendorId: vendor.id, categoryId, ...(isOff && off) };
      return (await prisma.vendorAssignment.create({ data: place })).id;
    },
  };
}
