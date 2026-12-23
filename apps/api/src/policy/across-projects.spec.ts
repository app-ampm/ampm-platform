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
  "EnquiriesController.get",
  "EnquiriesController.list",
  "EnquiriesController.pipeline",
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
  "TeamRequestsController.get",
  "TeamRequestsController.give",
  "TeamRequestsController.messages",
  "TeamRequestsController.move",
  "TeamRequestsController.note",
  "TeamRequestsController.notes",
  "TeamRequestsController.people",
  "TeamRequestsController.take",
  "TeamRequestsController.write",
  // Before a wedding exists: client and lead names, and one client's records on no wedding yet.
  "WeddingProjectsController.account",
  "WeddingProjectsController.accounts",
  "WeddingProjectsController.leads",
  "WeddingProjectsController.counts",
  "WeddingProjectsController.create",
  "WeddingProjectsController.list",
];

describe("routes that pass a grant on the caller's own weddings", () => {
  it("are the ones known to narrow to them", () => {
    const reflector = new Reflector();
    const across = controllerRoutes()
      .filter((route) => {
        const requirement = reflector.get<PermissionRequirement | undefined>(
          PERMISSION,
          handlerOf(route),
        );
        return requirement?.acrossProjects === true;
      })
      .map((route) => `${route.cls.name}.${route.handler}`);
    expect(across.sort()).toEqual([...NARROWED].sort());
  });
});
