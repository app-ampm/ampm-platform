import { RequestMethod } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { controllerRoutes, handlerOf } from "../src/policy/testing/controller-routes.js";

/** What each part of an address stands for, for one wedding: ":designId" to the id of a design of its. */
export type Records = Readonly<Record<string, string>>;

export interface FamilyRoute {
  readonly method: "get" | "post";
  /** "projects/weddings/:projectId/designs/:designId" */
  readonly path: string;
}

const reflector = new Reflector();
/** The metadata key Nest keeps a path under. */
const PATH = "path";
const FAMILY = /^(projects\/weddings\/|approvals\/:|client-requests\/:)/;

/** Those behind the guests' own switch. */
export const OF_GUESTS = /\/:projectId\/(guests|menus|rooms|travel)/;

/** Every address of a family's wedding that names a record, as the controllers declare them: a new one joins by itself. */
export const familyRoutes: readonly FamilyRoute[] = controllerRoutes()
  .map((route) => ({
    method: route.method === RequestMethod.GET ? ("get" as const) : ("post" as const),
    path: [route.cls, handlerOf(route)]
      .map((part) => reflector.get<string>(PATH, part))
      .filter((part) => part !== "/")
      .join("/"),
  }))
  .filter(({ path }) => FAMILY.test(path) && path.includes(":"));

/** The records an address names: ["projectId", "designId"]. */
export const namedIn = ({ path }: FamilyRoute): string[] =>
  [...path.matchAll(/:(\w+)/g)].map(([, name]) => name ?? "");

/**
 * The address of these records.
 *
 * @example
 * addressOf({ method: "get", path: "projects/weddings/:projectId" }, { projectId }); // "/projects/weddings/0192…"
 */
export const addressOf = ({ path }: FamilyRoute, records: Records): string =>
  `/${path.replace(/:(\w+)/g, (_, name: string) => records[name] ?? "")}`;
