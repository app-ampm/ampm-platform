import {
  capabilityGroups,
  capabilityTitle,
  moduleLabel,
  permissionCountLabel,
  roleSubjects,
  roleSummary,
  roleTypeLabel,
  scopeNote,
} from "./roles.format";
import { capabilityViewFixture, roleViewFixture } from "./admin.test-utils";

const seeBudget = capabilityViewFixture({
  id: "budget.lines.read:all",
  module: "budget",
  resource: "lines",
  scope: "all",
  label: "Read — Budget lines",
});
const changeBudget = capabilityViewFixture({
  id: "budget.lines.update:all",
  module: "budget",
  resource: "lines",
  action: "update",
  scope: "all",
  label: "Update — Budget lines",
});

describe("roles.format", () => {
  it("says who made the role", () => {
    expect(roleTypeLabel(true)).toBe("Built in");
    expect(roleTypeLabel(false)).toBe("Made by your team");
  });

  it("counts permissions in words", () => {
    expect(permissionCountLabel(0)).toBe("Opens nothing yet");
    expect(permissionCountLabel(1)).toBe("1 permission");
    expect(permissionCountLabel(4)).toBe("4 permissions");
  });

  it("names a part of AMPM as the menu does, and a new one by its own name", () => {
    expect(moduleLabel("consultancy")).toBe("Enquiries and proposals");
    expect(moduleLabel("photo_booth")).toBe("Photo booth");
  });

  it("writes one permission in plain words, and how far it reaches", () => {
    expect(capabilityTitle(capabilityViewFixture())).toBe("See: Weddings");
    expect(capabilityTitle(changeBudget)).toBe("Change: Budget lines");
    expect(scopeNote("assigned")).toBe("Only on the weddings they’re on");
    expect(scopeNote("all")).toBeUndefined();
  });

  it("groups permissions by the part of AMPM they are on, each in the alphabet's order", () => {
    const groups = capabilityGroups([
      capabilityViewFixture(),
      changeBudget,
      seeBudget,
      capabilityViewFixture({ id: "c", module: "budget", label: "Read — Advances" }),
    ]);
    expect(groups.map((group) => group.label)).toEqual([
      "Budget, contracts and invoices",
      "Weddings",
    ]);
    expect(groups[0]?.capabilities.map(capabilityTitle)).toEqual([
      "See: Advances",
      "See: Budget lines",
      "Change: Budget lines",
    ]);
  });

  it("gathers what a role may do with one kind of record into one line", () => {
    const [group] = capabilityGroups([changeBudget, seeBudget]);
    if (!group) throw new Error("one group");
    expect(roleSubjects(group)).toEqual([
      expect.objectContaining({ label: "Budget lines", actions: "See, change", note: undefined }),
    ]);
  });

  it("keeps their own weddings on a line apart from everyone's", () => {
    const [group] = capabilityGroups([
      seeBudget,
      { ...changeBudget, id: "x", scope: "assigned", label: "Update — Budget lines (assigned)" },
    ]);
    if (!group) throw new Error("one group");
    expect(roleSubjects(group).map(({ actions, note }) => [actions, note])).toEqual([
      ["See", undefined],
      ["Change", "Only on the weddings they’re on"],
    ]);
  });

  it("summarises a role row for screen readers", () => {
    const role = roleViewFixture({ name: "Sales", capabilities: [capabilityViewFixture()] });
    expect(roleSummary(role)).toBe("Sales, built in, 1 permission");
  });
});
