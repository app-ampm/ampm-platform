import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";

import { PERMISSION, type PermissionRequirement } from "./decorators.js";
import { controllerRoutes, handlerOf } from "./testing/controller-routes.js";

/*
 * Architecture test (D-304). `acrossProjects` lets a grant that reaches only the caller's own weddings
 * through a route that names no wedding, on the promise that the handler narrows to them. This list is that
 * promise, route by route: add one only once its service reads through `recordScope(principal,
 * access.scope)`, or puts the caller on the wedding it makes, and an e2e test shows someone else's wedding
 * stays out of it.
 */
const NARROWED = [
  "ApprovalsController.addEvidence",
  "ApprovalsController.evidenceLink",
  "ApprovalsController.get",
  "ApprovalsController.list",
  "ApprovalsController.recordAnswer",
  "ApprovalsController.update",
  // What a phone keeps: only the weddings the person is on the team of, a Super Admin's too (D-412).
  "DayPhoneController.weddings",
  // The reports on running and closing weddings read through `ReportWeddings`, as the others do (D-430).
  "DayReportsController.closing",
  "DayReportsController.closingFile",
  "DayReportsController.functions",
  "DayReportsController.functionsFile",
  "EnquiriesController.get",
  "EnquiriesController.list",
  "EnquiriesController.pipeline",
  // The guests of the weddings a person is on (`guestsInScope`, D-354).
  "GuestListController.counts",
  "GuestListController.list",
  "GuestReportsController.file",
  "GuestReportsController.page",
  // The tasks module works out its own reach (`taskScope`, `canTask`), since several roles add up there.
  "TaskPartsController.addComment",
  "TaskPartsController.addFile",
  "TaskPartsController.addLink",
  "TaskPartsController.addStep",
  "TaskPartsController.fileLink",
  "TaskPartsController.listComments",
  "TaskPartsController.removeFile",
  "TaskPartsController.removeLink",
  "TaskPartsController.removeStep",
  "TaskPartsController.updateStep",
  "TasksController.create",
  "TasksController.get",
  "TasksController.list",
  "TasksController.move",
  "TasksController.options",
  "TasksController.overview",
  "TasksController.remove",
  "TasksController.update",
  // So does the requests module (`requestScope`, `canRequest`).
  "RequestQueueController.askers",
  "RequestQueueController.counts",
  "RequestQueueController.list",
  "RequestQueueController.writeDown",
  "TeamRequestsController.correct",
  "TeamRequestsController.cost",
  "TeamRequestsController.get",
  "TeamRequestsController.give",
  "TeamRequestsController.messages",
  "TeamRequestsController.move",
  "TeamRequestsController.note",
  "TeamRequestsController.notes",
  "TeamRequestsController.people",
  "TeamRequestsController.take",
  "TeamRequestsController.write",
  // A vendor's weddings, on its own page, and what it asked for on them.
  "VendorWorkController.weddings",
  "VendorWeddingQuotesController.list",
  // Before a wedding exists: client and lead names, and one client's records on no wedding yet.
  "WeddingProjectsController.account",
  // And what is owed over every wedding (`milestoneScope`, `billScope`).
  "OwedListsController.bills",
  "OwedListsController.milestones",
  // What is late on the weddings a person opens, each part by its own module's reach (D-340).
  "WeddingLateController.everywhere",
  // What is on today at the weddings a person opens, and what of it is theirs (D-421).
  "TeamTodayController.read",
  // What is on over some days, the same way, and the link to one's own (D-341).
  "TeamCalendarController.between",
  "TeamCalendarController.endLink",
  "TeamCalendarController.link",
  "TeamCalendarController.makeLink",
  // The reports over the weddings, and their files, each by the reach of its own key (D-342).
  "ReportExportsController.answers",
  "ReportExportsController.budgets",
  "ReportExportsController.hotelRequests",
  "ReportExportsController.margins",
  "ReportExportsController.progress",
  "ReportExportsController.vendors",
  "ReportsController.answers",
  "ReportsController.budgets",
  "ReportsController.hotelRequests",
  "ReportsController.margins",
  "ReportsController.progress",
  "ReportsController.vendors",
  "WeddingProjectsController.accounts",
  "WeddingProjectsController.leads",
  "WeddingProjectsController.counts",
  "WeddingProjectsController.create",
  "WeddingProjectsController.list",
];

/*
 * The same promise for `sided` (D-322): a grant limited to what hotels sell, or to what vendors do, passes on
 * these routes, and their services read and write through `budgetReach` or `costReach`.
 */
const SIDED = [
  // What hotels and vendors ask AMPM to pay narrows through `billReach` and `billScope`.
  "BillsController.attach",
  "BillsController.create",
  "BillsController.link",
  "BillsController.list",
  "OwedListsController.bills",
  "BudgetController.budget",
  "BudgetController.budgetWithCosts",
  "BudgetController.line",
  "BudgetController.lineHistory",
  "BudgetController.lineWithCost",
  "BudgetController.update",
  "BudgetFamilyController.correct",
  // Contracts with hotels and vendors narrow through `contractReach`, and costs through `costEntryReach`.
  "CostEntriesController.add",
  "CostEntriesController.list",
  "SupplierContractsController.attach",
  "SupplierContractsController.create",
  "SupplierContractsController.link",
  "SupplierContractsController.list",
  "SupplierContractsController.move",
  "SupplierContractsController.update",
];

/*
 * And for `subjects` (D-427): the guard passes a grant about any one of them, and the closing list's services ask again
 * about the item itself, through `mayOnClosing`.
 */
const ABOUT_SOME = [
  "ClosingController.answer",
  "ClosingController.ask",
  "ClosingController.read",
  "ClosingController.takeBack",
  "ClosingController.tick",
];

/** The routes whose requirement says so about itself, by controller and handler. */
function declaring(says: (requirement: PermissionRequirement) => boolean): string[] {
  const reflector = new Reflector();
  return controllerRoutes()
    .filter((route) => {
      const requirement = reflector.get<PermissionRequirement | undefined>(
        PERMISSION,
        handlerOf(route),
      );
      return requirement !== undefined && says(requirement);
    })
    .map((route) => `${route.cls.name}.${route.handler}`)
    .sort();
}

describe("routes that pass a grant that reaches only part of the records", () => {
  it("are, for the caller's own weddings, the ones known to narrow to them", () => {
    expect(declaring(({ acrossProjects }) => acrossProjects === true)).toEqual(
      [...NARROWED].sort(),
    );
  });

  it("are, for one side of a budget, the ones known to narrow to it", () => {
    expect(declaring(({ sided }) => sided === true)).toEqual([...SIDED].sort());
  });

  it("are, for some of the subjects of a key, the ones known to ask again about their own", () => {
    expect(declaring(({ subjects }) => subjects !== undefined)).toEqual(ABOUT_SOME);
  });
});
