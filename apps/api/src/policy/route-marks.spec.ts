import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "vitest";

import {
  CALLER_CHECKED,
  currentPrincipal,
  IS_PUBLIC,
  PERMISSION,
  type CallerCheck,
  type PermissionRequirement,
} from "./decorators.js";
import { controllerRoutes, handlerOf, type ControllerRoute } from "./testing/controller-routes.js";

/*
 * Architecture test (security.md "Authorization", D-456). Every route says who may call it: @Public, a permission, or
 * @CallerChecked with what keeps the caller to their own records. PermissionGuard refuses a route that says nothing; here
 * it fails CI. And a route that checks its caller by itself has to ask who that is.
 */
const reflector = new Reflector();
/** The metadata key Nest stores a handler's parameters under, on the controller; a stable framework constant. */
const PARAMETERS = "__routeArguments__";

const nameOf = (route: ControllerRoute) => `${route.cls.name}.${route.handler}`;

/** The mark on the handler, else on its controller: the order the guard reads it in. */
function mark<T>(route: ControllerRoute, key: string): T | undefined {
  return reflector.getAllAndOverride<T | undefined>(key, [handlerOf(route), route.cls]);
}

/** Whether the handler takes the caller (`@CurrentPrincipal()`). */
function takesCaller({ cls, handler }: ControllerRoute): boolean {
  const parameters: unknown = Reflect.getMetadata(PARAMETERS, cls, handler);
  return Object.values(parameters ?? {}).some(({ factory }) => factory === currentPrincipal);
}

const routes = controllerRoutes();

describe("every route says who may call it (D-456)", () => {
  it("finds the routes of the API", () => {
    expect(routes.length).toBeGreaterThan(700);
  });

  it.each(routes.map((route) => [nameOf(route), route] as const))("%s", (name, route) => {
    const said = [IS_PUBLIC, PERMISSION, CALLER_CHECKED].filter((key) => mark(route, key));
    expect(
      said,
      `${name} (${route.file}) needs exactly one of @Public, @RequirePermission and @CallerChecked`,
    ).toHaveLength(1);
  });
});

describe("a route without a key keeps the caller to their own (D-456)", () => {
  const checked = routes.filter((route) => mark(route, CALLER_CHECKED));

  it.each(checked.map((route) => [nameOf(route), route] as const))("%s", (name, route) => {
    const check = mark<CallerCheck>(route, CALLER_CHECKED);
    expect(check?.by.trim().length, `${name} says how it checks the caller`).toBeGreaterThan(20);
    // One that takes no caller says for itself, on the method, how it knows them.
    const saysItself = reflector.get<CallerCheck | undefined>(CALLER_CHECKED, handlerOf(route));
    expect(
      takesCaller(route) || saysItself !== undefined,
      `${name} (${route.file}) never asks who is calling: take @CurrentPrincipal() and check them`,
    ).toBe(true);
  });
});

describe("a permission key names something (D-456)", () => {
  it("on every route that has one", () => {
    const empty = routes.filter(
      (route) => mark<PermissionRequirement>(route, PERMISSION)?.key === "",
    );
    expect(empty.map(nameOf)).toEqual([]);
  });
});
