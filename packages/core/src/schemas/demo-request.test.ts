import { describe, expect, it } from "vitest";

import { demoOpened, demoRequest } from "./demo-request";
import { leadDemoGrantRequest } from "./lead-demo";
import { clientCodeRequest, clientCodeSent, clientSignInRequest } from "./sign-in";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";

describe("demoRequest (D-442)", () => {
  it("needs an email, and takes a mobile of any country beside it", () => {
    const base = { name: "Asha Rao", email: " Asha@Example.com " };
    expect(demoRequest.parse({ ...base, phone: "98765 43210" }).phone).toBe("+919876543210");
    expect(demoRequest.parse({ ...base, phone: "+447911123456" }).phone).toBe("+447911123456");
    expect(demoRequest.parse(base).email).toBe("asha@example.com");
    expect(demoRequest.safeParse({ name: "Asha Rao", phone: "98765 43210" }).success).toBe(false);
  });

  it("keeps the enquiry's own checks, and names the request it replaces", () => {
    const base = { name: "Asha Rao", email: "asha@example.com" };
    const dates = { tentativeDateFrom: "2027-12-04", tentativeDateTo: "2027-12-01" };
    expect(demoRequest.safeParse({ ...base, ...dates }).success).toBe(false);
    expect(demoRequest.parse({ ...base, replaces: ID }).replaces).toBe(ID);
    expect(demoRequest.safeParse({ ...base, replaces: "x" }).success).toBe(false);
  });

  it("opens with an entry only when the demo is open", () => {
    expect(demoOpened.safeParse({ outcome: "open" }).success).toBe(false);
    expect(demoOpened.parse({ outcome: "client", entry: "x" })).toEqual({ outcome: "client" });
  });
});

describe("signing in by mobile or email (D-442)", () => {
  it("takes one address, never both and never none", () => {
    expect(clientCodeRequest.parse({ phone: "9876543210" })).toEqual({ phone: "+919876543210" });
    expect(clientCodeRequest.parse({ email: "A@b.co" })).toEqual({ email: "a@b.co" });
    expect(clientCodeRequest.safeParse({}).success).toBe(false);
    const both = { phone: "9876543210", email: "a@b.co" };
    expect(clientCodeRequest.safeParse(both).success).toBe(false);
    expect(clientSignInRequest.safeParse({ ...both, code: "123456" }).success).toBe(false);
  });

  it("reads the answer of a server that doesn't say yet how codes travel", () => {
    expect(clientCodeSent.parse({ expiresInSeconds: 300, resendAfterSeconds: 30 }).by).toEqual([]);
  });

  it("grants a demo on a mobile, on an email, or on what the lead has", () => {
    expect(leadDemoGrantRequest.parse({ email: "A@b.co" })).toEqual({ email: "a@b.co" });
    expect(leadDemoGrantRequest.parse({})).toEqual({});
  });
});
