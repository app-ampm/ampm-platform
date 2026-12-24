import type { DocumentLinkView } from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import {
  CATEGORIES,
  CLIENT,
  DAYS,
  FA,
  HT,
  PAPER,
  PM,
  SA,
  startVendors,
  VENDORS,
  type VendorsSuite,
} from "./vendors-suite.js";

const CONTACT = {
  contactName: "Studio desk",
  phone: "98765 43210",
  email: "Desk@Quietlens.example",
};
const NOTES = { internalRating: 4, internalNotes: "Came late to two weddings" };
/** Anything of a vendor's private parts, wherever it might turn up. */
const PRIVATE = /98765|quietlens|Studio desk|Came late|internal|bankDetails|cheque|storageKey/i;

/**
 * Who reads which part of a vendor (AC-08.5, permission-matrix §5.8, D-328): everybody's answer holds the parts of
 * their own rows and no trace of another, and no client is answered at all.
 */
describe("The private parts of a vendor (e2e)", () => {
  let vendors: VendorsSuite;
  let vendor: string;
  /** One of each of the nine roles, by its letters. */
  let who: Record<string, string>;

  beforeAll(async () => {
    vendors = await startVendors("E2E-VendorParts");
    const role = async (name: string, roleKey: string) =>
      (await vendors.staff(name, roleKey)).subject;
    who = {
      SA,
      SM: await role("sm", "sales"),
      HT,
      PM,
      CD: await role("cd", "creative"),
      VC: vendors.vc,
      RG: await role("rg", "rsvp_team"),
      HL: await role("hl", "hospitality"),
      FA,
    };
    ({ id: vendor } = await vendors.add("Quiet Lens", { baseCity: "Udaipur" }));
    await vendors.at(vendors.vc, "put", vendor, "/contact", CONTACT);
    await vendors.at(vendors.vc, "put", vendor, "/notes", NOTES);
    await vendors.attach(FA, vendor);
    await vendors.says(vendor, "booked");
  });

  afterAll(async () => {
    await vendors.suite.close();
  });

  /** The roles a route answers, those it refuses, and those it tells there is nothing there (the 404). */
  const answered = async (path: string) => {
    const answers = await Promise.all(
      Object.entries(who).map(async ([letters, subject]) => {
        const { status } = await vendors.suite.call(subject, "get", path);
        return { letters, status };
      }),
    );
    const roles = (code: number) =>
      answers.filter(({ status }) => status === code).map(({ letters }) => letters);
    return { reads: roles(200), refused: roles(403), absent: roles(404) };
  };

  it("answers each part to the roles of its own row alone", async () => {
    const at = `${VENDORS}/${vendor}`;
    const team = { reads: ["SA", "SM", "PM", "CD", "VC", "HL", "FA"], refused: [] };
    expect(await answered(at)).toEqual({ ...team, absent: ["HT", "RG"] });
    expect(await answered(VENDORS)).toEqual({ ...team, absent: ["HT", "RG"] });
    // Whoever sees the vendor is told no, but of its bank details that there are none.
    const keepers = { reads: ["SA", "VC"], refused: ["SM", "PM", "CD", "HL", "FA"] };
    expect(await answered(`${at}/contact`)).toEqual({ ...keepers, absent: ["HT", "RG"] });
    expect(await answered(`${at}/notes`)).toEqual({ ...keepers, absent: ["HT", "RG"] });
    expect(await answered(`${at}/bank-details`)).toEqual({
      reads: ["SA", "FA"],
      refused: [],
      absent: ["SM", "HT", "PM", "CD", "VC", "RG", "HL"],
    });
    expect((await answered(`${at}/availability`)).reads).toEqual(["SA", "PM", "VC"]);
    expect((await answered(CATEGORIES)).reads).toEqual(Object.keys(who));
  });

  it("lets nobody but its keepers change a part", async () => {
    const may = async (method: "put" | "patch" | "post" | "delete", path: string, body: object) => {
      const allowed: string[] = [];
      for (const [letters, subject] of Object.entries(who)) {
        const { status } = await vendors.at(subject, method, vendor, path, body);
        if (status < 300) allowed.push(letters);
        else expect([403, 404], `${letters} ${method} ${path}`).toContain(status);
      }
      return allowed;
    };
    expect(await may("patch", "", { serviceArea: "Rajasthan" })).toEqual(["SA", "VC"]);
    expect(await may("put", "/contact", CONTACT)).toEqual(["SA", "VC"]);
    expect(await may("put", "/notes", NOTES)).toEqual(["SA", "VC"]);
    const free = { dateFrom: DAYS.from, dateTo: DAYS.to, status: "available" };
    expect(await may("post", "/availability", free)).toEqual(["SA", "VC"]);
    const attached = await Promise.all(
      ["SA", "VC", "PM"].map((letters) => vendors.attach(who[letters]!, vendor)),
    );
    expect(attached.map(({ status }) => status)).toEqual([403, 404, 404]);
  });

  it("sends no trace of a private part with the profile or the list", async () => {
    for (const letters of ["SM", "PM", "CD", "HL", "FA"]) {
      const profile = await vendors.at(who[letters]!, "get", vendor);
      expect(JSON.stringify(profile.body), letters).not.toMatch(PRIVATE);
      const list = await vendors.list(who[letters]!, { search: "Quiet Lens" });
      expect(list, letters).toHaveLength(1);
      expect(JSON.stringify(list), letters).not.toMatch(PRIVATE);
    }
    const [rated] = await vendors.list(vendors.vc, { search: "Quiet Lens" });
    expect(rated).toMatchObject({ internalRating: 4 });
    const profile = await vendors.at(vendors.vc, "get", vendor);
    expect(JSON.stringify(profile.body)).not.toMatch(PRIVATE);
  });

  it("answers a client nothing at all, on any vendor route", async () => {
    const at = `${VENDORS}/${vendor}`;
    const { subject: family } = await vendors.suite.family("asker");
    for (const subject of [CLIENT, family]) {
      for (const path of ["", "/contact", "/notes", "/bank-details", "/availability"]) {
        const { status, body } = await vendors.suite.call(subject, "get", `${at}${path}`);
        expect(status, path).toBe(404);
        expect(JSON.stringify(body), path).not.toMatch(PRIVATE);
      }
      for (const path of [VENDORS, `${VENDORS}/counts`, CATEGORIES]) {
        expect((await vendors.suite.call(subject, "get", path)).status, path).toBe(404);
      }
      const link = await vendors.suite.call(subject, "post", `${at}/bank-details/link`);
      expect(link.status).toBe(404);
    }
  });

  it("is not there at all while the wedding workspace is off", async () => {
    await vendors.suite.switchTo(false);
    try {
      for (const path of [VENDORS, `${VENDORS}/${vendor}/contact`, CATEGORIES]) {
        expect((await vendors.suite.call(SA, "get", path)).status, path).toBe(404);
      }
    } finally {
      await vendors.suite.switchTo(true);
    }
  });

  describe("the contact, and the rating and notes", () => {
    it("are each written whole, a phone in full and an email in small letters", async () => {
      const { id } = await vendors.add("Whole Parts");
      const contact = await vendors.at(vendors.vc, "put", id, "/contact", CONTACT);
      const kept = {
        contactName: "Studio desk",
        phone: "+919876543210",
        email: "desk@quietlens.example",
      };
      expect(contact.body.data).toEqual(kept);
      expect((await vendors.at(SA, "get", id, "/contact")).body.data).toEqual(kept);
      const cleared = { ...CONTACT, phone: "", email: "" };
      const less = await vendors.at(vendors.vc, "put", id, "/contact", cleared);
      expect(less.body.data).toEqual({ ...kept, phone: null, email: null });
      const badPhone = await vendors.at(vendors.vc, "put", id, "/contact", {
        ...CONTACT,
        phone: "ext 12",
      });
      expect(Object.keys(faultsOf(badPhone))).toEqual(["phone"]);
    });

    it("leave the audit the names of what changed, and none of the words", async () => {
      const { id } = await vendors.add("Audited Parts");
      await vendors.at(vendors.vc, "put", id, "/contact", CONTACT);
      await vendors.at(vendors.vc, "put", id, "/contact", { ...CONTACT, phone: "98765 43211" });
      await vendors.at(vendors.vc, "put", id, "/notes", NOTES);
      await vendors.at(vendors.vc, "put", id, "/notes", NOTES);
      const [, ...changes] = await auditsOf(vendors.suite, id);
      expect(changes.map(({ afterJson }) => afterJson)).toEqual([
        { changedFields: ["contactName", "phone", "email"] },
        { changedFields: ["phone"] },
        { changedFields: ["internalRating", "internalNotes"] },
      ]);
      expect(JSON.stringify(changes)).not.toMatch(/98765|quietlens|Came late/i);
    });
  });

  describe("the bank details", () => {
    it("are a paper Finance attaches, each the next version of the last", async () => {
      const { id } = await vendors.add("Paid By Transfer");
      const none = await vendors.at(FA, "get", id, "/bank-details");
      expect(none.body.data).toEqual({ paper: null });
      expect((await vendors.at(FA, "post", id, "/bank-details/link")).status).toBe(404);

      const first = await vendors.attach(FA, id);
      expect(first.body.data).toEqual({
        paper: { versionNumber: 1, addedAt: expect.any(String) },
      });
      const second = await vendors.attach(FA, id, Buffer.concat([PAPER, Buffer.from("% new\n")]));
      expect(second.body.data.paper.versionNumber).toBe(2);
      const paper = await vendors.suite.prisma.document.findFirstOrThrow({
        where: { ownerType: "vendor", ownerId: id, versionNumber: 2 },
      });
      expect(paper).toMatchObject({ documentType: "bank_details", visibility: "internal" });
    });

    it("open through a link, and each opening is written down", async () => {
      const { id } = await vendors.add("Paid By Cheque");
      await vendors.attach(FA, id);
      const res = await vendors.at(SA, "post", id, "/bank-details/link");
      expect(res.status).toBe(201);
      const { url } = res.body.data as DocumentLinkView;
      const opened = await request(vendors.suite.app.getHttpServer()).get(url).buffer(true);
      expect(opened.status).toBe(200);
      const reads = (await auditsOf(vendors.suite, id)).filter(
        ({ action }) => action === "restricted_read",
      );
      expect(reads).toHaveLength(1);
    });

    it("refuse a file that is no paper, before anything changes", async () => {
      const { id } = await vendors.add("Paid In Cash");
      const res = await vendors.attach(FA, id, Buffer.from("account 0000 at the usual bank"));
      expect(res.status).toBe(415);
      const none = await vendors.at(FA, "get", id, "/bank-details");
      expect(none.body.data).toEqual({ paper: null });
    });
  });
});
