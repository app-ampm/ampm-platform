import { describe, expect, it } from "vitest";
import { isAppError } from "@ampm/core";

import type { Env } from "../../env.js";
import { NotInProductionGuard } from "./not-in-production.guard.js";

const guardIn = (NODE_ENV: Env["NODE_ENV"]) => new NotInProductionGuard({ NODE_ENV } as Env);

describe("NotInProductionGuard", () => {
  it("answers 404 in production, as if the route did not exist", () => {
    let thrown: unknown;
    try {
      guardIn("production").canActivate();
    } catch (error) {
      thrown = error;
    }
    expect(isAppError(thrown) && thrown.code).toBe("not_found");
  });

  it("lets development and tests through", () => {
    expect(guardIn("development").canActivate()).toBe(true);
    expect(guardIn("test").canActivate()).toBe(true);
  });
});
