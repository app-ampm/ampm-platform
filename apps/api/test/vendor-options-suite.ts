import type { ClientVendorOption, VendorOptionItem } from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { DAY } from "./functions-suite.js";
import { PM, startVendors, type VendorsSuite } from "./vendors-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };
export const SCOPE = "Two photographers for the three days, and an album";

/** The vendors suite with weddings to offer them to. */
export interface VendorOptionsSuite {
  readonly vendors: VendorsSuite;
  readonly suite: WeddingsSuite;
  /** The Vendor Coordinator's subject. */
  readonly vc: string;
  /** A wedding of the seeded Project Manager's, from the 20th to the 22nd. */
  wedding(name: string, extra?: object): Promise<string>;
  /** A function on the middle day, or another. */
  event(projectId: string, name: string, functionDate?: string): Promise<string>;
  /** One request to a wedding's vendors, `path` being what follows `/vendors`. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** Asks to offer photographers, as the Vendor Coordinator unless told otherwise. */
  tryOffer(
    projectId: string,
    vendorIds: readonly string[],
    extra?: object,
    subject?: string,
  ): ReturnType<Call>;
  offer(
    projectId: string,
    vendorIds: readonly string[],
    extra?: object,
  ): Promise<VendorOptionItem[]>;
  send(projectId: string, optionIds: readonly string[], subject?: string): ReturnType<Call>;
  /** A new vendor offered to the wedding and shown to its family. */
  sent(projectId: string, name: string, extra?: object): Promise<VendorOptionItem>;
  /** The wedding's vendors as the team reads them. */
  list(subject: string, projectId: string): Promise<VendorOptionItem[]>;
  one(projectId: string, optionId: string): Promise<VendorOptionItem>;
  /** A new login of the family who may approve for these weddings. */
  approver(name: string, ...projectIds: readonly string[]): Promise<Login>;
  theirs(who: Login, projectId: string): Promise<ClientVendorOption[]>;
  answer(who: Login, projectId: string, optionId: string, body: object): ReturnType<Call>;
  /** One request to a family's own vendors, `path` being what follows `/vendors`. */
  own(who: Login, method: Method, projectId: string, path: string, body?: object): ReturnType<Call>;
  /** The notices of one kind a person had in the app about a record. */
  notices(recipientId: string, templateKey: string, entityId: string): Promise<number>;
  onBehalf(subject: string, projectId: string, optionId: string, body: object): ReturnType<Call>;
  /** Sends a file as what shows an answer. */
  attach(
    subject: string,
    projectId: string,
    optionId: string,
    bytes: Buffer,
  ): Promise<request.Response>;
}

/**
 * Starts the vendors suite (`startVendors`) with what the suites of a wedding's vendors share (D-330).
 *
 * @example
 * let options: VendorOptionsSuite;
 * beforeAll(async () => (options = await startVendorOptions("E2E-Options")));
 */
export async function startVendorOptions(tag: string): Promise<VendorOptionsSuite> {
  const vendors = await startVendors(tag);
  const { suite, vc } = vendors;
  const { call, prisma } = suite;
  const ok = async (sent: ReturnType<Call>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const at: VendorOptionsSuite["at"] = (subject, method, projectId, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/vendors${path}`, body);
  const tryOffer: VendorOptionsSuite["tryOffer"] = (projectId, vendorIds, extra, subject = vc) => {
    const categoryId = vendors.category("photography");
    return at(subject, "post", projectId, "", { vendorIds, categoryId, ...extra });
  };
  const offer: VendorOptionsSuite["offer"] = async (projectId, vendorIds, extra) =>
    (await ok(tryOffer(projectId, vendorIds, extra))).items;
  const send: VendorOptionsSuite["send"] = (projectId, optionIds, subject = vc) =>
    at(subject, "post", projectId, "/send", { optionIds });
  const list: VendorOptionsSuite["list"] = async (subject, projectId) =>
    (await ok(at(subject, "get", projectId))).items;

  return {
    vendors,
    suite,
    vc,
    wedding: async (name, extra = {}) => {
      const body = await suite.minimal(name, { link: NOTHING, ...extra });
      return (await ok(call("local:admin", "post", WEDDINGS, body))).projectId;
    },
    event: async (projectId, name, functionDate = DAY) => {
      const type = await prisma.functionType.findUniqueOrThrow({ where: { typeKey: "sangeet" } });
      const body = { functionTypeId: type.id, name, functionDate };
      return (await ok(call(PM, "post", `${WEDDINGS}/${projectId}/functions`, body))).id;
    },
    at,
    tryOffer,
    offer,
    send,
    sent: async (projectId, name, extra) => {
      const { id: vendorId } = await vendors.add(name);
      const [option] = await offer(projectId, [vendorId], { scopeText: SCOPE, ...extra });
      if (!option) throw new Error("nothing was offered");
      return (await ok(send(projectId, [option.id]))).items[0];
    },
    list,
    one: async (projectId, optionId) => {
      const option = (await list(vc, projectId)).find(({ id }) => id === optionId);
      if (!option) throw new Error("the wedding has no such option");
      return option;
    },
    approver: async (name, ...projectIds) => {
      const login = await suite.family(name, ...projectIds);
      const { userId } = login;
      await prisma.projectMember.updateMany({ where: { userId }, data: { canApprove: true } });
      return login;
    },
    theirs: async ({ subject }, projectId) =>
      (await ok(call(subject, "get", `/projects/weddings/${projectId}/vendors`))).items,
    own: ({ subject }, method, projectId, path, body) =>
      call(subject, method, `/projects/weddings/${projectId}/vendors${path}`, body),
    notices: (recipientId, templateKey, entityId) =>
      prisma.notification.count({
        where: { recipientId, templateKey, entityId, channel: "in_app" },
      }),
    answer: ({ subject }, projectId, optionId, body) =>
      call(subject, "post", `/projects/weddings/${projectId}/vendors/${optionId}/decision`, body),
    onBehalf: (subject, projectId, optionId, body) =>
      at(subject, "post", projectId, `/${optionId}/decision`, body),
    attach: async (subject, projectId, optionId, bytes) => {
      const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
      return request(suite.app.getHttpServer())
        .post(`${WEDDINGS}/${projectId}/vendors/${optionId}/evidence`)
        .set("authorization", `Bearer ${await adapter.mint(subject)}`)
        .set("content-type", "application/octet-stream")
        .send(bytes);
    },
  };
}
