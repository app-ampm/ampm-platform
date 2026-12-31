import { QueryClient } from "@tanstack/react-query";
import type { MeResponse } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { ME_QUERY_KEY } from "./use-me";
import { showWelcome } from "./use-put-welcome-away";

const NEWCOMER = { roles: ["SM"], needsWelcome: true } as unknown as MeResponse;

describe("showWelcome (D-476)", () => {
  it("takes the welcome off what was read of the person, and puts it back", () => {
    const queries = new QueryClient();
    queries.setQueryData(ME_QUERY_KEY, NEWCOMER);
    showWelcome(queries, false);
    expect(queries.getQueryData(ME_QUERY_KEY)).toEqual({ roles: ["SM"] });
    showWelcome(queries, true);
    expect(queries.getQueryData(ME_QUERY_KEY)).toEqual(NEWCOMER);
  });

  it("makes nobody up before they are known", () => {
    const queries = new QueryClient();
    showWelcome(queries, true);
    expect(queries.getQueryData(ME_QUERY_KEY)).toBeUndefined();
  });
});
