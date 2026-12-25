import { CONFIG_REGISTRY } from "@ampm/core";

import { configDraftFromValue, validateConfigDraft } from "./configuration.edit";

/* The weddings' own rules, edited on the Rules page. */
describe("configuration.edit, the weddings' rules", () => {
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

  it("keeps the reminders to guests within what a guest puts up with (D-375)", () => {
    const key = "guests.reminders";
    const value = CONFIG_REGISTRY[key].default;
    const draft = configDraftFromValue(key, value);
    expect(validateConfigDraft(key, draft).value).toEqual({
      everyDays: 7,
      times: 2,
      callAfterDays: 2,
    });
    expect(validateConfigDraft(key, { ...draft, times: "0" }).value).toMatchObject({ times: 0 });
    const never = validateConfigDraft(key, { ...draft, everyDays: "0", times: "6" });
    expect(Object.keys(never.fieldErrors ?? {})).toEqual(["everyDays", "times"]);
  });
});
