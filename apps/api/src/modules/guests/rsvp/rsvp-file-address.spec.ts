import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import { KeyRing } from "../../../identity/key-ring.js";
import { readRsvpFile, signRsvpFile } from "./rsvp-file-address.js";

const KEY = KeyRing.of(randomBytes(32));
const NOW = new Date("2027-01-10T06:00:00.000Z");
const until = new Date(NOW.getTime() + 60_000);
const address = {
  sessionId: "0192f3a0-7d3e-7b1a-9c2f-00000000a001",
  as: "calendar",
  until,
} as const;
const name = signRsvpFile(address, KEY);

describe("the address of a guest's file (D-369)", () => {
  it("opens the file it was signed for, until its time is over", () => {
    expect(name).toMatch(/\.ics$/);
    expect(readRsvpFile(name, KEY, NOW)).toEqual(address);
    expect(readRsvpFile(name, KEY, until)).toBeNull();
    const pdf = { ...address, as: "pdf" } as const;
    expect(readRsvpFile(signRsvpFile(pdf, KEY), KEY, NOW)).toEqual(pdf);
  });

  it("opens still when the key was changed meanwhile (D-480)", () => {
    const changed = new KeyRing({ number: 2, key: randomBytes(32) }, KEY.all);
    expect(readRsvpFile(name, changed, NOW)).toEqual(address);
    expect(readRsvpFile(signRsvpFile(address, changed), KEY, NOW)).toBeNull();
  });

  it("opens nothing once a part of it is changed, or for another key", () => {
    const [session = "", at = "", signature = ""] = name.split(".");
    const changed = [
      [session.replace("a001", "a002"), at, signature, "ics"],
      [session, String(Number(at) + 1), signature, "ics"],
      [session, at, "A".repeat(43), "ics"],
      [session, at, signature, "pdf"],
      [session, at, signature],
    ].map((parts) => parts.join("."));
    for (const one of changed) expect(readRsvpFile(one, KEY, NOW), one).toBeNull();
    expect(readRsvpFile(name, KeyRing.of(randomBytes(32)), NOW)).toBeNull();
  });
});
