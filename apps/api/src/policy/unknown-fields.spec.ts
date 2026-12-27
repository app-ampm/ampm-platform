import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";

import { ZodValidationPipe } from "../common/zod.js";
import { controllerRoutes, type ControllerRoute } from "./testing/controller-routes.js";

/*
 * Architecture test (AC-18.3, api.md "Validate at the edge"). Whatever a caller adds to a request's body beyond what
 * the route reads, such as `internalCost`, `isDemo` or another account's id, is refused (a strict schema) or dropped
 * (a plain one) before the handler sees it, however deep it is put. A body that let one through, or that no schema
 * reads at all, fails here.
 */

// The metadata Nest keeps of a handler's arguments, and the number it gives a body among them; stable constants.
const ARGUMENTS = "__routeArguments__";
const BODY = "3:";

interface Definition {
  readonly type: string;
  readonly catchall?: ZodType;
  readonly shape?: Readonly<Record<string, ZodType>>;
  readonly [part: string]: unknown;
}

const definitionOf = (schema: ZodType): Definition => schema.def as unknown as Definition;
const isSchema = (value: unknown): value is ZodType =>
  typeof value === "object" && value !== null && "safeParse" in value;

/** Every schema directly inside another: an object's fields, a list's items, a union's choices, what an optional wraps. */
function inside(schema: ZodType): ZodType[] {
  const { shape, catchall, ...parts } = definitionOf(schema);
  void catchall;
  return [...Object.values(shape ?? {}), ...Object.values(parts).flat()].filter(isSchema);
}

/** Whether an object anywhere in the schema hands on a field it doesn't name. */
function letsThrough(schema: ZodType, seen = new Set<ZodType>()): boolean {
  if (seen.has(schema)) return false;
  seen.add(schema);
  const { catchall } = definitionOf(schema);
  if (catchall && definitionOf(catchall).type !== "never") return true;
  return inside(schema).some((part) => letsThrough(part, seen));
}

/** The schema of each body the route reads; null for one that no schema reads. */
function bodiesOf({ cls, handler }: ControllerRoute): (ZodType | null)[] {
  const read: Record<string, { pipes: unknown[] }> =
    Reflect.getMetadata(ARGUMENTS, cls, handler) ?? {};
  return Object.entries(read)
    .filter(([key]) => key.startsWith(BODY))
    .map(([, { pipes }]) => {
      const pipe = pipes.find((one) => one instanceof ZodValidationPipe);
      return pipe ? (Reflect.get(pipe, "schema") as ZodType) : null;
    });
}

const bodies = controllerRoutes().flatMap((route) =>
  bodiesOf(route).map((schema) => ({ name: `${route.cls.name}.${route.handler}`, schema })),
);

/** Read by the handler through the schema of the section its address names. */
const READ_BY_HANDLER = ["HotelFormController.saveSection"];
/** The changes a phone kept: each is read again by itself, through the schema of its own kind. */
const READ_AGAIN = ["DayPhoneController.take"];

describe("A field a request's body doesn't name (architecture)", () => {
  it("AC-18.3: finds the bodies of the routes", () => {
    expect(bodies.length).toBeGreaterThan(300);
  });

  it("AC-18.3: reads every body through a schema", () => {
    const unread = bodies.filter(({ schema }) => schema === null).map(({ name }) => name);
    expect(unread).toEqual(READ_BY_HANDLER);
  });

  it("AC-18.3: never hands on a field the schema doesn't name", () => {
    const open = bodies.filter(({ schema }) => schema && letsThrough(schema));
    expect(open.map(({ name }) => name)).toEqual(READ_AGAIN);
  });
});
