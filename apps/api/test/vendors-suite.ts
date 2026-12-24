import type {
  VendorAvailabilityWindow,
  VendorCreateInput,
  VendorListItem,
  VendorPage,
  VendorProfile,
} from "@ampm/core";
import request from "supertest";
import { expect } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { startWeddings, YEAR, type Login, type WeddingsSuite } from "./weddings-suite.js";

export const VENDORS = "/vendors-admin/vendors";
export const CATEGORIES = "/vendors-admin/categories";
export const SA = "local:admin";
export const PM = "local:pm";
export const FA = "local:fa";
export const HT = "local:ht";
export const CLIENT = "local:client";

/** Three days no other suite's vendors know of. */
export const DAYS = { from: `${YEAR}-11-20`, to: `${YEAR}-11-22` } as const;

/** The smallest bytes that sniff as a PDF: a cancelled cheque. */
export const PAPER = Buffer.from("%PDF-1.4\n% E2E cancelled cheque\n%%EOF\n");

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

/** The API with the workspace on, a Vendor Coordinator of the suite's own, and what the vendor suites do. */
export interface VendorsSuite {
  readonly suite: WeddingsSuite;
  /** The Vendor Coordinator's subject. */
  readonly vc: string;
  /** A new member of staff in a role, on no wedding. */
  staff(name: string, roleKey: string): Promise<Login>;
  /** A category the migration planted, by its key. */
  category(key: string): string;
  /** A vendor's name as the suite writes it, so its own can be told from the seed's. */
  named(name: string): string;
  /** One request to a vendor, `path` being what follows its id. */
  at(subject: string, method: Method, id: string, path?: string, body?: object): ReturnType<Call>;
  /** Adds a photographer, unless told otherwise, as the Vendor Coordinator. */
  add(name: string, extra?: Partial<VendorCreateInput>): Promise<VendorProfile>;
  /** What the list answers to a query, of the suite's own vendors. */
  list(subject: string, query?: Record<string, string>): Promise<VendorListItem[]>;
  /** Writes down what a vendor said of the suite's days, unless told otherwise. */
  says(id: string, status: string, extra?: object): Promise<VendorAvailabilityWindow>;
  /** Sends a file as a vendor's bank paper. */
  attach(subject: string, id: string, bytes?: Buffer): Promise<request.Response>;
}

/**
 * Starts the weddings suite (`startWeddings`) with what the vendor suites share.
 *
 * @example
 * let vendors: VendorsSuite;
 * beforeAll(async () => (vendors = await startVendors("E2E-Vendors")));
 */
export async function startVendors(tag: string): Promise<VendorsSuite> {
  const suite = await startWeddings(tag);
  const { call, prisma } = suite;
  const kinds = await prisma.vendorCategory.findMany({ select: { id: true, categoryKey: true } });
  const categories = new Map(kinds.map(({ id, categoryKey }) => [categoryKey, id]));
  const { subject: vc } = await suite.staff("vc", "vendor_coordinator");
  const named = (name: string) => `${tag} ${name}`;
  const category = (key: string) => {
    const id = categories.get(key);
    if (id === undefined) throw new Error(`${key} is no vendor category`);
    return id;
  };
  const at: VendorsSuite["at"] = (subject, method, id, path = "", body) =>
    call(subject, method, `${VENDORS}/${id}${path}`, body);

  return {
    suite,
    vc,
    staff: (name, roleKey) => suite.staff(name, roleKey),
    category,
    named,
    at,
    add: async (name, extra = {}) => {
      const vendor = { name: named(name), primaryCategoryId: category("photography"), ...extra };
      const res = await call(vc, "post", VENDORS, vendor);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      return res.body.data as VendorProfile;
    },
    list: async (subject, query = {}) => {
      const words = new URLSearchParams({ search: tag, limit: "100", ...query });
      const res = await call(subject, "get", `${VENDORS}?${words}`);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return (res.body.data as VendorPage).items;
    },
    says: async (id, status, extra = {}) => {
      const said = { dateFrom: DAYS.from, dateTo: DAYS.to, status, ...extra };
      const res = await at(vc, "post", id, "/availability", said);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      return res.body.data as VendorAvailabilityWindow;
    },
    attach: async (subject, id, bytes = PAPER) => {
      const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
      return request(suite.app.getHttpServer())
        .post(`${VENDORS}/${id}/bank-details/file`)
        .set("authorization", `Bearer ${await adapter.mint(subject)}`)
        .set("content-type", "application/octet-stream")
        .send(bytes);
    },
  };
}
