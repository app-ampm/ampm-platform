import { CONFIG_REGISTRY } from "@ampm/core";

import { validateConfigDraft } from "./configuration.edit";
import { ruleGroups, ruleName } from "./rules";
import { channelsOn, duration, megabytes, switchesOn } from "./rules.values";

/** The page's value for one rule. */
function valueOf(key: string, value: unknown, path: string): string | undefined {
  return ruleGroups([{ key, value }])
    .flatMap((group) => group.lines)
    .find((line) => line.path === path)?.value;
}

describe("ruleGroups", () => {
  it("sorts the stored values into their panels, in the page's order, and leaves out empty ones", () => {
    const groups = ruleGroups([
      { key: "hotel_form.policy", value: { mode: "test_only" } },
      { key: "session.idle_timeouts", value: { staffMinutes: 720 } },
      { key: "hotel.verification_policy", value: { maxAgeDays: 90 } },
    ]);
    expect(groups.map((group) => group.title)).toEqual(["Hotels", "Signing in", "The hotel form"]);
    expect(groups[0]?.lines[0]).toEqual({
      settingKey: "hotel.verification_policy",
      path: "maxAgeDays",
      name: "Rates count as old after",
      note: "Counted from the day someone checked them",
      value: "90 days",
    });
  });

  it("shows a setting or a field it has no words for, under Other", () => {
    const groups = ruleGroups([
      { key: "brand.new_key", value: { isOpen: true } },
      { key: "hotel.verification_policy", value: { maxAgeDays: 90, graceDays: 3 } },
    ]);
    expect(groups.at(-1)?.title).toBe("Other");
    expect(groups.at(-1)?.lines.map(({ name, note, value }) => [name, note, value])).toEqual([
      ["Is open", "Brand new key", "On"],
      ["Grace days", "Hotel verification policy", "3"],
    ]);
  });

  it("has words for every value the platform stores today", () => {
    const entries = Object.entries(CONFIG_REGISTRY)
      .filter(([key]) => key !== "notification.templates")
      .map(([key, entry]) => ({ key, value: entry.default }));
    expect(ruleGroups(entries).find((group) => group.key === "other")).toBeUndefined();
  });

  it("says a value that is missing is not set", () => {
    expect(valueOf("hotel.verification_policy", {}, "maxAgeDays")).toBe("Not set");
    expect(valueOf("hotel_form.policy", { replyTo: null }, "replyTo")).toBe("Not set");
  });

  it("says a reminder that is turned off never goes", () => {
    const reminders = { visitReminderDays: 0, stepReminderDays: 3, stepsTogetherMinutes: 60 };
    const said = (path: string) => valueOf("consultancy.client_notices", reminders, path);
    expect(said("visitReminderDays")).toBe("Never");
    expect(said("stepReminderDays")).toBe("3 days before");
    expect(said("stepsTogetherMinutes")).toBe("1 hour");
  });

  it("says when a wedding's family is reminded to pay (D-325)", () => {
    const setting = "finance.payment_reminders";
    const value = { remindDaysBefore: 3, remindLateEveryDays: 7, remindLateTimes: 0 };
    expect(valueOf(setting, value, "remindDaysBefore")).toBe("3 days before");
    expect(valueOf(setting, value, "remindLateEveryDays")).toBe("7 days");
    expect(valueOf(setting, value, "remindLateTimes")).toBe("Never");
  });

  it("says which account families pay into by its last digits (D-326)", () => {
    const account = { accountName: "AMPM Sample", accountNumber: "000000001234" };
    const said = (value: object, path: string) => valueOf("finance.bank_details", value, path);
    expect(said(account, "accountName")).toBe("AMPM Sample");
    expect(said(account, "accountNumber")).toBe("The account ending 1234");
    expect(said({ accountNumber: null }, "accountNumber")).toBe("Not set");
    expect(valueOf("budget.family_view", { showsPlanned: false }, "showsPlanned")).toBe("No");
  });

  it("says what AMPM means to keep of a wedding, once somebody set it (D-342)", () => {
    const said = (percent: number) => valueOf("finance.margin_target", { percent }, "percent");
    expect(said(18)).toBe("18%");
    expect(said(0)).toBe("Not set");
    const value = CONFIG_REGISTRY["finance.final_account"].default;
    expect(valueOf("finance.final_account", value, "secondPerson")).toBe("Yes");
  });

  it("says how far a change goes before others look again (D-327)", () => {
    const value = CONFIG_REGISTRY["weddings.large_changes"].default;
    const said = (path: string) => valueOf("weddings.large_changes", value, path);
    const paths = ["linePercent", "totalPercent", "seniorPercent", "reviewDays"];
    expect(paths.map(said)).toEqual(["10%", "5%", "15%", "3 days"]);
  });

  it("says how long a vendor's word about its dates counts (D-328)", () => {
    const value = CONFIG_REGISTRY["vendors.availability"].default;
    expect(valueOf("vendors.availability", value, "maxAgeDays")).toBe("30 days");
  });

  it("says when a quiet guest hears from us again (D-375)", () => {
    const value = CONFIG_REGISTRY["guests.reminders"].default;
    const said = (path: string) => valueOf("guests.reminders", value, path);
    expect(["everyDays", "times", "callAfterDays"].map(said)).toEqual([
      "7 days",
      "2 reminders",
      "2 days",
    ]);
  });

  it("says how early we hear that rooms go back to a hotel (D-382)", () => {
    const value = CONFIG_REGISTRY["rooms.release"].default;
    expect(valueOf("rooms.release", value, "remindDaysBefore")).toBe("7 days before");
    const draft = (remindDaysBefore: string) =>
      validateConfigDraft("rooms.release", { remindDaysBefore });
    expect(draft("10").value).toEqual({ remindDaysBefore: 10 });
    expect(draft("0").value).toBeUndefined();
  });

  it("says after how long a serious incident goes up (D-411)", () => {
    const value = CONFIG_REGISTRY["wedding_day.incidents"].default;
    expect(valueOf("wedding_day.incidents", value, "criticalMinutes")).toBe("15 minutes");
    expect(valueOf("wedding_day.incidents", value, "highMinutes")).toBe("15 minutes");
    const draft = { criticalMinutes: "5", highMinutes: "0" };
    expect(validateConfigDraft("wedding_day.incidents", draft).value).toBeUndefined();
    expect(
      validateConfigDraft("wedding_day.incidents", { ...draft, highMinutes: "20" }).value,
    ).toEqual({ criticalMinutes: 5, highMinutes: 20 });
  });

  it("says how long a family reads its closed wedding, and is told of its last day (D-427, D-429)", () => {
    const value = CONFIG_REGISTRY["wedding_day.closing"].default;
    expect(valueOf("wedding_day.closing", value, "readMonths")).toBe("3 months");
    const given = (readMonths: string) =>
      validateConfigDraft("wedding_day.closing", { readMonths, remindDays: "7", againDays: "14" })
        .value;
    expect(valueOf("wedding_day.closing", value, "remindDays")).toBe("14 days before");
    expect(valueOf("wedding_day.closing", value, "againDays")).toBe("30 days");
    expect(given("6")).toEqual({ readMonths: 6, remindDays: 7, againDays: 14 });
    expect(given("25")).toBeUndefined();
  });

  it("says what a phone keeps, and when it closes (D-412)", () => {
    const value = CONFIG_REGISTRY["wedding_day.phone"].default;
    const shown = (path: string) => valueOf("wedding_day.phone", value, path);
    expect(["daysBefore", "daysAfter", "closesAfterHours", "signInHours"].map(shown)).toEqual([
      "7 days before",
      "2 days",
      "72 hours",
      "72 hours",
    ]);
    const draft = { daysBefore: "3", daysAfter: "0", closesAfterHours: "6", signInHours: "24" };
    expect(validateConfigDraft("wedding_day.phone", draft).value).toBeUndefined();
    expect(
      validateConfigDraft("wedding_day.phone", { ...draft, closesAfterHours: "24" }).value,
    ).toEqual({ daysBefore: 3, daysAfter: 0, closesAfterHours: 24, signInHours: 24 });
  });

  it("says how long a day on the roster may be before it warns (D-409)", () => {
    const value = CONFIG_REGISTRY["wedding_day.roster"].default;
    expect(valueOf("wedding_day.roster", value, "longestDayHours")).toBe("12 hours");
    const draft = (longestDayHours: string) =>
      validateConfigDraft("wedding_day.roster", { longestDayHours });
    expect(draft("10").value).toEqual({ longestDayHours: 10 });
    expect(draft("3").value).toBeUndefined();
  });

  it("says how long details are kept, never longer than guests were told (D-395)", () => {
    const value = CONFIG_REGISTRY["retention.periods"].default;
    const shown = (path: string) => valueOf("retention.periods", value, path);
    expect(["identityDays", "guestMonths", "leadMonths", "proposeDaysBefore"].map(shown)).toEqual([
      ...["30 days", "12 months", "24 months", "7 days before"],
    ]);
    const kept = {
      identityDays: "30",
      guestMonths: "12",
      leadMonths: "24",
      proposeDaysBefore: "7",
    };
    const draft = (changed: object) =>
      validateConfigDraft("retention.periods", { ...kept, ...changed });
    expect(draft({ leadMonths: "36" }).value).toEqual({ ...value, leadMonths: 36 });
    expect(draft({ identityDays: "31" }).value).toBeUndefined();
    expect(draft({ guestMonths: "13" }).value).toBeUndefined();
  });

  it("says how early a vendor should have signed (D-340)", () => {
    const value = CONFIG_REGISTRY["vendors.confirmation"].default;
    expect(valueOf("vendors.confirmation", value, "daysBefore")).toBe("30 days before");
    const draft = (daysBefore: string) =>
      validateConfigDraft("vendors.confirmation", { daysBefore });
    expect(draft("45").value).toEqual({ daysBefore: 45 });
    expect(draft("0").value).toBeUndefined();
    expect(draft("366").value).toBeUndefined();
  });

  it("says who of a family answers about a vendor's price (D-332)", () => {
    const value = CONFIG_REGISTRY["approvals.policy"].default;
    expect(valueOf("approvals.policy", value, "vendorProposalDecisions")).toBe("1 person");
    expect(ruleName("approvals.policy", "vendorProposalDecisions")).toBe(
      "Who must say yes to a vendor’s price",
    );
  });

  it("names a field as the page does", () => {
    expect(ruleName("hotel.verification_policy", "maxAgeDays")).toBe("Rates count as old after");
    expect(ruleName("hotel.verification_policy", "graceDays")).toBe("Grace days");
  });
});

describe("rules.values", () => {
  it("writes minutes in the largest whole unit", () => {
    expect([720, 43200, 45, 60].map(duration)).toEqual([
      "12 hours",
      "30 days",
      "45 minutes",
      "1 hour",
    ]);
  });

  it("writes a size, the ways out and the switches in words", () => {
    expect(megabytes(20 * 1024 * 1024)).toBe("20 MB");
    expect(channelsOn({ inApp: true, email: true, sms: false })).toBe("In the app and email");
    expect(channelsOn({})).toBe("None");
    expect(switchesOn({ beta: true, legacy: false })).toBe("1 on");
    expect(switchesOn({})).toBe("None on");
  });
});
