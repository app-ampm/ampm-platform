import { wholeConfigurationsList } from "./admin.test-utils";
import { ruleGroups, type RuleGroup, type RuleLine } from "./rules";
import { isUnset, ruleKinds, rulesOfKind, rulesWith, unsetRules } from "./rules.find";

const GROUPS = ruleGroups(wholeConfigurationsList({ replyTo: null, helpContact: null }).entries);

const names = (groups: readonly RuleGroup[]): string[] =>
  groups.flatMap(({ lines }) => lines.map(({ name }) => name));

const unsetOf = (count: number): readonly RuleLine[] =>
  Array.from({ length: count }, (_, index) => ({
    settingKey: "hotel.verification_policy",
    path: `field${index}`,
    name: `Rule ${index + 1}`,
    note: undefined,
    value: "Not set",
  }));

const inOneGroup = (lines: readonly RuleLine[]) => [
  { key: "hotels" as const, title: "Hotels", lines: [...lines] },
];

describe("rulesWith", () => {
  it("finds a rule by any of its words, whatever their case and order", () => {
    expect(names(rulesWith(GROUPS, "OLD rates"))).toEqual(["Rates count as old after"]);
    expect(names(rulesWith(GROUPS, "12 hours"))).toEqual(["Your team is signed out after"]);
  });

  it("finds a whole kind by how its name begins", () => {
    const [found] = rulesWith(GROUPS, "signing in");
    expect(found?.title).toBe("Signing in");
    expect(found?.lines).toHaveLength(3);
    // A word inside a kind's name is not enough: every rule of the hotel form would come with "form".
    const all = rulesWith(GROUPS, "").find(({ key }) => key === "form")?.lines.length ?? 0;
    const some = rulesWith(GROUPS, "form").find(({ key }) => key === "form")?.lines.length ?? 0;
    expect(some).toBeLessThan(all);
  });

  it("keeps every rule for no words, and no empty kind for a word nothing has", () => {
    expect(rulesWith(GROUPS, "  ")).toHaveLength(GROUPS.length);
    expect(rulesWith(GROUPS, "elephants")).toEqual([]);
  });
});

describe("the rules with no value yet", () => {
  it("counts a rule nobody has set, and not a target that may stay empty", () => {
    expect(isUnset({ settingKey: "hotel_form.policy", value: "Not set" })).toBe(true);
    expect(isUnset({ settingKey: "hotel_form.policy", value: "Test forms only" })).toBe(false);
    expect(isUnset({ settingKey: "finance.margin_target", value: "Not set" })).toBe(false);
  });

  it("says how many there are and names the first two", () => {
    const said = (count: number) => unsetRules(inOneGroup(unsetOf(count)), isUnset);
    expect(said(0)).toBeNull();
    expect(said(1)).toMatchObject({ title: "One rule has no value yet", names: "“Rule 1”" });
    expect(said(2)).toMatchObject({
      title: "Two rules have no value yet",
      names: "“Rule 1” and “Rule 2”",
    });
    expect(said(5)).toMatchObject({
      title: "Five rules have no value yet",
      names: "“Rule 1”, “Rule 2” and three more",
    });
  });
});

describe("the kinds of rule", () => {
  it("lists each with how many it has, and those with no value while there are some", () => {
    const kinds = ruleKinds(GROUPS, isUnset);
    expect(kinds[0]).toEqual({ value: "all", label: "All rules", count: names(GROUPS).length });
    expect(kinds[1]).toMatchObject({ value: "unset", label: "Not set yet" });
    expect(kinds.slice(2).map(({ label }) => label)).toEqual([
      "Hotels",
      "Signing in",
      "The hotel form",
    ]);
    // Someone who may not set them is not told to.
    expect(ruleKinds(GROUPS, () => false).map(({ value }) => value)).not.toContain("unset");
  });

  it("shows one kind, or those with no value under their own headings", () => {
    expect(rulesOfKind(GROUPS, "hotels", isUnset).map(({ key }) => key)).toEqual(["hotels"]);
    const unset = rulesOfKind(GROUPS, "unset", isUnset);
    expect(unset.map(({ key }) => key)).toEqual(["form"]);
    expect(unset.flatMap(({ lines }) => lines).every(isUnset)).toBe(true);
    expect(rulesOfKind(GROUPS, "all", isUnset)).toBe(GROUPS);
  });
});
