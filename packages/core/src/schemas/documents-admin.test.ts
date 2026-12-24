import { describe, expect, it } from "vitest";

import { documentOwnerLabel, documentsAdminQuery, linkStatus } from "./documents-admin.js";

const NOW = new Date("2026-12-18T10:00:00Z");
const LATER = "2026-12-18T10:15:00Z";
const EARLIER = "2026-12-18T09:45:00Z";

describe("documents admin (D-238)", () => {
  it("names each owner, keeping an unknown key as stored", () => {
    expect(documentOwnerLabel("hotel_info_request")).toBe("Hotel form");
    expect(documentOwnerLabel("wedding_project")).toBe("Wedding");
    expect(documentOwnerLabel("vendor")).toBe("Vendor");
    expect(documentOwnerLabel("dance_floor")).toBe("dance_floor");
  });

  it("works out a link's status, revoked first", () => {
    const base = { revokedAt: null, expiresAt: LATER, downloadCount: 0, maxDownloads: 3 };
    expect(linkStatus(base, NOW)).toBe("active");
    expect(linkStatus({ ...base, expiresAt: EARLIER }, NOW)).toBe("expired");
    expect(linkStatus({ ...base, downloadCount: 3 }, NOW)).toBe("used");
    expect(linkStatus({ ...base, downloadCount: 3, revokedAt: EARLIER }, NOW)).toBe("revoked");
  });

  it("filters by known owners, types and visibilities only", () => {
    expect(
      documentsAdminQuery.safeParse({ ownerType: "hotel", visibility: "client" }).success,
    ).toBe(true);
    expect(documentsAdminQuery.safeParse({ ownerType: "lead" }).success).toBe(false);
    expect(documentsAdminQuery.safeParse({ documentType: "fact_sheet", q: " menu " }).data?.q).toBe(
      "menu",
    );
  });
});
