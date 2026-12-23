import { CONFIG_REGISTRY } from "@ampm/core";

import {
  configDraftFromValue,
  configEditFields,
  configOptionLabel,
  isEditableConfigKey,
  validateConfigDraft,
} from "./configuration.edit";

describe("configuration.edit", () => {
  describe("isEditableConfigKey", () => {
    it("is true for a key with an editor, false for templates and for an unknown key", () => {
      expect(isEditableConfigKey("session.idle_timeouts")).toBe(true);
      expect(isEditableConfigKey("feature.flags")).toBe(true);
      // Notification templates have their own screen; an unrecognised key has no editor.
      expect(isEditableConfigKey("notification.templates")).toBe(false);
      expect(isEditableConfigKey("brand.new_key")).toBe(false);
    });
  });

  it("lists an enum field's options and labels them readably", () => {
    const [field] = configEditFields("consultancy.chargeable_services");
    expect(field?.kind).toBe("enumSet");
    expect(field?.options).toContain("site_visit");
    expect(configOptionLabel("site_visit")).toBe("Site visit");
  });

  describe("configDraftFromValue", () => {
    it("turns numbers into text inputs", () => {
      const draft = configDraftFromValue("session.idle_timeouts", {
        staffMinutes: 720,
        clientMinutes: 43200,
        demoMinutes: 43200,
      });
      expect(draft).toEqual({ staffMinutes: "720", clientMinutes: "43200", demoMinutes: "43200" });
    });

    it("turns a flag record into ordered name/enabled rows", () => {
      const draft = configDraftFromValue("feature.flags", { beta: true, legacy: false });
      expect(draft.flags).toEqual([
        { name: "beta", enabled: true },
        { name: "legacy", enabled: false },
      ]);
    });

    it("keeps a chosen enum set as its array", () => {
      const draft = configDraftFromValue("consultancy.chargeable_services", {
        chargeableServiceKeys: ["negotiation", "site_visit"],
      });
      expect(draft.chargeableServiceKeys).toEqual(["negotiation", "site_visit"]);
    });
  });

  describe("validateConfigDraft", () => {
    it("assembles a valid integer value and reports no errors", () => {
      const result = validateConfigDraft("session.idle_timeouts", {
        staffMinutes: "600",
        clientMinutes: "43200",
        demoMinutes: "43200",
      });
      expect(result.value).toEqual({
        staffMinutes: 600,
        clientMinutes: 43200,
        demoMinutes: 43200,
      });
      expect(result.fieldErrors).toEqual({});
    });

    it("rejects a non-numeric field with a message and no value", () => {
      const result = validateConfigDraft("hotel.verification_policy", { maxAgeDays: "soon" });
      expect(result.value).toBeUndefined();
      expect(result.fieldErrors.maxAgeDays).toBe("Enter a whole number");
    });

    it("enforces each field's own bound: positive for max-age, non-negative for the notice window", () => {
      const zeroMaxAge = validateConfigDraft("hotel.verification_policy", { maxAgeDays: "0" });
      expect(zeroMaxAge.value).toBeUndefined();
      expect(zeroMaxAge.fieldErrors.maxAgeDays).toBe("This has to be 1 or more");
      // The notice window is `.nonnegative()`, so zero is allowed.
      expect(
        validateConfigDraft("subscription.policy", { expiryNoticeDays: "0", unpaidOrderDays: "7" })
          .value,
      ).toEqual({ expiryNoticeDays: 0, unpaidOrderDays: 7 });
      expect(
        validateConfigDraft("subscription.policy", { expiryNoticeDays: "7", unpaidOrderDays: "0" })
          .fieldErrors.unpaidOrderDays,
      ).toBe("This has to be 1 or more");
      expect(
        validateConfigDraft("subscription.policy", { expiryNoticeDays: "-3" }).fieldErrors
          .expiryNoticeDays,
      ).toBe("This can’t be less than 0");
    });

    it("assembles booleans and an enum set", () => {
      expect(
        validateConfigDraft("notification.default_channels", {
          inApp: true,
          email: false,
          sms: false,
          whatsapp: true,
          push: false,
        }).value,
      ).toEqual({ inApp: true, email: false, sms: false, whatsapp: true, push: false });
      expect(
        validateConfigDraft("consultancy.chargeable_services", {
          chargeableServiceKeys: ["negotiation"],
        }).value,
      ).toEqual({ chargeableServiceKeys: ["negotiation"] });
    });

    it("assembles a flag map and rejects blank or duplicate flag names", () => {
      expect(
        validateConfigDraft("feature.flags", {
          flags: [
            { name: "beta", enabled: true },
            { name: "legacy", enabled: false },
          ],
        }).value,
      ).toEqual({ beta: true, legacy: false });

      const blank = validateConfigDraft("feature.flags", {
        flags: [{ name: "  ", enabled: true }],
      });
      expect(blank.value).toBeUndefined();
      expect(blank.formError).toBe("Give every feature a name");

      const duplicate = validateConfigDraft("feature.flags", {
        flags: [
          { name: "beta", enabled: true },
          { name: "beta", enabled: false },
        ],
      });
      expect(duplicate.value).toBeUndefined();
      expect(duplicate.formError).toBe("Two features can’t have the same name");
    });

    it("round-trips a value through the draft and back", () => {
      const original = { staffMinutes: 120, clientMinutes: 240, demoMinutes: 360 };
      const draft = configDraftFromValue("session.idle_timeouts", original);
      expect(validateConfigDraft("session.idle_timeouts", draft).value).toEqual(original);
    });

    it("rejects an editor-shaped value the key's schema refuses (the drift backstop)", () => {
      // The chip UI only offers valid options, but the enum assembly copies the draft as-is, so a key
      // the schema does not know reaches the final `schema.safeParse` guard and is refused there.
      const result = validateConfigDraft("consultancy.chargeable_services", {
        chargeableServiceKeys: ["not_a_real_service"],
      });
      expect(result.value).toBeUndefined();
      expect(result.formError).toBe("That doesn’t work for this rule. Check each part again.");
    });

    it("edits the disk guard in whole GiB, refusing a floor under 9 or a warning level not above it", () => {
      expect(isEditableConfigKey("storage.disk_guard")).toBe(true);
      expect(configEditFields("storage.disk_guard").map((field) => field.path)).toEqual([
        "floorGiB",
        "warnGiB",
      ]);
      const valid = validateConfigDraft("storage.disk_guard", { floorGiB: "10", warnGiB: "15" });
      expect(valid.value).toEqual({ floorGiB: 10, warnGiB: 15 });
      const lowFloor = validateConfigDraft("storage.disk_guard", { floorGiB: "8", warnGiB: "12" });
      expect(lowFloor.fieldErrors["floorGiB"]).toBe("This has to be 9 or more");
      const level = validateConfigDraft("storage.disk_guard", { floorGiB: "12", warnGiB: "12" });
      expect(level.value).toBeUndefined();
      expect(level.formError).toBe("That doesn’t work for this rule. Check each part again.");
    });
  });

  it("edits when a wedding's family is reminded to pay, within bounds (D-325)", () => {
    const value = { remindDaysBefore: 3, remindLateEveryDays: 7, remindLateTimes: 3 };
    const draft = configDraftFromValue("finance.payment_reminders", value);
    expect(validateConfigDraft("finance.payment_reminders", draft).value).toEqual(value);
    const every = { ...draft, remindLateEveryDays: "0" };
    expect(validateConfigDraft("finance.payment_reminders", every).value).toBeUndefined();
  });

  it("takes AMPM's account whole or not at all, as it is printed (D-326)", () => {
    const key = "finance.bank_details";
    const account = {
      accountName: "AMPM Sample Account",
      bankName: "Sample Bank",
      accountNumber: "0000 0000 0000",
      ifsc: "smpl0000000",
    };
    expect(validateConfigDraft(key, account).value).toEqual({
      ...account,
      accountNumber: "000000000000",
      ifsc: "SMPL0000000",
    });
    const empty = { accountName: "", bankName: "", accountNumber: "", ifsc: "" };
    expect(validateConfigDraft(key, empty).value).toMatchObject({ accountNumber: null });
    expect(validateConfigDraft(key, { ...account, bankName: "" }).fieldErrors).toEqual({
      bankName: "Fill this in, or leave all four empty",
    });
    expect(validateConfigDraft(key, { ...account, ifsc: "SMPL12" }).fieldErrors).toEqual({
      ifsc: "Enter the 11 letters and digits, such as ABCD0123456",
    });
    const hidden = configDraftFromValue("budget.family_view", { showsPlanned: false });
    expect(validateConfigDraft("budget.family_view", hidden).value).toEqual({
      showsPlanned: false,
    });
  });

  it("keeps the limits of a large change between one and a hundred percent (D-327)", () => {
    const key = "weddings.large_changes";
    const value = CONFIG_REGISTRY[key].default;
    const draft = configDraftFromValue(key, value);
    expect(validateConfigDraft(key, draft).value).toEqual(value);
    const never = validateConfigDraft(key, { ...draft, linePercent: "0", seniorPercent: "101" });
    expect(Object.keys(never.fieldErrors ?? {})).toEqual(["linePercent", "seniorPercent"]);
  });

  it("keeps a vendor's word about its dates for a day at least (D-328)", () => {
    const key = "vendors.availability";
    expect(validateConfigDraft(key, { maxAgeDays: "14" }).value).toEqual({ maxAgeDays: 14 });
    expect(validateConfigDraft(key, { maxAgeDays: "0" }).value).toBeUndefined();
  });

  describe("the legal versions (D-231)", () => {
    it("edits both versions as text, refusing a blank one", () => {
      expect(isEditableConfigKey("legal.versions")).toBe(true);
      expect(configEditFields("legal.versions").map((field) => field.path)).toEqual([
        "privacy",
        "terms",
      ]);
      const valid = validateConfigDraft("legal.versions", {
        privacy: " 2027-01 ",
        terms: "2026-10",
      });
      expect(valid.value).toEqual({ privacy: "2027-01", terms: "2026-10" });
      const blank = validateConfigDraft("legal.versions", { privacy: "", terms: "2026-10" });
      expect(blank.value).toBeUndefined();
    });
  });

  describe("the hotel information form's policy (D-188 §6)", () => {
    const POLICY = "hotel_form.policy";
    const base = configDraftFromValue(POLICY, CONFIG_REGISTRY["hotel_form.policy"].default);

    it("edits the mode as a single choice, the limits as whole numbers, the addresses as text", () => {
      expect(isEditableConfigKey(POLICY)).toBe(true);
      expect(configEditFields(POLICY).map((field) => [field.path, field.kind])).toEqual([
        ["mode", "choice"],
        ["linkValidityDays", "int"],
        ["maxExtensionDays", "int"],
        ["statusOnlyDays", "int"],
        ["maxPeople", "int"],
        ["replyTo", "text"],
        ["helpContact", "text"],
        ["smsDailyCap", "int"],
      ]);
      expect(configEditFields(POLICY)[0]?.options).toEqual(["off", "test_only", "on"]);
      expect(configOptionLabel("test_only")).toBe("Only in tests");
    });

    it("starts from the stored value, empty text where none is set", () => {
      expect(base).toEqual({
        mode: "off",
        linkValidityDays: "30",
        maxExtensionDays: "60",
        statusOnlyDays: "7",
        maxPeople: "10",
        replyTo: "",
        helpContact: "",
        smsDailyCap: "300",
      });
    });

    it("assembles the policy: the chosen mode, the numbers, a blank text as none", () => {
      const result = validateConfigDraft(POLICY, {
        ...base,
        mode: "test_only",
        replyTo: " Desk@AMPM.example ",
      });
      expect(result.fieldErrors).toEqual({});
      expect(result.value).toEqual({
        mode: "test_only",
        linkValidityDays: 30,
        maxExtensionDays: 60,
        statusOnlyDays: 7,
        maxPeople: 10,
        replyTo: "desk@ampm.example",
        helpContact: null,
        smsDailyCap: 300,
      });
    });

    it("edits the daily SMS cap (D-189 §3), so a save never resets it to the default", () => {
      const raised = validateConfigDraft(POLICY, { ...base, smsDailyCap: "450" });
      expect(raised.value).toMatchObject({ smsDailyCap: 450 });
      const bounds = validateConfigDraft(POLICY, { ...base, smsDailyCap: "0" });
      expect(bounds.fieldErrors).toEqual({ smsDailyCap: "This has to be 1 or more" });
      const over = validateConfigDraft(POLICY, { ...base, smsDailyCap: "10001" });
      expect(over.fieldErrors).toEqual({ smsDailyCap: "This has to be 10000 or less" });
    });

    it("holds each number to its bounds, in words", () => {
      const result = validateConfigDraft(POLICY, {
        ...base,
        linkValidityDays: "91",
        maxExtensionDays: "61",
        statusOnlyDays: "-1",
        maxPeople: "0",
      });
      expect(result.value).toBeUndefined();
      expect(result.fieldErrors).toEqual({
        linkValidityDays: "This has to be 90 or less",
        maxExtensionDays: "This has to be 60 or less",
        statusOnlyDays: "This can’t be less than 0",
        maxPeople: "This has to be 1 or more",
      });
    });

    it("refuses a mode outside the choices, a malformed reply-to and an over-long help contact", () => {
      const result = validateConfigDraft(POLICY, {
        ...base,
        mode: "paused",
        replyTo: "desk",
        helpContact: "x".repeat(301),
      });
      expect(result.value).toBeUndefined();
      expect(result.fieldErrors).toEqual({
        mode: "Choose one",
        helpContact: "Keep it to 300 characters",
      });
      const email = validateConfigDraft(POLICY, { ...base, replyTo: "desk" });
      expect(email.value).toBeUndefined();
      expect(email.fieldErrors).toEqual({ replyTo: "Enter an email such as desk@ampm.example" });
    });
  });
});
