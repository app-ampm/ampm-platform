import { Reflector } from "@nestjs/core";
import { ExecutionContextHost } from "@nestjs/core/helpers/execution-context-host.js";
import { isAppError, type Membership } from "@ampm/core";
import {
  CLOSING_ITEMS,
  CLOSING_SUBJECTS,
  RECORD_SUBSCRIPTION_PAYMENT,
  type StaffRole,
} from "@ampm/policy";
import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../common/logger.service.js";
import { requestContext, type RequestContext } from "../common/request-context.js";
import { RequirePermission } from "./decorators.js";
import { PermissionGuard } from "./permission.guard.js";
import type { ClientPrincipal, Principal, StaffPrincipal } from "./principal.types.js";

const MEMBER = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const OTHER = "0192f3a0-7d3e-7b1a-9c2f-0000000000b2";
const BUDGET = "budget.budget_lines_client_facing.read";

/** Routes as a controller declares them; the guard reads the same metadata. */
class Routes {
  @RequirePermission("tasks.incidents.read", { projectParam: "projectId" })
  readIncidents(): void {}

  @RequirePermission("tasks.incidents.update", { projectParam: "projectId" })
  updateIncident(): void {}

  @RequirePermission("tasks.tasks.read", { projectParam: "projectId" })
  readTasks(): void {}

  @RequirePermission("tasks.tasks.delete", { projectParam: "projectId" })
  deleteTask(): void {}

  @RequirePermission("budget.budget_lines_client_facing.read_internal_cost", {
    projectParam: "projectId",
  })
  readInternalCost(): void {}

  // §10 line 624.
  @RequirePermission("projects.close:assigned", { projectParam: "projectId" })
  closeProject(): void {}

  @RequirePermission("functions.readiness_exceptions.authorise_exception", {
    projectParam: "projectId",
  })
  authoriseException(): void {}

  // §10 line 623 spells the same decision as the document does.
  @RequirePermission("functions.readiness.authorise_exception:assigned", {
    projectParam: "projectId",
  })
  authoriseExceptionAsDocumented(): void {}

  // §10 line 616.
  @RequirePermission("budget.lines.read_internal_cost:assigned", { projectParam: "projectId" })
  readInternalCostAsDocumented(): void {}

  // D-125: recording a manual payment changes a subscription's status alone.
  @RequirePermission(RECORD_SUBSCRIPTION_PAYMENT.key, {
    fields: RECORD_SUBSCRIPTION_PAYMENT.fields,
  })
  recordSubscriptionPayment(): void {}

  // §5.2 row 159: the Hotel team's "CRU hotel services".
  @RequirePermission("crm.service_agreements.update", { subject: "hotel" })
  updateAgreement(): void {}

  @RequirePermission("crm.service_agreements.update")
  updateAgreementUnnarrowed(): void {}

  // §5.7 row 220: the Hotel team's "RU hotel lines" and the Vendor Coordinator's "RU vendor lines (a)".
  @RequirePermission(BUDGET, { projectParam: "projectId", sided: true })
  readBudget(): void {}

  // A list names no wedding: the handler narrows to the caller's own (D-304).
  @RequirePermission("tasks.incidents.read", { acrossProjects: true })
  listIncidents(): void {}

  @RequirePermission("tasks.incidents.read")
  listIncidentsUnnarrowed(): void {}

  // What is owed to vendors over every wedding: the Vendor Coordinator's "CR (a) vendor" is their own weddings'.
  @RequirePermission("budget.invoices_received_vendors_hotels.read", {
    acrossProjects: true,
    sided: true,
  })
  listBills(): void {}

  @RequirePermission("budget.invoices_received_vendors_hotels.read", { acrossProjects: true })
  listBillsUnnarrowed(): void {}

  // §5.10: Hospitality reads one "check-in only", and the handler finds out who is checking in (D-392).
  @RequirePermission("guests.identity_documents.read", {
    projectParam: "projectId",
    checks: ["check_in", "break_glass"],
  })
  readIdentity(): void {}

  @RequirePermission("guests.identity_documents.read", { projectParam: "projectId" })
  readIdentityUnchecked(): void {}

  // §5.15: the Vendor Coordinator's "RU vendor completion" is one kind of the closing list's items (D-427).
  @RequirePermission(`${CLOSING_ITEMS}.update`, {
    projectParam: "projectId",
    subjects: CLOSING_SUBJECTS,
  })
  tickClosing(): void {}

  @RequirePermission(`${CLOSING_ITEMS}.update`, { projectParam: "projectId" })
  tickClosingUnnarrowed(): void {}

  open(): void {}
}

function membership(projectId: string): Membership {
  return {
    projectId,
    projectRole: "staff",
    clientSide: null,
    canViewFinance: false,
    canApprove: false,
    canReadIdentity: false,
  };
}

function staff(roles: StaffRole[], projects: string[] = [MEMBER]): StaffPrincipal {
  return {
    type: "staff",
    userId: `user-${roles.join("-")}`,
    name: roles.join("+"),
    email: null,
    phone: null,
    status: "active",
    lastLoginAt: null,
    memberships: projects.map(membership),
    roles,
  };
}

const CLIENT: ClientPrincipal = {
  ...staff([]),
  type: "client",
  memberships: [{ ...membership(MEMBER), projectRole: "client_representative" }],
  entitlements: {
    modules: ["wedding_workspace"],
    readOnlyModules: [],
    hotelReach: [],
    financeReach: [],
    requestTypes: { wedding: [], account: [] },
    signInRefused: false,
  },
};

/** Runs the guard on one route as `principal`, returning what it decided and the access it left. */
function run(principal: Principal | null, route: keyof Routes, projectId = MEMBER) {
  const logger = { info: vi.fn() } as unknown as AppLogger;
  const guard = new PermissionGuard(new Reflector(), logger);
  const request = { params: { projectId } };
  const context = new ExecutionContextHost(
    [request, {}, () => undefined],
    Routes,
    Routes.prototype[route],
  );
  const store: RequestContext = { requestId: "req-1", ip: null, principal, access: null };
  return requestContext.run(store, () => {
    try {
      return { allowed: guard.canActivate(context), access: store.access, status: undefined };
    } catch (error) {
      if (!isAppError(error)) throw error;
      return { allowed: false, access: store.access, status: error.status };
    }
  });
}

describe("PermissionGuard (architecture §6 step 4)", () => {
  it("lets a route without a permission key through", () => {
    expect(run(staff(["PM"]), "open").allowed).toBe(true);
  });

  it("D-304: passes a grant on the caller's own weddings where a list narrows to them", () => {
    expect(run(staff(["PM"]), "listIncidents")).toMatchObject({
      allowed: true,
      access: { key: "tasks.incidents.read", scope: "assigned" },
    });
    // On no wedding yet: they pass, and the list is empty.
    expect(run(staff(["PM"], []), "listIncidents")).toMatchObject({
      access: { scope: "assigned" },
    });
    expect(run(staff(["SA"], []), "listIncidents")).toMatchObject({ access: { scope: "all" } });
  });

  it("D-304: still refuses one where the route does not narrow, and anyone without the grant", () => {
    expect(run(staff(["PM"]), "listIncidentsUnnarrowed").status).toBe(404);
    expect(run(staff(["SM"]), "listIncidents").status).toBe(404);
    expect(run(CLIENT, "listIncidents").status).toBe(404);
  });

  it("D-325: passes one that is also limited to a side, only where the list narrows to both", () => {
    expect(run(staff(["VC"]), "listBills")).toMatchObject({
      allowed: true,
      access: { scope: "assigned" },
    });
    expect(run(staff(["HT"]), "listBills")).toMatchObject({ access: { scope: "all" } });
    expect(run(staff(["VC"]), "listBillsUnnarrowed").status).toBe(404);
    expect(run(staff(["SM"]), "listBills").status).toBe(404);
  });

  it("asks for a principal on a guarded route", () => {
    expect(run(null, "readIncidents").status).toBe(401);
  });

  it("permission-matrix §5.13 line 301: SA reaches every wedding, PM (a) its own", () => {
    expect(run(staff(["SA"], []), "readIncidents", OTHER)).toMatchObject({
      allowed: true,
      access: { key: "tasks.incidents.read", scope: "all" },
    });
    expect(run(staff(["PM"]), "readIncidents")).toMatchObject({
      allowed: true,
      access: { scope: "assigned" },
    });
  });

  it("test-cases.md denial semantics: PM (other) gets the 404 of a missing record", () => {
    expect(run(staff(["PM"]), "readIncidents", OTHER)).toMatchObject({
      allowed: false,
      status: 404,
      access: null,
    });
    expect(run(staff(["PM"]), "updateIncident", OTHER).status).toBe(404);
  });

  it("test-cases.md denial semantics: CD (a) sees the incidents but may not update them, a 403", () => {
    expect(run(staff(["CD"]), "readIncidents").allowed).toBe(true);
    expect(run(staff(["CD"]), "updateIncident").status).toBe(403);
    expect(run(staff(["CD"]), "updateIncident", OTHER).status).toBe(404);
  });

  it("§5 legend line 136, §5.13 line 298: an own-scope grant passes as own for the repository", () => {
    expect(run(staff(["FA"], []), "readTasks", OTHER)).toMatchObject({
      allowed: true,
      access: { scope: "own" },
    });
    // §1 line 51: PM's assigned miss does not take away FA's own records.
    expect(run(staff(["PM", "FA"]), "readTasks", OTHER).access).toEqual({
      key: "tasks.tasks.read",
      scope: "own",
    });
  });

  it("§5.13 line 298, test-cases.md line 212: FA and SM see only their own tasks, so a delete is a 404", () => {
    // Their read is "(o)": before the task is read the guard cannot tell theirs from Bob's.
    expect(run(staff(["FA"], []), "deleteTask", OTHER).status).toBe(404);
    expect(run(staff(["SM"], []), "deleteTask", OTHER).status).toBe(404);
    expect(run(staff(["FA"]), "deleteTask").status).toBe(404);
    // CD (a) reads every task of its wedding, so the same refusal is a 403 there.
    expect(run(staff(["CD"]), "deleteTask").status).toBe(403);
    expect(run(staff(["PM"]), "deleteTask").allowed).toBe(true);
  });

  it("§6 line 345: a client never holds a staff key and sees no staff records, a 404", () => {
    expect(run(CLIENT, "readIncidents").status).toBe(404);
  });

  it("refuses a role that holds nothing on the row as absence, a 404", () => {
    expect(run(staff(["SM"]), "readIncidents").status).toBe(404);
  });

  it("test-cases.md line 212, §5.7 lines 220-221: CD (a) sees the line but not its internal cost, a 403", () => {
    expect(run(staff(["CD"]), "readInternalCost").status).toBe(403);
    expect(run(staff(["CD"]), "readInternalCost", OTHER).status).toBe(404);
  });

  it("§5.15 line 319: PM (a) closing before the checklist is complete sees its wedding, a 403", () => {
    expect(run(staff(["PM"]), "closeProject").status).toBe(403);
    expect(run(staff(["PM"]), "closeProject", OTHER).status).toBe(404);
    expect(run(staff(["SA"], []), "closeProject", OTHER).allowed).toBe(true);
  });

  it("AC-13.2 (test-cases.md line 925): HL and PM authorising an exception get 403, 404 outside", () => {
    for (const role of ["HL", "PM"] as const) {
      expect(run(staff([role]), "authoriseException").status).toBe(403);
      expect(run(staff([role]), "authoriseException", OTHER).status).toBe(404);
    }
    expect(run(staff(["SA"], []), "authoriseException").allowed).toBe(true);
  });

  it("§10 line 623, AC-13.2: the key as §10 spells it refuses HL and PM (a) with 403, lets SA through", () => {
    for (const role of ["HL", "PM"] as const) {
      expect(run(staff([role]), "authoriseExceptionAsDocumented").status).toBe(403);
      expect(run(staff([role]), "authoriseExceptionAsDocumented", OTHER).status).toBe(404);
    }
    expect(run(staff(["SA"], []), "authoriseExceptionAsDocumented", OTHER).allowed).toBe(true);
  });

  it("§10 line 616, §5.7 lines 220-221: budget.lines.read_internal_cost as §10 spells it", () => {
    expect(run(staff(["PM"]), "readInternalCostAsDocumented").allowed).toBe(true);
    expect(run(staff(["CD"]), "readInternalCostAsDocumented").status).toBe(403);
    expect(run(staff(["CD"]), "readInternalCostAsDocumented", OTHER).status).toBe(404);
    expect(run(staff(["FA"], []), "readInternalCostAsDocumented", OTHER).allowed).toBe(true);
  });

  it("D-125, §5.2: a route that names the fields it changes lets a field-limited grant through", () => {
    // SA and SM update subscriptions outright; FA only their status, which is all recording changes.
    for (const role of ["SA", "SM", "FA"] as const) {
      expect(run(staff([role]), "recordSubscriptionPayment").allowed, role).toBe(true);
    }
    // HT reads subscriptions but may not change one: a 403. PM sees none: the 404 of absence.
    expect(run(staff(["HT"]), "recordSubscriptionPayment").status).toBe(403);
    expect(run(staff(["PM"]), "recordSubscriptionPayment").status).toBe(404);
  });

  it("§5.2 row 159: a route that narrows to a subject lets a grant limited to it through, and says so", () => {
    expect(run(staff(["HT"], []), "updateAgreement")).toMatchObject({
      allowed: true,
      access: { key: "crm.service_agreements.update", scope: "all", subject: "hotel" },
    });
    // Without the declaration nothing would narrow the records, so the grant does not pass.
    expect(run(staff(["HT"], []), "updateAgreementUnnarrowed").status).toBe(404);
  });

  it("§1 line 51: a grant with no such limit reaches every record, held alone or beside a limited one", () => {
    for (const roles of [["SM"], ["SA"], ["HT", "SM"]] satisfies StaffRole[][]) {
      expect(run(staff(roles, []), "updateAgreement").access, roles.join("+")).toEqual({
        key: "crm.service_agreements.update",
        scope: "all",
      });
    }
  });

  it("§5.2 row 159: the declaration widens nothing for a role without the grant", () => {
    expect(run(staff(["FA"], []), "updateAgreement").status).toBe(403);
    expect(run(staff(["CD"]), "updateAgreement").status).toBe(404);
    expect(run(staff(["PM"]), "updateAgreement").status).toBe(404);
  });

  it("§5.7: a route that narrows to a side lets a grant limited to one through, where it reaches", () => {
    expect(run(staff(["HT"], []), "readBudget").access?.scope).toBe("all");
    expect(run(staff(["VC"]), "readBudget").access?.scope).toBe("assigned");
    expect(run(staff(["VC"], []), "readBudget").status).toBe(404);
  });

  it("§5.15, D-427: a route about several subjects lets a grant about any one of them through", () => {
    for (const role of ["VC", "HL", "FA"] as const) {
      expect(run(staff([role]), "tickClosing").allowed, role).toBe(true);
      expect(run(staff([role]), "tickClosingUnnarrowed").status, role).toBe(404);
    }
    expect(run(staff(["PM"]), "tickClosingUnnarrowed").allowed).toBe(true);
    expect(run(staff(["VC"], []), "tickClosing").status).toBe(404);
    expect(run(staff(["SM"]), "tickClosing").status).toBe(404);
  });

  it("§5.10, D-392: passes a grant that needs a moment only where the route finds that moment out", () => {
    for (const role of ["SA", "HL"] as const) {
      expect(run(staff([role]), "readIdentity").allowed, role).toBe(true);
      expect(run(staff([role]), "readIdentityUnchecked").status, role).toBe(404);
    }
    expect(run(staff(["HL"], []), "readIdentity").status).toBe(404);
    expect(run(staff(["PM"]), "readIdentity").status).toBe(404);
  });

  it("§5.10, P-5: passes one of the RSVP team on the wedding they were let on, and no other", () => {
    const memberships = [{ ...membership(MEMBER), canReadIdentity: true }, membership(OTHER)];
    const given: StaffPrincipal = { ...staff(["RG"], []), memberships };
    expect(run(given, "readIdentityUnchecked").allowed).toBe(true);
    expect(run(given, "readIdentityUnchecked", OTHER).status).toBe(404);
    expect(run(staff(["RG"]), "readIdentity").status).toBe(404);
  });
});
