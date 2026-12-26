import { describe, expect, it } from "vitest";

import { exportClassesOf, readClassesOf } from "./exports";
import { grantsForRole } from "./engine";
import {
  reportKey,
  reportRow,
  reportSwitch,
  WEDDING_REPORTS,
  type WeddingReport,
} from "./report-keys";
import { canExportReport, canRunReport, canTakeBooks } from "./reports";
import { STAFF_ROLE_CODES, type StaffRole } from "./roles";

const as = (...roles: StaffRole[]) => ({ type: "staff", roles }) as const;
const who = (may: (role: StaffRole) => boolean) => STAFF_ROLE_CODES.filter(may).sort();

/** Permission-matrix §5.16, as AC-30.2 reads it: who runs each report, and who keeps it. */
const RIGHTS: Record<WeddingReport, { readonly run: StaffRole[]; readonly keep: StaffRole[] }> = {
  weddings: { run: ["PM", "SA", "SM"], keep: ["PM", "SA"] },
  answers: { run: ["PM", "SA", "SM"], keep: ["PM", "SA"] },
  guests: { run: ["HL", "PM", "RG", "SA"], keep: ["PM", "RG", "SA"] },
  budgets: { run: ["FA", "PM", "SA"], keep: ["FA", "PM", "SA"] },
  margins: { run: ["FA", "PM", "SA"], keep: ["FA", "SA"] },
  vendors: { run: ["FA", "PM", "SA", "VC"], keep: ["FA", "SA", "VC"] },
  functions: { run: ["HL", "PM", "SA", "VC"], keep: ["PM", "SA"] },
  closing: { run: ["FA", "PM", "SA"], keep: ["PM", "SA"] },
  "hotel-requests": { run: ["HT", "PM", "SA", "SM"], keep: ["HT", "SA"] },
};
const REPORTS = Object.keys(RIGHTS).filter((name): name is WeddingReport => name in RIGHTS);

describe("who runs and keeps each report (§5.16, AC-30.2)", () => {
  it.each(REPORTS)("%s", (report) => {
    expect(who((role) => canRunReport(as(role), report))).toEqual(RIGHTS[report].run);
    expect(who((role) => canExportReport(as(role), report))).toEqual(RIGHTS[report].keep);
  });

  it("lists every one of them for the menu and the page", () => {
    expect([...WEDDING_REPORTS].sort()).toEqual([...REPORTS].sort());
  });

  it("has three behind a switch of their own", () => {
    const switched = WEDDING_REPORTS.flatMap((report) => reportSwitch(report) ?? []);
    expect(switched).toEqual(["guests", "wedding_day", "wedding_day"]);
  });

  it("is nobody outside AMPM's team", () => {
    for (const type of ["client", "demo"] as const) {
      expect(REPORTS.some((report) => canRunReport({ type }, report))).toBe(false);
    }
  });
});

describe("exportClassesOf (P-10, D-342)", () => {
  const classes = (role: StaffRole, report: WeddingReport) =>
    exportClassesOf(as(role), reportRow(report));

  it("is null for whoever may not take the report", () => {
    expect(classes("PM", "margins")).toBeNull();
    expect(classes("SM", "weddings")).toBeNull();
  });

  it("holds RESTRICTED-FINANCE for Finance and the Super Admin, and for no other role", () => {
    expect(classes("SA", "hotel-requests")?.has("RESTRICTED-FINANCE")).toBe(true);
    expect(classes("HT", "hotel-requests")?.has("RESTRICTED-FINANCE")).toBe(false);
    expect(classes("FA", "margins")?.has("RESTRICTED-FINANCE")).toBe(true);
    expect(classes("PM", "budgets")?.has("RESTRICTED-FINANCE")).toBe(false);
  });

  it("never holds what leaves in no export, not even for a Super Admin", () => {
    for (const report of REPORTS) {
      expect(classes("SA", report)?.has("RESTRICTED-BANK")).toBe(false);
      expect(classes("SA", report)?.has("SENSITIVE-GUEST")).toBe(false);
    }
  });

  it("gives a custom role the report without its finance, whoever made it", () => {
    const grant = { scope: "all", conditions: [] } as const;
    const grants = new Map([["reports.hotel_shortlist_enquiries_site.export", [grant]]]);
    const custom = { type: "staff", roles: [], resolvedGrants: grants } as const;
    const taken = exportClassesOf(custom, reportRow("hotel-requests"));
    expect([...(taken ?? [])].sort()).toEqual(["CLIENT", "INTERNAL", "PUBLIC"]);
  });
});

describe("readClassesOf (§5.16, D-430)", () => {
  const readsMargin = (role: StaffRole) =>
    readClassesOf(as(role), reportRow("closing"))?.has("RESTRICTED-FINANCE");

  it("shows what a wedding left to Finance and the Super Admin, and to nobody else who runs the report", () => {
    expect(who((role) => readsMargin(role) === true)).toEqual(["FA", "SA"]);
    expect(readsMargin("PM")).toBe(false);
    expect(readsMargin("CD")).toBeUndefined();
  });

  it("never comes with a custom role, whatever it was given", () => {
    const key = reportKey("closing", "read");
    const grants = new Map([[key, grantsForRole("FA").get(key) ?? []]]);
    const custom = { type: "staff", roles: [], resolvedGrants: grants } as const;
    const read = readClassesOf(custom, reportRow("closing"));
    expect([...(read ?? [])].sort()).toEqual(["CLIENT", "INTERNAL", "PUBLIC"]);
  });
});

describe("who takes AMPM's books to its accountant (D-343)", () => {
  it("is Finance and the Super Admin", () => {
    expect(who((role) => canTakeBooks(as(role)))).toEqual(["FA", "SA"]);
    expect(canTakeBooks({ type: "client" })).toBe(false);
  });

  it("is nobody by a custom role alone, whatever it was given", () => {
    const grant = { scope: "all", conditions: [] } as const;
    const keys = ["reports.budget_internal.export", "crm.payments.read"];
    const resolvedGrants = new Map(keys.map((key) => [key, [grant]]));
    expect(canTakeBooks({ type: "staff", roles: [], resolvedGrants })).toBe(false);
    expect(canTakeBooks({ type: "staff", roles: ["FA"], resolvedGrants })).toBe(true);
  });
});
