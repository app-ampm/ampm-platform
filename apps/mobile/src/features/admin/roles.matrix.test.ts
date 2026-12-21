import type { CapabilityView } from "@ampm/core";

import { capabilityViewFixture, roleViewFixture } from "./admin.test-utils";
import { ROLE_AREAS, reachInto, reachInWords } from "./roles.matrix";

/** A permission on one of the areas' rows of the matrix: `can("crm.leads", "read")`. */
function can(row: string, action: string, scope: CapabilityView["scope"] = "all"): CapabilityView {
  const [module = "", resource = ""] = row.split(".");
  return capabilityViewFixture({
    id: `${row}.${action}:${scope}`,
    module,
    resource,
    action: action as CapabilityView["action"],
    scope,
  });
}

function area(key: string) {
  const found = ROLE_AREAS.find((entry) => entry.key === key);
  if (!found) throw new Error(`no area ${key}`);
  return found;
}

describe("reachInto", () => {
  it("is everything only when the role may change what it sees everywhere", () => {
    expect(reachInto([can("crm.leads", "read"), can("crm.leads", "update")], area("leads"))).toBe(
      "all",
    );
    expect(reachInto([can("crm.leads", "read")], area("leads"))).toBe("read");
  });

  it("is theirs when no permission reaches past the weddings they are on", () => {
    const held = [
      can("projects.wedding_projects", "read", "assigned"),
      can("projects.wedding_projects", "update", "assigned"),
    ];
    expect(reachInto(held, area("weddings"))).toBe("theirs");
  });

  it("is none for a role with nothing on that row, whatever else it holds", () => {
    expect(reachInto([can("crm.leads_archive", "read")], area("leads"))).toBe("none");
    expect(reachInto([], area("hotel-cost"))).toBe("none");
  });

  it("marks the two columns that show what AMPM pays", () => {
    expect(ROLE_AREAS.filter((entry) => entry.isCost).map((entry) => entry.label)).toEqual([
      "Hotel cost",
      "Vendor cost",
    ]);
  });
});

describe("reachInWords", () => {
  it("reads the line of the table aloud, the widest reach first", () => {
    const role = roleViewFixture({
      capabilities: [
        can("crm.leads", "read"),
        can("crm.leads", "update"),
        can("hotels.hotel_profiles_client_fields", "read"),
        can("crm.payments_inbound", "read"),
        can("projects.wedding_projects", "read", "assigned"),
      ],
    });
    expect(reachInWords(role)).toBe("All: leads. Reads: hotels and money. Theirs: weddings.");
  });

  it("says so for a role that reaches all of them, and for one that reaches none", () => {
    const everything = ROLE_AREAS.map((entry) => can(entry.resource, "update"));
    expect(reachInWords(roleViewFixture({ capabilities: everything }))).toBe(
      "Sees and changes everything",
    );
    expect(reachInWords(roleViewFixture())).toBe("None of the eight main areas");
  });
});
