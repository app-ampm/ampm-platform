import { accountContactViewFixture } from "../accounts/accounts.test-utils";
import { requesterContact } from "./use-enquiry-client";

const USER = "018f0000-0000-7000-8000-0000000000d2";
const priya = accountContactViewFixture({ name: "Priya Sharma" });
const arjun = accountContactViewFixture({
  id: "018f0000-0000-7000-8000-0000000000e9",
  name: "Arjun Mehta",
  isDecisionMaker: false,
  userId: USER,
});

describe("requesterContact", () => {
  it("is whoever sent the enquiry, before whoever decides", () => {
    expect(requesterContact([priya, arjun], USER)).toBe(arjun);
  });

  it("is the decision maker when the sender is not a contact, else the first there is", () => {
    expect(requesterContact([{ ...arjun, userId: null }, priya], USER)).toBe(priya);
    expect(requesterContact([{ ...arjun, userId: null }], USER)?.name).toBe("Arjun Mehta");
    expect(requesterContact([], USER)).toBeUndefined();
  });
});
