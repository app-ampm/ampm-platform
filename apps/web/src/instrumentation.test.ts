import { afterEach, describe, expect, it, vi } from "vitest";

import { onRequestError } from "./instrumentation";

const REQUEST = { path: "/hotel-form?t=secret-token", method: "GET", headers: {} };
const CONTEXT = {
  routerKind: "App Router",
  routePath: "/destinations/[slug]",
  routeType: "render",
  revalidateReason: undefined,
} as const;

describe("onRequestError (D-254)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reports an error the site's server met, by the route's pattern, never the address", async () => {
    const send = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ data: {} }));
    vi.stubGlobal("fetch", send);
    const error = Object.assign(new Error("fetch failed"), { digest: "2417362903" });
    void onRequestError(error, REQUEST, CONTEXT);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const body = String(send.mock.calls[0]?.[1].body);
    expect(JSON.parse(body)).toMatchObject({
      source: "site",
      scope: "server",
      digest: "2417362903",
      path: "/destinations/[slug]",
    });
    expect(body).not.toContain("secret-token");
  });
});
