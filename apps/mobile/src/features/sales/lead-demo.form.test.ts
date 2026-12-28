import { buildDemoGrant, demoGrantDraft } from "./lead-demo.form";
import { leadDemoFixture, leadFixture } from "./sales.test-utils";

const india = (number: string) => ({ country: "IN", number });

describe("a demo opened by hand (D-442)", () => {
  it("starts from the lead's own mobile and email, or the closed demo's", () => {
    expect(demoGrantDraft(leadFixture({ phone: "+447911123456" }), null)).toEqual({
      phone: { country: "GB", number: "7911123456" },
      email: "rohit@example.com",
    });
    const closed = leadDemoFixture({ phone: null, email: "other@example.com", status: "revoked" });
    expect(demoGrantDraft(leadFixture({ phone: null }), closed)).toEqual({
      phone: india(""),
      email: "other@example.com",
    });
  });

  it("sends an empty field as without it, and needs one of the two", () => {
    const email = "rohit@example.com";
    expect(buildDemoGrant({ phone: india("99110 23344"), email: " " }).request).toEqual({
      phone: "+919911023344",
      email: null,
    });
    expect(buildDemoGrant({ phone: india(""), email }).request).toEqual({ phone: null, email });
    expect(buildDemoGrant({ phone: india(""), email: "" }).errors).toEqual({
      phone: "Enter their mobile or their email",
    });
  });

  it("says which one is wrong", () => {
    expect(buildDemoGrant({ phone: india("123"), email: "rohit" }).errors).toEqual({
      phone: "Enter their whole mobile number",
      email: "Enter their email, like name@example.com",
    });
  });
});
