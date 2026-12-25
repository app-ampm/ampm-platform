import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import { storedDay } from "../../../db/stored-times.js";
import { guestLinkSecret, guestLinkUrl, hashGuestLink } from "./guest-link-secret.js";
import { linksStanding, linkState } from "./guest-link-state.js";
import { toGuestLink } from "./guest-link.view.js";
import type { GuestLinkRow } from "./guest-links.repository.js";

/* A guest link's secret and where it stands (D-364). */

const KEY = randomBytes(32);
const ID = "0196a0b0-0000-7000-8000-00000000a001";
const OTHER = "0196a0b0-0000-7000-8000-00000000a002";
const ENDS = storedDay("2027-11-22");

describe("a guest link's secret", () => {
  it("is the same each time for its link and key, and another for any other", () => {
    const secret = guestLinkSecret(ID, KEY);
    expect(secret).toMatch(/^rvl_[A-Za-z0-9_-]{43}$/);
    expect(guestLinkSecret(ID, KEY)).toBe(secret);
    expect(guestLinkSecret(OTHER, KEY)).not.toBe(secret);
    expect(guestLinkSecret(ID, randomBytes(32))).not.toBe(secret);
    expect(hashGuestLink(secret)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("stands in the part of the address that no browser sends", () => {
    const url = new URL(guestLinkUrl("https://site.example", guestLinkSecret(ID, KEY)));
    expect([url.pathname, url.search]).toEqual(["/rsvp", ""]);
    expect(url.hash).toContain("#k=rvl_");
  });
});

describe("where a link stands", () => {
  const open = { lastDay: null, revokedAt: null };

  it.each([
    ["on the wedding's last day", open, "2027-11-22", "open"],
    ["the day after it", open, "2027-11-23", "expired"],
    [
      "on a last day of its own",
      { ...open, lastDay: storedDay("2027-11-01") },
      "2027-11-01",
      "open",
    ],
    [
      "after it, before the wedding",
      { ...open, lastDay: storedDay("2027-11-01") },
      "2027-11-02",
      "expired",
    ],
    [
      "after a wedding that now ends before it",
      { ...open, lastDay: storedDay("2027-11-25") },
      "2027-11-23",
      "expired",
    ],
    ["once stopped, whatever the day", { ...open, revokedAt: new Date() }, "2027-11-01", "stopped"],
  ] as const)("is known %s", (_when, link, today, state) => {
    expect(linkState(link, ENDS, today)).toBe(state);
  });

  it("asks the database for the same, before the wedding is over and after", () => {
    const day = storedDay("2027-11-01");
    const opens = { OR: [{ lastDay: null }, { lastDay: { gte: day } }] };
    expect(linksStanding("open", ENDS, "2027-11-01")).toEqual({ revokedAt: null, ...opens });
    expect(linksStanding("expired", ENDS, "2027-11-01")).toEqual({
      revokedAt: null,
      lastDay: { lt: day },
    });
    expect(linksStanding("open", ENDS, "2027-11-23")).toEqual({ id: { in: [] } });
    expect(linksStanding("expired", ENDS, "2027-11-23")).toEqual({ revokedAt: null });
    expect(linksStanding("stopped", ENDS, "2027-11-01")).toEqual({ revokedAt: { not: null } });
  });
});

describe("a link as the team reads it", () => {
  const address = { key: KEY, siteUrl: "https://site.example" };
  const row: GuestLinkRow = {
    id: ID,
    linkScope: "side",
    side: "bride",
    tokenHash: hashGuestLink(guestLinkSecret(ID, KEY)),
    lastDay: null,
    accessCount: 3,
    lastAccessedAt: null,
    revokedAt: null,
    createdAt: new Date("2027-01-01T10:00:00Z"),
    household: null,
  };

  it("has its address, and the day it opens until", () => {
    expect(toGuestLink(row, ENDS, "2027-11-01", address)).toMatchObject({
      url: guestLinkUrl("https://site.example", guestLinkSecret(ID, KEY)),
      state: "open",
      lastDay: null,
      opensUntil: "2027-11-22",
    });
  });

  it("has none once it is stopped, nor after AMPM's key has changed, though it still opens then", () => {
    const stopped = { ...row, revokedAt: new Date("2027-02-01T10:00:00Z") };
    expect(toGuestLink(stopped, ENDS, "2027-11-01", address)).toMatchObject({
      url: null,
      state: "stopped",
    });
    const changed = { ...address, key: randomBytes(32) };
    expect(toGuestLink(row, ENDS, "2027-11-01", changed)).toMatchObject({
      url: null,
      state: "open",
    });
  });
});
