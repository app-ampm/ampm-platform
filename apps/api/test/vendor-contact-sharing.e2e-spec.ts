import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, messageOf } from "./functions-suite.js";
import {
  startVendorDelivery,
  type Hired,
  type VendorDeliverySuite,
} from "./vendor-delivery-suite.js";
import { FA, PM, SA } from "./vendors-suite.js";
import type { Login } from "./weddings-suite.js";

/** Synthetic: nobody answers this number. */
const CONTACT = { contactName: "Farhan", phone: "+919800000321", email: "farhan@example.test" };

/** A vendor's phone, given to one family when AMPM chooses to, and taken back (Q4, D-335). */
describe("Sharing a vendor's contact with a family (e2e)", () => {
  let delivery: VendorDeliverySuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    delivery = await startVendorDelivery("E2E-Ring");
    id = await delivery.options.wedding("Ring");
    kiara = await delivery.options.approver("ring-k", id);
  });
  afterAll(async () => delivery.suite.close());

  const share = (on: Hired, isShared: boolean, subject = delivery.vc) =>
    delivery.at(subject, "put", on, "/contact-sharing", { isShared });
  const keep = (vendorId: string, contact: object = CONTACT) =>
    delivery.options.vendors.at(delivery.vc, "put", vendorId, "/contact", contact);
  const theirs = async (on: Hired, who = kiara) =>
    (await delivery.options.theirs(who, on.projectId)).find((item) => item.id === on.optionId);

  it("is for a vendor they chose that can be rung, and for that family alone", async () => {
    const waiting = await delivery.options.sent(id, "Waiting");
    await keep(waiting.vendor.id);
    const early = { projectId: id, optionId: waiting.id, vendorId: waiting.vendor.id };
    const refused = await share(early, true);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toBe("The family can ring them once it has chosen them");

    const on = await delivery.hired(id, kiara, "Rung");
    expect((await share(on, true)).status, "nobody to ring yet").toBe(409);
    expect((await keep(on.vendorId)).status).toBe(200);
    expect(await theirs(on)).not.toHaveProperty("contact");
    const shared = await share(on, true);
    expect(shared.status, JSON.stringify(shared.body)).toBe(200);
    expect(shared.body.data).toMatchObject({ isContactShared: true });
    expect(JSON.stringify(shared.body)).not.toContain(CONTACT.phone);
    expect(await theirs(on)).toMatchObject({ contact: CONTACT });

    // The same vendor on another wedding says nothing to that family.
    const other = await delivery.options.wedding("Ring others");
    const stranger = await delivery.options.approver("ring-s", other);
    const elsewhere = await delivery.hiredToo(other, stranger, on.vendorId);
    expect(await theirs(elsewhere, stranger)).not.toHaveProperty("contact");
  });

  it("is the contact as it is now, until AMPM takes it back", async () => {
    const on = await delivery.hired(id, kiara, "Changed");
    await keep(on.vendorId);
    await share(on, true, SA);
    await keep(on.vendorId, { ...CONTACT, contactName: "Noor" });
    expect(await theirs(on)).toMatchObject({ contact: { contactName: "Noor" } });
    await keep(on.vendorId, { contactName: "Noor", phone: null, email: null });
    expect(await theirs(on), "a name can't be rung").not.toHaveProperty("contact");
    await keep(on.vendorId);
    expect((await share(on, false)).body.data).toMatchObject({ isContactShared: false });
    expect((await share(on, false)).status, "no change").toBe(200);
    expect(await theirs(on)).not.toHaveProperty("contact");
    const audits = (await auditsOf(delivery.suite, on.optionId)).slice(-2);
    expect(audits).toMatchObject([
      { action: "share", afterJson: { shareContact: true } },
      { action: "update", afterJson: { shareContact: false } },
    ]);
    expect(JSON.stringify(audits)).not.toContain(CONTACT.phone);
  });

  it("ends when the vendor comes off the wedding", async () => {
    const on = await delivery.hired(id, kiara, "Gone");
    await keep(on.vendorId);
    await share(on, true);
    const off = await delivery.at(delivery.vc, "post", on, "/cancel", { reason: "Away" });
    expect(off.status, JSON.stringify(off.body)).toBe(200);
    expect(await delivery.standing(on)).toMatchObject({ isContactShared: false });
    expect(await theirs(on)).not.toHaveProperty("contact");
    expect((await share(on, true)).status).toBe(409);
  });

  it("is for who keeps the contacts to choose", async () => {
    const on = await delivery.hired(id, kiara, "Chooser");
    await keep(on.vendorId);
    for (const subject of [PM, FA]) {
      expect((await share(on, true, subject)).status, subject).toBe(403);
    }
    expect((await share(on, true, kiara.subject)).status).not.toBe(200);
    expect(await theirs(on)).not.toHaveProperty("contact");
  });
});
