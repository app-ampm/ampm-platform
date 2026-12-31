import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import { storedDay } from "../../../db/stored-times.js";
import { KeyRing } from "../../../identity/key-ring.js";
import {
  guestLinkKey,
  guestLinkSecret,
  guestLinkUrl,
  hashGuestLink,
  madeLinkSecret,
} from "./guest-link-secret.js";
import { linksStanding, linkState } from "./guest-link-state.js";
import { toGuestLink } from "./guest-link.view.js";
import type { GuestLinkRow } from "./guest-links.repository.js";

/* A guest link's secret and where it stands (D-364). */

const KEY = KeyRing.of(randomBytes(32));
const CHANGED = new KeyRing({ number: 2, key: randomBytes(32) }, KEY.all);
const ID = "0196a0b0-0000-7000-8000-00000000a001";
const OTHER = "0196a0b0-0000-7000-8000-00000000a002";
const ENDS = storedDay("2027-11-22");

describe("a guest link's secret", () => {
  it("is the same each time for its link and key, and another for any other", () => {
    const secret = guestLinkSecret(ID, KEY);
    expect(secret).toMatch(/^rvl_[A-Za-z0-9_-]{43}$/);
    expect(guestLinkSecret(ID, KEY)).toBe(secret);
    expect(guestLinkSecret(OTHER, KEY)).not.toBe(secret);
    expect(guestLinkSecret(ID, CHANGED)).not.toBe(secret);
    expect(hashGuestLink(secret)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is still the one it was made with after the key was changed, for as long as that key is at hand (D-480)", () => {
    const secret = guestLinkSecret(ID, KEY);
    const made = { id: ID, tokenHash: hashGuestLink(secret) };
    expect(madeLinkSecret(made, CHANGED)).toBe(secret);
    expect(guestLinkKey(made, CHANGED)).toBe(1);
    const later = { id: OTHER, tokenHash: hashGuestLink(guestLinkSecret(OTHER, CHANGED)) };
    expect(guestLinkKey(later, CHANGED)).toBe(2);
    expect(madeLinkSecret(later, KEY)).toBeNull();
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
  const address = { keys: KEY, siteUrl: "https://site.example" };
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

  it("keeps its address after the key was changed", () => {
    const changed = { ...address, keys: CHANGED };
    expect(toGuestLink(row, ENDS, "2027-11-01", changed).url).toBe(
      toGuestLink(row, ENDS, "2027-11-01", address).url,
    );
  });

  it("has none once it is stopped, nor when its key is not at hand, though it still opens then", () => {
    const stopped = { ...row, revokedAt: new Date("2027-02-01T10:00:00Z") };
    expect(toGuestLink(stopped, ENDS, "2027-11-01", address)).toMatchObject({
      url: null,
      state: "stopped",
    });
    const changed = { ...address, keys: KeyRing.of(randomBytes(32)) };
    expect(toGuestLink(row, ENDS, "2027-11-01", changed)).toMatchObject({
      url: null,
      state: "open",
    });
  });
});
