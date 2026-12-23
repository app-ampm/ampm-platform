import { describe, expect, it, vi } from "vitest";

import type { AuditService } from "../../policy/audit.service.js";
import type { StaffPrincipal } from "../../policy/principal.types.js";
import { staffPrincipal } from "../../policy/testing/staff-principal.js";
import { finance, internal, open, type ReportColumn } from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";

interface Row {
  readonly name: string;
  readonly cost: string;
}

const COLUMNS: readonly ReportColumn<Row>[] = [
  open("Wedding", ({ name }) => name),
  internal("Held by", () => "Priya"),
  finance("Cost (INR)", ({ cost }) => cost),
  { header: "Account number", visibility: "RESTRICTED-BANK", text: () => "0000 1111" },
  { header: "Allergies", visibility: "SENSITIVE-GUEST", text: () => "Nuts" },
];
const REPORT = {
  rows: [{ name: "=Rhea, Aarav", cost: "-1200.00" }],
  truncated: true,
};

function start() {
  const record = vi.fn<AuditService["record"]>(() => Promise.resolve());
  const audit: Pick<AuditService, "record"> = { record };
  const exports = new ReportExports(audit as AuditService);
  const take = (principal: StaffPrincipal, holds?: "RESTRICTED-FINANCE") =>
    exports.take(
      principal,
      {
        report: holds ? "margins" : "hotel-requests",
        filters: { from: "2027-01-01" },
        columns: COLUMNS,
        ...(holds ? { holds } : {}),
      },
      REPORT,
    );
  return { record, take };
}

describe("ReportExports (P-10, D-342)", () => {
  it("writes the columns this person may take, and those that leave AMPM for nobody never", async () => {
    const { take } = start();
    const [mine, theirs] = [await take(staffPrincipal(["SA"])), await take(staffPrincipal(["HT"]))];
    expect(mine.csv).toBe('Wedding,Held by,Cost (INR)\r\n"\'=Rhea, Aarav",Priya,-1200.00');
    expect(theirs.csv).toBe('Wedding,Held by\r\n"\'=Rhea, Aarav",Priya');
  });

  it("gives a role AMPM made itself no finance, whatever right it carries", async () => {
    const { take, record } = start();
    const { csv } = await take(
      staffPrincipal([], ["reports.hotel_shortlist_enquiries_site.export:all"]),
    );
    expect(csv).not.toContain("Cost");
    const margins = staffPrincipal([], ["reports.budget_internal.export:all"]);
    await expect(take(margins, "RESTRICTED-FINANCE")).rejects.toMatchObject({ code: "not_found" });
    expect(record).toHaveBeenCalledTimes(1);
  });

  it("makes no file for whoever may only run the report, and notes none", async () => {
    const { take, record } = start();
    await expect(take(staffPrincipal(["SM"]))).rejects.toMatchObject({ code: "not_found" });
    expect(record).not.toHaveBeenCalled();
  });

  it("notes the report, its filters and its rows, and nothing of what is in them", async () => {
    const { take, record } = start();
    await take(staffPrincipal(["SA"]));
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "export",
        entityType: "report",
        after: {
          report: "hotel-requests",
          filters: { from: "2027-01-01" },
          rowCount: 1,
          truncated: true,
        },
      }),
    );
  });
});
