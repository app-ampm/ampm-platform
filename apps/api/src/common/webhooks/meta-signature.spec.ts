import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import { isMetaSignature, isSameToken, verifyMetaSignature } from "./meta-signature.js";

const SECRET = "a test app secret, not a real one";
const BODY = Buffer.from('{"object":"whatsapp_business_account","entry":[]}');
const sign = (body: Buffer, secret = SECRET) =>
  `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

describe("verifyMetaSignature (D-439)", () => {
  it("accepts the HMAC of the raw body under the app's secret", () => {
    expect(verifyMetaSignature(SECRET, sign(BODY), BODY)).toBe(true);
  });

  it("refuses a changed body, another secret, and the older SHA-1 header", () => {
    expect(verifyMetaSignature(SECRET, sign(BODY), Buffer.from("{}"))).toBe(false);
    expect(verifyMetaSignature(SECRET, sign(BODY, "another"), BODY)).toBe(false);
    const sha1 = `sha1=${createHmac("sha1", SECRET).update(BODY).digest("hex")}`;
    expect(verifyMetaSignature(SECRET, sha1, BODY)).toBe(false);
  });

  it("refuses what is missing or malformed without throwing", () => {
    for (const header of [undefined, "", "sha256=", "sha256=zz", `${sign(BODY)}00`]) {
      expect(verifyMetaSignature(SECRET, header, BODY), String(header)).toBe(false);
      expect(isMetaSignature(header), String(header)).toBe(false);
    }
  });
});

describe("isSameToken", () => {
  it("takes the same word alone, whatever the length of the other", () => {
    expect(isSameToken("our-word", "our-word")).toBe(true);
    for (const other of ["", "our", "our-word-", "Our-word"]) {
      expect(isSameToken("our-word", other), other).toBe(false);
    }
  });
});
