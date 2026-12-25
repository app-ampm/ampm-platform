import type { MeResponse } from "@ampm/core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { hasOwnWedding, hasSampleWedding } from "../own-wedding";
import { useClientWeddings } from "./use-client-weddings";

/* The family's own weddings (D-307): who the question is asked for. */

const seen = vi.hoisted(() => ({ me: undefined as unknown, enabled: undefined as unknown }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ enabled }: { enabled: unknown }) => {
    seen.enabled = enabled;
    return {};
  },
}));
vi.mock("../provider", () => ({ useApiClient: () => ({}) }));
vi.mock("./use-me", () => ({ useMe: () => ({ data: seen.me }) }));

interface Person {
  readonly type?: MeResponse["principal"]["type"];
  readonly features?: readonly string[];
  readonly modules?: readonly string[];
}
function useAsked({ type = "client", features = ["weddings"], modules }: Person): boolean {
  const entitlements = { modules: modules ?? ["wedding_workspace"] };
  seen.me = { principal: { type }, features, entitlements };
  useClientWeddings();
  return seen.enabled === true;
}

beforeEach(() => {
  seen.me = undefined;
});

describe("useClientWeddings", () => {
  it("asks for a client who is on a wedding, and calls it their own", () => {
    expect(useAsked({})).toBe(true);
    const me = seen.me as MeResponse;
    expect([hasOwnWedding(me), hasSampleWedding(me)]).toEqual([true, false]);
  });

  it("asks for a demo prospect, whose one is a sample (D-316)", () => {
    expect(useAsked({ type: "demo" })).toBe(true);
    const me = seen.me as MeResponse;
    expect([hasOwnWedding(me), hasSampleWedding(me)]).toEqual([false, true]);
    expect(useAsked({ type: "demo", features: [] })).toBe(false);
  });

  it("asks nothing before /me, while weddings are off, or of someone on none", () => {
    useClientWeddings();
    expect(seen.enabled).toBeFalsy();
    expect(useAsked({ features: [] })).toBe(false);
    expect(useAsked({ modules: ["hotel_discovery"] })).toBe(false);
    expect(useAsked({ type: "staff" })).toBe(false);
  });
});
