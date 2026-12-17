import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import { verifySvixSignature } from "./svix-signature.js";

const KEY = Buffer.from("a test signing key, not a real one");
const SECRET = `whsec_${KEY.toString("base64")}`;
const BODY = Buffer.from('{"type":"email.bounced"}');
const NOW = new Date("2026-12-17T10:00:00.000Z");
const STAMP = String(NOW.getTime() / 1000);

function sign(id: string, timestamp: string, body: Buffer): string {
  return createHmac("sha256", KEY).update(`${id}.${timestamp}.`).update(body).digest("base64");
}

describe("verifySvixSignature (D-213)", () => {
  it("accepts the signature over the id, timestamp and raw body, among several entries", () => {
    const headers = {
      id: "msg_1",
      timestamp: STAMP,
      signature: `v1,bm90IGl0 v1,${sign("msg_1", STAMP, BODY)}`,
    };
    expect(verifySvixSignature(SECRET, headers, BODY, NOW)).toBe(true);
  });

  it("refuses a changed body, another id, or another version's entry", () => {
    const good = sign("msg_1", STAMP, BODY);
    const verify = (id: string, signature: string, body = BODY) =>
      verifySvixSignature(SECRET, { id, timestamp: STAMP, signature }, body, NOW);
    expect(verify("msg_1", `v1,${good}`, Buffer.from('{"type":"email.delivered"}'))).toBe(false);
    expect(verify("msg_2", `v1,${good}`)).toBe(false);
    expect(verify("msg_1", `v2,${good}`)).toBe(false);
  });

  it("refuses a timestamp more than five minutes away, and anything missing", () => {
    const old = String(NOW.getTime() / 1000 - 301);
    const headers = { id: "msg_1", timestamp: old, signature: `v1,${sign("msg_1", old, BODY)}` };
    expect(verifySvixSignature(SECRET, headers, BODY, NOW)).toBe(false);
    const missing = { id: "msg_1", timestamp: STAMP, signature: undefined };
    expect(verifySvixSignature(SECRET, missing, BODY, NOW)).toBe(false);
    const garbled = { id: "msg_1", timestamp: "soon", signature: "v1" };
    expect(verifySvixSignature(SECRET, garbled, BODY, NOW)).toBe(false);
  });
});
