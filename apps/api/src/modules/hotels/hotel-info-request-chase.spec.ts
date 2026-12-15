import { describe, expect, it } from "vitest";

import { chaseWhere } from "./hotel-info-request-chase.js";

/*
 * The inbox's chase filter (TW-99; plan §4.9) as a Prisma where-clause: three chases are a status, the
 * other three read the link's dates and events against a fixed `now`.
 */

const NOW = new Date("2026-12-15T12:00:00.000Z");

describe("chaseWhere", () => {
  it("maps the status-based chases to a status", () => {
    expect(chaseWhere("in_progress", NOW)).toEqual({ status: "in_review" });
    expect(chaseWhere("submitted", NOW)).toEqual({ status: "submitted" });
    expect(chaseWhere("changes_requested", NOW)).toEqual({ status: "changes_requested" });
  });

  it("chases an open request with no code a week after the link was issued", () => {
    expect(chaseWhere("no_code", NOW)).toEqual({
      status: "open",
      linkIssuedAt: { lte: new Date("2026-12-08T12:00:00.000Z") },
      events: { none: { eventType: "code_requested" } },
    });
  });

  it("marks a live request expiring within three days as expiring soon", () => {
    expect(chaseWhere("expiring_soon", NOW)).toMatchObject({
      expiresAt: { gt: NOW, lte: new Date("2026-12-18T12:00:00.000Z") },
    });
  });

  it("marks a live request past its expiry as expired", () => {
    expect(chaseWhere("expired", NOW)).toMatchObject({ expiresAt: { lte: NOW } });
  });
});
