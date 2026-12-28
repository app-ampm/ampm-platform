import { describe, expect, it } from "vitest";

import { whatsappRef, whatsappReport, whatsappReportsOf } from "./whatsapp-events.js";

/*
 * Offline contract tests for what Meta posts to AMPM (D-439). The shapes follow Meta's own pages ("Status messages webhook
 * reference", "Create a webhook endpoint"); the numbers, names and ids are made up.
 */

const NUMBER = "919876543210";
const ID = "wamid.HBgMOTE5ODc2NTQzMjEwFQIAERgSNDU2";
const SECONDS = "1798365600";
const AT = "2026-12-27T10:00:00.000Z";

const status = (over: object = {}) => ({
  ...{ id: ID, status: "delivered", timestamp: SECONDS, recipient_id: NUMBER },
  conversation: { id: "c1", origin: { type: "utility" } },
  pricing: { billable: true, pricing_model: "PMP", category: "utility" },
  ...over,
});
const failure = (code: number) => ({
  code,
  title: "Message undeliverable",
  message: "Message undeliverable",
  error_data: { details: `Could not deliver to ${NUMBER}` },
  href: "/documentation/business-messaging/whatsapp/support/error-codes",
});
const change = (value: object, field = "messages") => ({ field, value });
const statuses = (...all: object[]) =>
  change({
    messaging_product: "whatsapp",
    metadata: { display_phone_number: "15550000000", phone_number_id: "106540352242922" },
    contacts: [{ profile: { name: "Synthetic Person" }, wa_id: NUMBER }],
    statuses: all,
  });
const notice = (...changes: object[]) => ({
  object: "whatsapp_business_account",
  entry: [{ id: "102290129340398", changes }],
});

describe("what Meta reports of a message (D-439)", () => {
  it("reads a failure with Meta's code and time", () => {
    const reports = whatsappReportsOf(
      notice(statuses(status({ status: "failed", errors: [failure(131026)] }))),
    );
    expect(reports).toEqual([{ ref: whatsappRef(ID), status: "failed", at: AT, code: 131026 }]);
  });

  it("takes `delivered`, and `read`, which may come alone, but not `sent` or `played`", () => {
    const all = ["sent", "delivered", "read", "played"].map((each) => status({ status: each }));
    const read = whatsappReportsOf(notice(statuses(...all)));
    expect(read?.map((report) => report.status)).toEqual(["delivered", "read"]);
  });

  it("reads every report of a batch, over all its entries and changes", () => {
    const { entry } = notice(
      statuses(status({ id: "a" }), status({ id: "b" })),
      statuses(status({ id: "c" })),
    );
    const batch = { object: "whatsapp_business_account", entry: [...entry, ...entry] };
    expect(whatsappReportsOf(batch)).toHaveLength(6);
  });

  it("keeps no number, name or words, though Meta's id spells the number out", () => {
    const [report] = whatsappReportsOf(notice(statuses(status({ errors: [failure(1)] })))) ?? [];
    expect(Buffer.from(ID.slice("wamid.".length), "base64").toString("latin1")).toContain(NUMBER);
    const stored = JSON.stringify(report);
    for (const personal of [NUMBER, ID, "Synthetic Person", "Could not deliver"]) {
      expect(stored).not.toContain(personal);
    }
    expect(whatsappReport.parse(JSON.parse(stored))).toEqual(report);
  });

  it("does not lose a failure for a time or an error it can't read", () => {
    const odd = status({ status: "failed", timestamp: "soon", errors: "none" });
    expect(whatsappReportsOf(notice(statuses(odd)))).toEqual([
      { ref: whatsappRef(ID), status: "failed", at: expect.any(String), code: null },
    ]);
  });

  it("reads nothing of what people write to the number, or of another subject", () => {
    const written = change({ messages: [{ from: NUMBER, id: ID, text: { body: "Namaste" } }] });
    const template = change({ event: "APPROVED" }, "message_template_status_update");
    const odd = change({ statuses: "none" });
    expect(whatsappReportsOf(notice(written, template, odd))).toEqual([]);
  });

  it("knows what is no request of Meta's", () => {
    for (const other of [null, [], {}, { object: "page", entry: [] }, { object: "x" }]) {
      expect(whatsappReportsOf(other)).toBeNull();
    }
  });
});
